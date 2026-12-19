import {authRequest,setCsrfToken} from './secureFetch';
import { secureFetch } from './secureFetch';
import { ROLES, PERMISSIONS, normalizeRole, canAssignRole, hasPermission } from '../config/rbac';

const AUTH_STORAGE_KEY = 'creativeHubAuthUser';
const USERS_STORAGE_KEY = 'creativeHubUsersList';
export function hasSession() { return !!getCurrentUser(); }
export function getCurrentUser() {
  try { const user=JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY) || 'null');
    // Never revive legacy localStorage bearer sessions.
    if(user?.token){localStorage.removeItem(AUTH_STORAGE_KEY);return null;}
    if(user)user.role=normalizeRole(user.role);
    return user;
  } catch { return null; }
}
export function acceptSession(data) {
  if(data.csrfToken)setCsrfToken(data.csrfToken);
  if(data.user){const user={...data.user,id:String(data.user.id || data.user._id)};localStorage.setItem(AUTH_STORAGE_KEY,JSON.stringify(user));window.dispatchEvent(new CustomEvent('marcomms:profile-refreshed',{detail:user}));return user;}
  return data;
}
export async function touchActiveSession() {
  try {const data=await authRequest('state',null,'GET');if(data.user){acceptSession(data);return true;}return false;}
  catch(error) {if(error.status!==401)throw error;localStorage.removeItem(AUTH_STORAGE_KEY);window.dispatchEvent(new CustomEvent('marcomms:session-expired'));return false;}
}
// Only retry read-only session establishment after the identity service is verified.
export async function connectPortalSession({attempts=3,delayMs=1000}={}) {
  for(let attempt=0;attempt<attempts;attempt++){
    try{
      const data=await authRequest('state',null,'GET');
      if(!data.user)throw Object.assign(new Error('Your Portal session is not active. Return to sign in.'),{status:401});
      return acceptSession(data);
    }catch(error){
      const transient=error.status===undefined||[502,503,504].includes(error.status);
      if(!transient||attempt===attempts-1)throw error;
      await new Promise(resolve=>setTimeout(resolve,delayMs));
    }
  }
}
export async function logoutUser() {
  try {await authRequest('logout');} finally {setCsrfToken('');localStorage.removeItem(AUTH_STORAGE_KEY);}
}
export async function loginUser(email,password) {
  if(!email?.trim()||!password)throw new Error('Please enter both your work email and password.');
  const data=await authRequest('login',{email:email.trim().toLowerCase(),password});
  return acceptSession(data);
}

export function getStoredUsers() {
  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.map((u) => ({
          ...u,
          id: String(u.id || u._id),
          role: normalizeRole(u.role)
        }));
      }
    }
  } catch (err) {
    console.error('Error reading users from storage:', err);
  }
  return [];
}

export function saveStoredUsers(users) {
  const normalized = (users || []).map((u) => ({
    ...u,
    id: String(u.id || u._id),
    role: normalizeRole(u.role)
  }));
  localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(normalized));
}

export async function fetchUsersApi() {
  const token = hasSession();
  if (!token) {
    return [];
  }

  try {
    const res = await secureFetch('/api/users', {
      headers: { }
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.users)) {
        const formatted = data.users.map((u) => ({
          id: String(u.id || u._id),
          name: u.name,
          email: u.email,
          role: normalizeRole(u.role),
          department: u.department || '',
          jobLevel: u.jobLevel || '',
          designApprovalRole:u.designApprovalRole??null,canAssignDesignWork:Boolean(u.canAssignDesignWork),menuAccess:u.menuAccess || [], assignedMenus:u.assignedMenus ?? null,
          productionApprover: Boolean(u.productionApprover),
          avatar: u.avatar,
          invitationPending:Boolean(u.invitationPending),createdAt: u.createdAt
        }));
        saveStoredUsers(formatted);
        return formatted;
      }
    }
  } catch (err) {
    console.warn('[Auth Service] /api/users request failed:', err.message);
  }
  return [];
}

export async function createUser(userData, currentUser = null) {
  const token = hasSession();
  const cleanEmail = (userData.email || '').trim().toLowerCase();
  const requester = currentUser || getCurrentUser();
  const requestedRole = normalizeRole(userData.role || ROLES.VIEWER);

  // Determine required permission
  let requiredPerm;
  if (requestedRole === ROLES.SUPER_ADMIN) {
    requiredPerm = PERMISSIONS.USER_CREATE_SUPER_ADMIN;
  } else if (requestedRole === ROLES.ADMIN) {
    requiredPerm = PERMISSIONS.USER_CREATE_ADMIN;
  } else {
    requiredPerm = PERMISSIONS.USER_CREATE_VIEWER;
  }

  if (!hasPermission(requester, requiredPerm)) {
    throw new Error(`Access denied. You do not have permission to create accounts with role "${requestedRole}".`);
  }

  const payload = {
    ...userData,
    email: cleanEmail,

    role: requestedRole
  };

  delete payload.password;
  if (!token) {
    throw new Error('Authentication required. Please sign in to create accounts.');
  }

  const res = await secureFetch('/api/users', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'},
    body: JSON.stringify(payload)
  });

  if (res.ok) {
    const data = await res.json();
    const userObj = {
      id: String(data.user.id || data.user._id),
      name: data.user.name,
      email: data.user.email,
      role: normalizeRole(data.user.role),
      avatar: data.user.avatar,
      invitation:data.invitation,invitationPending:Boolean(data.user.invitationPending),createdAt: data.user.createdAt
    };
    const users = getStoredUsers().filter((u) => u.email.toLowerCase() !== cleanEmail);
    saveStoredUsers([...users, userObj]);
    return userObj;
  } else {
    let errMsg = 'Failed to create user.';
    try {
      const errData = await res.json();
      if (errData && errData.error) errMsg = errData.error;
    } catch {}
    throw new Error(errMsg);
  }
}

