const {strongPassword}=require('../utils/adminSecurity');
const Session=require('../models/Session');
const mongoose = require('mongoose');
const User = require('../models/User');
const { ROLES, PERMISSIONS, normalizeRole, canViewRole, canAssignRole, hasPermission } = require('../config/rbac');
const { logAuditEvent } = require('../utils/auditLogger');
const { validateGrants, validateAssignedMenus } = require('../utils/menuAccess');

// Helper to find user by MongoDB _id or email safely
async function findUserFlexible(idOrEmail) {
  if (!idOrEmail) return null;
  if (mongoose.Types.ObjectId.isValid(idOrEmail)) {
    const user = await User.findById(idOrEmail);
    if (user) return user;
  }
  if (typeof idOrEmail === 'string' && idOrEmail.includes('@')) {
    const userByEmail = await User.findOne({ email: String(idOrEmail).toLowerCase().trim() });
    if (userByEmail) return userByEmail;
  }
  return null;
}

// GET /api/users (Super Admin & Admin)
exports.getUsers = async (req, res, next) => {
  try {
    if (!hasPermission(req.user, PERMISSIONS.USER_VIEW)) {
      return res.status(403).json({ error: 'Access denied. Insufficient permissions to view users.' });
    }

    // Defence in depth: do not return higher-level identities and rely on the
    // frontend to hide them. Admin sees Admin and lower; Super Admin sees all.
    const users = (await User.find().sort({ createdAt: -1 }))
      .filter((user) => canViewRole(req.user.role, user.role));
    res.status(200).json({
      count: users.length,
      users: users.map((u) => ({
        id: String(u._id),
        name: u.name,
        email: u.email,
        role: normalizeRole(u.role),
        department: u.department || '',
        jobLevel: u.jobLevel || '',
        menuAccess: u.menuAccess || [], assignedMenus:u.assignedMenus ?? null,
        canAssignDesignWork: Boolean(u.canAssignDesignWork), designApprovalRole:u.designApprovalRole??null,
        productionApprover: Boolean(u.productionApprover),
        avatar: u.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(u.email)}`,
        invitationPending:Boolean(u.invitationPending),createdAt: u.createdAt
      }))
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/users/:id/production-approver — Admin-managed, Head-only, maximum four
exports.setProductionApprover = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ error: 'Invalid user ID format.' });
    const enabled = req.body.enabled === true;
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    if (normalizeRole(user.role) !== ROLES.HEAD_BRAND) {
      return res.status(400).json({ error: 'Only Head of Brand accounts can be designated as production approvers.' });
    }
    if (enabled && !user.productionApprover) {
      const count = await User.countDocuments({ role: ROLES.HEAD_BRAND, productionApprover: true });
      if (count >= 4) return res.status(409).json({ error: 'A maximum of four Head approvers is allowed.' });
    }
    user.productionApprover = enabled;
    await user.save();
    // Permission or identity changes invalidate existing authority immediately.
    await Session.updateMany({userId:user._id,status:'active'},{$set:{status:'revoked',revokedAt:new Date()}});
    logAuditEvent({
      actorId: req.user._id, actorRole: req.user.role, action: enabled ? 'PRODUCTION_APPROVER_ASSIGNED' : 'PRODUCTION_APPROVER_REMOVED',
      targetEntity: 'User', targetId: user._id, ip: req.ip, outcome: 'SUCCESS', metadata: { email: user.email }
    });
    res.status(200).json({ user: { id: String(user._id), name: user.name, email: user.email, role: normalizeRole(user.role), productionApprover: user.productionApprover } });
  } catch (error) { next(error); }
};

// POST /api/users
exports.createUser = async (req, res, next) => {
  try {
    const { name, email, password, role, department = '', jobLevel = '' } = req.body;
    if (req.body.menuAccess !== undefined && req.user.role !== 'super_admin') return res.status(403).json({error:'Only Super Admin can assign additional menu access.'});
    const requester = req.user;
    if(req.body.designApprovalRole!==undefined&&(requester.role!=='super_admin'||![null,'None','Creative Head','Art Director'].includes(req.body.designApprovalRole)))return res.status(403).json({error:'Only Super Admin may select a valid design approval role.'});
    if(req.body.canAssignDesignWork!==undefined&&requester.role!=='super_admin')return res.status(403).json({error:'Only Super Admin can assign design assignment access.'});
    if (req.body.assignedMenus !== undefined && requester.role !== 'super_admin') return res.status(403).json({error:'Only Super Admin can assign portal menus.'});

    const cloudflareAdmin=process.env.ADMIN_AUTH_PROVIDER==='cloudflare' && ['admin','super_admin'].includes(normalizeRole(role));
    if(password)return res.status(400).json({error:'Do not submit a password. The account owner sets it from their invitation email.'});
    if(!name || !email)return res.status(400).json({error:'Name and Work Email are required.'});
    if(cloudflareAdmin && !/^\d{6}$/.test(String(req.body.invitationCode||'')))return res.status(400).json({error:'A fresh authenticator code is required to invite an Admin.'});

    const cleanEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(400).json({ error: `A user with email "${email}" already exists.` });
    }

    const requestedRole = normalizeRole(role || ROLES.VIEWER);

    // Permission check based on requested role
    let requiredPerm;
    if (requestedRole === ROLES.SUPER_ADMIN) {
      requiredPerm = PERMISSIONS.USER_CREATE_SUPER_ADMIN;
    } else if (requestedRole === ROLES.ADMIN) {
      requiredPerm = PERMISSIONS.USER_CREATE_ADMIN;
    } else {
      requiredPerm = PERMISSIONS.USER_CREATE_VIEWER;
    }

    if (!hasPermission(requester, requiredPerm)) {
      return res.status(403).json({
        error: `Access denied. You do not have permission to create an account with role "${requestedRole}". Super Administrator privileges are required to create Admin and Super Admin accounts.`
      });
    }

    if (['super_admin','admin'].includes(normalizeRole(role)) && requester.role!=='super_admin')return res.status(403).json({error:'Only Super Admin may provision Admin identities.'});
    const newUser = await User.create({
      name: name.trim(),
      email: cleanEmail,
      ...(cloudflareAdmin?{authSource:'cloudflare'}:{}),
      ...(process.env.EMAIL_LINK_LOGIN==='true'?{authMethod:'email_link'}:{}),
      invitationPending:true,
      role: requestedRole,
      department: String(department).trim(),
      jobLevel,
      designApprovalRole:req.body.designApprovalRole??null,
      canAssignDesignWork:req.user.role==='super_admin'&&req.body.canAssignDesignWork===true,
      assignedMenus:req.body.assignedMenus === undefined ? [] : validateAssignedMenus(req.body.assignedMenus),
      menuAccess: req.body.menuAccess === undefined ? [] : validateGrants(req.body.menuAccess),
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(cleanEmail)}`
    });

    logAuditEvent({
      actorId: requester?.id || requester?._id,
      actorRole: requester?.role,
      action: 'USER_CREATED',
      targetEntity: 'User',
      targetId: newUser._id,
      ip: req.ip || req.headers['x-forwarded-for'] || '127.0.0.1',
      outcome: 'SUCCESS',
      metadata: { email: cleanEmail, role: requestedRole }
    });

    const invitation=await require('../services/accountInvitation').send(req,newUser);
    res.status(201).json({
      invitation,
      user: {
        id: String(newUser._id),
        name: newUser.name,
        email: newUser.email,
        role: normalizeRole(newUser.role),
        department: newUser.department,
        jobLevel: newUser.jobLevel,
        menuAccess: newUser.menuAccess || [], assignedMenus:newUser.assignedMenus ?? null,
        canAssignDesignWork: Boolean(newUser.canAssignDesignWork), designApprovalRole:newUser.designApprovalRole??null,
        productionApprover: Boolean(newUser.productionApprover),
        avatar: newUser.avatar,
        invitationPending:Boolean(newUser.invitationPending),createdAt: newUser.createdAt
      }
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/users/:id
exports.updateUser = async (req, res, next) => {
  try {
    const isIdOrEmail = mongoose.Types.ObjectId.isValid(req.params.id) || (typeof req.params.id === 'string' && req.params.id.includes('@'));
    if (!isIdOrEmail) {
      return res.status(400).json({ error: 'Invalid user ID format.' });
    }

    const { name, email, password, role, department, jobLevel } = req.body;
    const requester = req.user;
    if(req.body.designApprovalRole!==undefined&&(requester.role!=='super_admin'||![null,'None','Creative Head','Art Director'].includes(req.body.designApprovalRole)))return res.status(403).json({error:'Only Super Admin may select a valid design approval role.'});
    if (req.body.assignedMenus !== undefined && requester.role !== 'super_admin') return res.status(403).json({error:'Only Super Admin can assign portal menus.'});

    const user = await findUserFlexible(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    if(req.body.canAssignDesignWork!==undefined && requester.role!=='super_admin')return res.status(403).json({error:'Only Super Admin can change assignment authority.'});
    const targetCurrentRole = normalizeRole(user.role);
    if ((['super_admin','admin'].includes(targetCurrentRole) || ['super_admin','admin'].includes(role)) && requester.role!=='super_admin')return res.status(403).json({error:'Only Super Admin may manage Admin identities.'});

    // Check base edit permission for target's current role
    let editPerm;
    if (targetCurrentRole === ROLES.SUPER_ADMIN) {
      editPerm = PERMISSIONS.USER_UPDATE_SUPER_ADMIN;
    } else if (targetCurrentRole === ROLES.ADMIN) {
      editPerm = PERMISSIONS.USER_UPDATE_ADMIN;
    } else {
      editPerm = PERMISSIONS.USER_UPDATE_VIEWER;
    }

    if (!hasPermission(requester, editPerm, user)) {
      return res.status(403).json({
        error: `Access denied. You do not have permission to edit ${targetCurrentRole.replace('_', ' ')} accounts.`
      });
    }

    // Role elevation / modification check
    if (role) {
      const newRole = normalizeRole(role);
      if (newRole !== targetCurrentRole) {
        // Hierarchical assignment: Super Admin may assign any role; Admin may
        // assign only roles below Admin and can never elevate to a peer/parent.
        if (!canAssignRole(requester.role, newRole)) {
          return res.status(403).json({
            error: 'Access denied. You can only assign roles below your own account level.'
          });
        }

        // Protect last remaining Super Admin from being demoted
        if (targetCurrentRole === ROLES.SUPER_ADMIN && newRole !== ROLES.SUPER_ADMIN) {
          const superAdminCount = await User.countDocuments({ role: ROLES.SUPER_ADMIN });
          if (superAdminCount <= 1) {
            return res.status(400).json({
              error: 'Operation blocked. Cannot demote the final remaining Super Administrator account.'
            });
          }
        }

        user.role = newRole;
      }
    }

    if (name && name.trim()) user.name = name.trim();
    if (email) {
      const cleanEmail = email.toLowerCase().trim();
      if (cleanEmail !== user.email) {
        const existing = await User.findOne({ email: cleanEmail, _id: { $ne: user._id } });
        if (existing) {
          return res.status(400).json({ error: `A user with email "${email}" already exists.` });
        }
        user.credentialVersion=(user.credentialVersion||0)+1;
        user.email = cleanEmail;
      }
    }
    if(password && process.env.ADMIN_AUTH_PROVIDER==='cloudflare' && ['admin','super_admin'].includes(user.role))return res.status(400).json({error:'Use Admin security to send a password reset link.'});
    if(process.env.EMAIL_LINK_LOGIN==='true'&&password)return res.status(400).json({error:'Password sign-in is disabled. Use an email invitation and authenticator.'});
    if(process.env.EMAIL_LINK_LOGIN==='true'&&user.authSource==='cloudflare'&&!['admin','super_admin'].includes(user.role)){user.authSource='local';user.authMethod='email_link';user.invitationPending=true;}
    if(process.env.EMAIL_LINK_LOGIN!=='true'&&user.authSource==='cloudflare' && !['admin','super_admin'].includes(user.role) && !password)return res.status(400).json({error:'A staff password is required when converting an invited Admin profile to a staff account.'});
    if (password && typeof password === 'string' && password.trim().length > 0) {
      user.authSource='local';
      if (!strongPassword(password)) {
        return res.status(400).json({ error: 'Use a password with at least 12 characters and at most 72 UTF-8 bytes.' });
      }
      user.password = password;
    }
    if (req.body.assignedMenus !== undefined) {
      if (requester.role !== 'super_admin') return res.status(403).json({error:'Only Super Admin can assign portal menus.'});
      req.assignedMenusBefore=user.assignedMenus; user.assignedMenus=validateAssignedMenus(req.body.assignedMenus);
    }
    if (req.body.menuAccess !== undefined) {
      if (requester.role !== 'super_admin') return res.status(403).json({error:'Only Super Admin can assign additional menu access.'});
      const before = user.menuAccess;
      user.menuAccess = validateGrants(req.body.menuAccess);
      req.menuAccessBefore = before;
    }
    if (department !== undefined) user.department = String(department).trim();
    if (jobLevel !== undefined) user.jobLevel = jobLevel;

    if(req.body.designApprovalRole!==undefined){user.designApprovalRole=req.body.designApprovalRole;logAuditEvent({actorId:requester._id,actorRole:requester.role,action:'DESIGN_APPROVER_UPDATED',targetEntity:'User',targetId:user._id,metadata:{role:user.designApprovalRole}});}
    if(req.body.canAssignDesignWork!==undefined){if(typeof req.body.canAssignDesignWork!=='boolean')return res.status(400).json({error:'Invalid design assignment permission.'});user.canAssignDesignWork=req.body.canAssignDesignWork;}
    await user.save();
    // Permission or identity changes invalidate existing authority immediately.
    await Session.updateMany({userId:user._id,status:'active'},{$set:{status:'revoked',revokedAt:new Date()}});
    if(req.body.canAssignDesignWork!==undefined)logAuditEvent({actorId:requester._id,actorRole:requester.role,action:'DESIGN_ASSIGNMENT_ACCESS_UPDATED',targetEntity:'User',targetId:user._id,metadata:{enabled:user.canAssignDesignWork}});
    if(req.body.assignedMenus !== undefined) logAuditEvent({actorId:requester._id,actorRole:requester.role,action:'PORTAL_MENUS_UPDATED',targetEntity:'User',targetId:user._id,ip:req.ip,metadata:{before:req.assignedMenusBefore,after:user.assignedMenus}});
    if (req.body.menuAccess !== undefined) logAuditEvent({actorId:requester._id,actorRole:requester.role,action:'MENU_ACCESS_UPDATED',targetEntity:'User',targetId:user._id,ip:req.ip,metadata:{before:req.menuAccessBefore,after:user.menuAccess}});

    logAuditEvent({
      actorId: requester?.id || requester?._id,
      actorRole: requester?.role,
      action: 'USER_UPDATED',
      targetEntity: 'User',
      targetId: user._id,
      ip: req.ip || req.headers['x-forwarded-for'] || '127.0.0.1',
      outcome: 'SUCCESS',
      metadata: { email: user.email, role: user.role }
    });

    res.status(200).json({
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: normalizeRole(user.role),
        department: user.department || '',
        jobLevel: user.jobLevel || '',
        menuAccess: user.menuAccess || [], assignedMenus:user.assignedMenus ?? null,
        canAssignDesignWork: Boolean(user.canAssignDesignWork), designApprovalRole:user.designApprovalRole??null,
        productionApprover: Boolean(user.productionApprover),
        avatar: user.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(user.email)}`,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/users/:id
exports.deleteUser = async (req, res, next) => {
  try {
    const isIdOrEmail = mongoose.Types.ObjectId.isValid(req.params.id) || (typeof req.params.id === 'string' && req.params.id.includes('@'));
    if (!isIdOrEmail) {
      return res.status(400).json({ error: 'Invalid user ID format.' });
    }

    const requester = req.user;
    if(req.body.designApprovalRole!==undefined&&(requester.role!=='super_admin'||![null,'None','Creative Head','Art Director'].includes(req.body.designApprovalRole)))return res.status(403).json({error:'Only Super Admin may select a valid design approval role.'});
    if (req.body.assignedMenus !== undefined && requester.role !== 'super_admin') return res.status(403).json({error:'Only Super Admin can assign portal menus.'});
    const requesterId = String(requester?._id || requester?.id);

    const user = await findUserFlexible(req.params.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const targetId = String(user._id);
    const targetRole = normalizeRole(user.role);
    const requesterRole = normalizeRole(requester.role);
    const isSelf = requesterId === targetId;

    // Count remaining super admins for context
    const superAdminCount = await User.countDocuments({ role: ROLES.SUPER_ADMIN });

    // 1. Role-level permission check for Admin & Viewer (Admin cannot delete Admin/Super Admin -> 403; Viewer cannot delete -> 403)
    if (requesterRole === ROLES.VIEWER) {
      return res.status(403).json({ error: 'Access denied. Viewers do not have permission to delete accounts.' });
    }
    if (requesterRole === ROLES.ADMIN && (targetRole === ROLES.ADMIN || targetRole === ROLES.SUPER_ADMIN)) {
      return res.status(403).json({ error: `Access denied. Administrators cannot delete ${targetRole.replace('_', ' ')} accounts.` });
    }

    // 2. Prevent self-deletion for Super Admin (-> 400)
    if (isSelf && targetRole === ROLES.SUPER_ADMIN) {
      return res.status(400).json({
        error: 'You cannot delete your own active Super Administrator account. Please have another Super Admin manage this account.'
      });
    }

    // 3. Protection for final remaining Super Admin (-> 400)
    if (targetRole === ROLES.SUPER_ADMIN && superAdminCount <= 1) {
      return res.status(400).json({
        error: 'Protection rule: Cannot delete the final remaining Super Administrator account. At least one Super Admin must remain.'
      });
    }

    // 4. Canonical hasPermission evaluation
    let deletePerm;
    if (targetRole === ROLES.SUPER_ADMIN) {
      deletePerm = PERMISSIONS.USER_DELETE_SUPER_ADMIN;
    } else if (targetRole === ROLES.ADMIN) {
      deletePerm = PERMISSIONS.USER_DELETE_ADMIN;
    } else {
      deletePerm = PERMISSIONS.USER_DELETE_VIEWER;
    }

    if (!hasPermission(requester, deletePerm, user, { superAdminCount })) {
      return res.status(403).json({
        error: `Access denied. You do not have permission to delete ${targetRole.replace('_', ' ')} accounts.`
      });
    }

    await User.findByIdAndDelete(user._id);
    await Session.deleteMany({userId:user._id});
    await require('../models/AdminSecurity').deleteOne({userId:user._id});

    logAuditEvent({
      actorId: requester?.id || requester?._id,
      actorRole: requester?.role,
      action: 'USER_DELETED',
      targetEntity: 'User',
      targetId: user._id,
      ip: req.ip || req.headers['x-forwarded-for'] || '127.0.0.1',
      outcome: 'SUCCESS',
      metadata: { deletedUserName: user.name, deletedUserEmail: user.email, deletedUserRole: user.role }
    });

    res.status(200).json({
      message: `User account "${user.name}" (${user.email}) deleted successfully.`,
      id: String(user._id)
    });
  } catch (error) {
    next(error);
  }
};

exports.resendInvitation=async(req,res,next)=>{
 try{
 const target=await findUserFlexible(req.params.id);
 if(!target)return res.status(404).json({error:'Account not found.'});
 const permission=target.role==='super_admin'?PERMISSIONS.USER_CREATE_SUPER_ADMIN:target.role==='admin'?PERMISSIONS.USER_CREATE_ADMIN:PERMISSIONS.USER_CREATE_VIEWER;
 if(!hasPermission(req.user,permission)||(['admin','super_admin'].includes(target.role)&&req.user.role!=='super_admin'))return res.status(403).json({error:'Not authorized to invite this role.'});
 if(!target.invitationPending)return res.status(409).json({error:'This account has already completed setup. Use password reset.'});
 const invitation=await require('../services/accountInvitation').send(req,target,'reset');
 res.status(invitation.sent?200:503).json({invitation});
 }catch(error){next(error);}
};
