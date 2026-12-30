import React from 'react';
import {
  LayoutDashboard,
  AlertTriangle,
  Layers,
  Zap,
  FileText,
  Users,
  LogOut,
  Eye,
  Building2,
  CreditCard,
  Megaphone,
  Truck,
  Printer,
  User as UserIcon,
  BellRing,
  BriefcaseBusiness,
  Boxes,
  PackageSearch,
  Palette,
  Gift
} from 'lucide-react';
import {viewUnits, canOpenMenu, isHead} from '../utils/menuAccess';
import { PERMISSIONS, hasPermission } from '../config/rbac';

export function Sidebar({
  assetPillars = [],
  hiddenMenus = [],
  activeSection,
  onNavigate,
  alertCount,
  saveStatus,
  user,
  isSuperAdmin,
  isAdmin,
  onLogout
  , mobileOpen = false, onMobileClose
}) {
  // Navigation groups with role-based visibility
  const canReadBank = user && hasPermission(user, PERMISSIONS.ASSET_READ_BANK);
  const canReadPay = user && hasPermission(user, PERMISSIONS.ASSET_READ_PAY);
  const canReadComms = user && hasPermission(user, PERMISSIONS.ASSET_READ_COMMS);
  const canReadSuppliers = user && hasPermission(user, PERMISSIONS.SUPPLIER_READ);
  const canReadProduction = user && hasPermission(user, PERMISSIONS.PRODUCTION_ORDER_READ);
  const canViewUsers = user && hasPermission(user, PERMISSIONS.USER_VIEW);
  const canViewRecruitment = canOpenMenu(user,'recruitment') && user && (isSuperAdmin || isAdmin || user.role === 'head_brand' || ['head', 'deputy_head', 'manager'].includes(user.jobLevel));
  const canReadProperties = user && hasPermission(user, PERMISSIONS.PROPERTY_READ);

  const mainNavItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'alerts', label: 'Alerts', icon: AlertTriangle, badge: alertCount },
    { id: 'subscriptions', label: 'Subscriptions', icon: Layers },
    { id: 'tokens', label: 'Token Usage', icon: Zap },
    { id: 'important-work', label: 'Important Work', icon: BellRing },
    { id: 'reports', label: 'Reports & Data', icon: FileText, separatorBefore: true }
  ];

  const builtinAssetItems = [
    { id: 'kbz-bank', label: 'KBZ Bank', icon: Building2, visible: canReadBank },
    { id: 'kbz-pay', label: 'KBZPay', icon: CreditCard, visible: canReadPay },
    { id: 'kbz-comms', label: 'KBZBank Comms', icon: Megaphone, visible: canReadComms }
  ].filter((item) => item.visible);

  const assetPillarItems = [{id:'design-mockup',label:'Design Mockup',icon:Palette,permissionMenu:'reports'},...(isSuperAdmin?[{id:'production-guidelines',label:'Production Guidelines',icon:Printer}]:[]),...builtinAssetItems.map(item=>{const key=item.id.replaceAll('-','_');const config=assetPillars.find(p=>p.key===key);return {...item,label:config?.label||item.label,visible:!config?.archived&&!config?.mergedInto};}).filter(item=>item.visible),...assetPillars.filter(p=>p.key.startsWith('custom_')&&!p.archived&&!p.mergedInto&&(isSuperAdmin||[...(p.viewRoles||[]),...(p.writeRoles||[])].includes(user?.role))).map(p=>({id:'asset-'+p.key,label:p.label,icon:Building2}))];

  const procurementItems = [
    { id: 'suppliers', label: 'Supplier Directory', icon: Truck, visible: canReadSuppliers },
    { id: 'production-orders', label: 'Production Orders', icon: Printer, visible: canReadProduction }
    ,{ id: 'production-inventory', label: 'Production Item Store', icon: Boxes, visible: viewUnits(user,'posm').length > 0 }
  ].filter((item) => item.visible);

  const adminNavItems = [
    {id:'brand-settings',label:'Brand Content',icon:Palette,visible:isSuperAdmin},
    { id: 'user-management', label: 'User Management', icon: Users, visible: canViewUsers }
  ].filter((item) => item.visible);

  const peopleItems = [
    { id: 'recruitment', label: 'Interview Process', icon: BriefcaseBusiness, visible: canViewRecruitment }
  ].filter((item) => item.visible);

  const propertyItems = [
    { id: 'properties', label: 'Properties List', icon: PackageSearch, visible: canReadProperties }
  ].filter((item) => item.visible);

  const handleNav = (id, e) => {
    e.preventDefault();
    onNavigate(id);
    onMobileClose?.();
  };

  const renderNavGroup = (items) => (
    <div className="nav-links">
      {items.filter(item=>!hiddenMenus.includes(item.id) && (item.id.startsWith('asset-custom_') || canOpenMenu(user,item.permissionMenu||item.id))).map((item) => {
        const Icon = item.icon;
        const isActive = activeSection === item.id;
        const hasSeparator = Boolean(item.separatorBefore);

        return (
          <React.Fragment key={item.id}>
            {hasSeparator && (
              <div
                style={{
                  height: '1px',
                  background: 'rgba(255, 255, 255, 0.08)',
                  margin: '8px 4px 8px'
                }}
              />
            )}
            <a
              href={item.id==='gift-sets'?'/#gift-sets':`#${item.id}`}
              onClick={(e) => handleNav(item.id, e)}
              className={`nav-item ${isActive ? 'active' : ''}`}
            >
              <div className="nav-item-content">
                <Icon size={18} />
                <span>{item.label}</span>
              </div>
              {Boolean(item.badge) && (
                <span className="nav-badge">{item.badge}</span>
              )}
            </a>
          </React.Fragment>
        );
      })}
    </div>
  );

  return (
    <><button type="button" className="mobile-menu-backdrop" aria-label="Close menu" onClick={onMobileClose} /><aside className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
      {/* Brand Header */}
      <div className="brand-section">
        <div className="brand-logo-card">
          <img
            src="/images/Logo_Lockup-01.png"
            alt="KBZ Bank & KBZPay"
            className="brand-logo-img"
          />
        </div>
        <div>
          <div className="brand-title">Creative Hub</div>
          <div className="brand-subtitle">Marcomms Webportal</div>
        </div>
      </div>

      {/* Core Subscriptions & Tools */}
      {renderNavGroup(mainNavItems)}

      <a href="/brand/identity" className="nav-item" style={{display:'flex',alignItems:'center',gap:'12px',padding:'12px 18px',marginTop:'12px'}}><Layers size={20}/><span>Brand Identity ↗</span></a>
      {/* Asset Pillars Group */}
      {assetPillarItems.length > 0 && (
        <div style={{ marginTop: '18px' }}>
          <div className="nav-group-header">Asset Pillars</div>
          {renderNavGroup(assetPillarItems)}
        </div>
      )}

      {canOpenMenu(user,'gift-sets')&&!hiddenMenus.includes('gift-sets')&&<div style={{marginTop:'18px'}}><div className="nav-group-header">Merchandising</div>{renderNavGroup([{id:'gift-sets',label:'Gift Sets & Orders',icon:Gift}])}</div>}

      {/* Procurement & Vendors Group */}
      {procurementItems.length > 0 && (
        <div style={{ marginTop: '18px' }}>
          <div className="nav-group-header">Procurement & Vendors</div>
          {renderNavGroup(procurementItems)}
        </div>
      )}

      {propertyItems.length > 0 && (
        <div style={{ marginTop: '18px' }}>
          <div className="nav-group-header">Property Management</div>
          {renderNavGroup(propertyItems)}
        </div>
      )}

      {/* Administration Group */}
      {peopleItems.length > 0 && (
        <div style={{ marginTop: '18px' }}>
          <div className="nav-group-header">People &amp; Recruitment</div>
          {renderNavGroup(peopleItems)}
        </div>
      )}

      {/* Administration Group */}
      {adminNavItems.length > 0 && (
        <div style={{ marginTop: '18px' }}>
          <div className="nav-group-header">Administration</div>
          {renderNavGroup(adminNavItems)}
        </div>
      )}

      {/* Account / Session Area (Positioned directly below User Management) */}
      <div className="sidebar-footer">
        {isAdmin ? (
          <div className="save-status-card">
            <div className="pulse-dot" />
            <div>
              <b>{saveStatus}</b>
              <small>{isSuperAdmin ? 'Super Admin authority' : 'Realtime cloud & local sync'}</small>
            </div>
          </div>
        ) : (
          <div className="save-status-card" style={{ background: 'rgba(255, 255, 255, 0.04)', border: '1px solid var(--sidebar-border)' }}>
            <div style={{ color: '#60a5fa', display: 'flex', alignItems: 'center' }}>
              <Eye size={14} />
            </div>
            <div>
              <b style={{ color: '#ffffff' }}>{isHead(user) ? 'Head Access' : 'Role Access'}</b>
              <small>{isHead(user) ? 'Manage your team records' : 'Assigned permissions active'}</small>
            </div>
          </div>
        )}

        {user && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div className="user-profile-card">
              <div className="user-avatar-wrap">
                {user.avatar ? (
                  <img src={user.avatar} alt={user.name} className="user-avatar" />
                ) : (
                  <div className="user-avatar-placeholder">
                    <UserIcon size={16} />
                  </div>
                )}
              </div>

              <div className="user-meta">
                <div className="user-name-row">
                  <span className="user-name">{user.name}</span>
                  <span
                    className={`user-role-badge ${
                      isSuperAdmin
                        ? 'badge-role-superadmin'
                        : isAdmin
                        ? 'badge-role-admin'
                        : 'badge-role-user'
                    }`}
                  >
                    {(user.role || 'viewer').toUpperCase().replace(/_/g, ' ')}
                  </span>
                </div>
                <span className="user-email">{user.email}</span>
              </div>
            </div>

            <button
              type="button"
              className="btn-sidebar-logout"
              onClick={onLogout}
              title="Sign Out of Marcomms Webportal"
            >
              <LogOut size={15} />
              <span>Log Out</span>
            </button>
          </div>
        )}
      </div>
    </aside></>
  );
}