export async function setProductionApprover(id, enabled) {
  const token = hasSession();
  if (!token) throw new Error('Authentication required.');
  const response = await secureFetch(`/api/users/${id}/production-approver`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json'},
    body: JSON.stringify({ enabled })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Unable to update production approver.');
  return data.user;
}

export async function updateUser(id, updatedFields, currentUser = null) {
  const token = hasSession();
  const requester = currentUser || getCurrentUser();

  const users = getStoredUsers();
  const targetUser = users.find((u) => String(u.id) === String(id) || u.email.toLowerCase() === String(id).toLowerCase());

  const targetCurrentRole = targetUser ? normalizeRole(targetUser.role) : ROLES.VIEWER;

  // Determine required edit permission
  let editPerm;
  if (targetCurrentRole === ROLES.SUPER_ADMIN) {
    editPerm = PERMISSIONS.USER_UPDATE_SUPER_ADMIN;
  } else if (targetCurrentRole === ROLES.ADMIN) {
    editPerm = PERMISSIONS.USER_UPDATE_ADMIN;
  } else {
    editPerm = PERMISSIONS.USER_UPDATE_VIEWER;
  }

  if (targetUser && !hasPermission(requester, editPerm, targetUser)) {
    throw new Error(`Access denied. You do not have permission to edit ${targetCurrentRole.replace('_', ' ')} accounts.`);
  }

  // Role modification permission
  if (updatedFields.role) {
    const newRole = normalizeRole(updatedFields.role);
    if (newRole !== targetCurrentRole) {
      if (!canAssignRole(requester?.role, newRole)) {
        throw new Error('Access denied. You can only assign roles below your own account level.');
      }
      if (targetCurrentRole === ROLES.SUPER_ADMIN && newRole !== ROLES.SUPER_ADMIN) {
        const superAdminCount = users.filter((u) => normalizeRole(u.role) === ROLES.SUPER_ADMIN).length;
        if (superAdminCount <= 1) {
          throw new Error('Operation blocked. Cannot demote the final remaining Super Administrator account.');
        }
      }
    }
  }

  if (!token) {
    throw new Error('Authentication required. Please sign in to update accounts.');
  }

  const res = await secureFetch(`/api/users/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json'},
    body: JSON.stringify(updatedFields)
  });

  if (res.ok) {
    const data = await res.json();
    const userObj = {
      id: String(data.user.id || data.user._id),
      name: data.user.name,
      email: data.user.email,
      role: normalizeRole(data.user.role),
      avatar: data.user.avatar,
      createdAt: data.user.createdAt
    };
    const updatedList = users.map((u) => (String(u.id) === String(id) ? userObj : u));
    saveStoredUsers(updatedList);
    return userObj;
  } else {
    let errMsg = 'Failed to update user.';
    try {
      const errData = await res.json();
      if (errData && errData.error) errMsg = errData.error;
    } catch {}
    throw new Error(errMsg);
  }
}

export async function deleteUser(id, currentUser = null) {
  const token = hasSession();
  const requester = currentUser || getCurrentUser();
  const requesterId = String(requester?.id || requester?._id);

  const users = getStoredUsers();
  const targetUser = users.find((u) => String(u.id) === String(id) || u.email.toLowerCase() === String(id).toLowerCase());

  if (targetUser) {
    const targetRole = normalizeRole(targetUser.role);
    const targetId = String(targetUser.id);
    const superAdminCount = users.filter((u) => normalizeRole(u.role) === ROLES.SUPER_ADMIN).length;

    // 1. Safety Rule: Cannot delete final remaining Super Admin
    if (targetRole === ROLES.SUPER_ADMIN && superAdminCount <= 1) {
      throw new Error('Protection rule: Cannot delete the final remaining Super Administrator account. At least one Super Admin must remain.');
    }

    // 2. Prevent self-deletion for Super Admin
    if (requesterId === targetId && targetRole === ROLES.SUPER_ADMIN) {
      throw new Error('You cannot delete your own active Super Administrator account. Please have another Super Admin manage this account.');
    }

    // 3. Permission check
    let deletePerm;
    if (targetRole === ROLES.SUPER_ADMIN) {
      deletePerm = PERMISSIONS.USER_DELETE_SUPER_ADMIN;
    } else if (targetRole === ROLES.ADMIN) {
      deletePerm = PERMISSIONS.USER_DELETE_ADMIN;
    } else {
      deletePerm = PERMISSIONS.USER_DELETE_VIEWER;
    }

    if (!hasPermission(requester, deletePerm, targetUser, { superAdminCount })) {
      throw new Error(`Access denied. You do not have permission to delete ${targetRole.replace('_', ' ')} accounts.`);
    }
  }

  if (!token) {
    throw new Error('Authentication required. Please sign in to delete accounts.');
  }

  const res = await secureFetch(`/api/users/${id}`, {
    method: 'DELETE',
    headers: { }
  });

  if (res.ok) {
    const updatedUsers = users.filter((u) => String(u.id) !== String(id) && u.email.toLowerCase() !== String(id).toLowerCase());
    saveStoredUsers(updatedUsers);
    return updatedUsers;
  } else {
    let errMsg = 'Failed to delete user.';
    try {
      const errData = await res.json();
      if (errData && errData.error) errMsg = errData.error;
    } catch {}
    throw new Error(errMsg);
  }
}

export async function resendUserInvitation(id,invitationCode=''){
 const response=await secureFetch(`/api/users/${id}/invitation`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({invitationCode})});
 const data=await response.json();
 if(!response.ok||!data.invitation?.sent)throw Error(data.invitation?.message||data.error||'Invitation email was not sent.');
 return data;
}
