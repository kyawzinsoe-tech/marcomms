const {hasPermission,PERMISSIONS}=require('../config/rbac');
const {canOpenMenu,viewUnits}=require('../utils/menuAccess');
const {logAuditEvent}=require('../utils/auditLogger');
const scopes={subscriptions:PERMISSIONS.SUBSCRIPTION_READ,tokens:PERMISSIONS.TOKEN_READ,suppliers:PERMISSIONS.SUPPLIER_READ,'production-orders':PERMISSIONS.PRODUCTION_ORDER_READ,users:PERMISSIONS.USER_VIEW,properties:PERMISSIONS.PROPERTY_READ,reports:PERMISSIONS.REPORTS_VIEW};
exports.authorizeExport=(req,res)=>{
 const {scope,format}=req.body;
 if(!Object.hasOwn(scopes,scope)||!['csv','pdf','xlsx'].includes(format))return res.status(400).json({error:'Select a supported export.'});
 const menu=scope==='users'?'user-management':scope;
 const permission=format==='pdf'?PERMISSIONS.REPORTS_PRINT:PERMISSIONS.REPORTS_EXPORT;
 if((scope==='users'&&req.user.role!=='super_admin') || !canOpenMenu(req.user,menu) || !hasPermission(req.user,permission) || !hasPermission(req.user,scopes[scope]) || (scope==='properties'&&!viewUnits(req.user,'properties').length))return res.status(403).json({error:'Your role or assigned scope does not permit this export.'});
 logAuditEvent({actorId:req.user._id,actorRole:req.user.role,action:'EXPORT_AUTHORIZED',targetEntity:scope,metadata:{format}});
 res.json({authorized:true});
};
