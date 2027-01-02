import {normalizeReportScope,tokenLedger} from './utils/tokenLedger';
import {REPORT_SCOPES,reportScopeLabel,reportScopeData} from './utils/reportScope';


import {cleanPortalQuery} from './utils/portalQuery';

import { scopedTokenData } from './utils/tokenScope';
import { renewSubscriptionRecord } from './services/api';
import { BrandLoading } from './components/BrandLoading';


import {authRequest} from './services/secureFetch';



import {pillarApi} from './services/assetPillarService';

import {loadPortalMenus} from './services/portalMenuService';
import React, { useState, useEffect, useCallback, lazy, Suspense } from 'react';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import { useDashboardState } from './hooks/useDashboardState';
import {
  fetchUsersApi,
  createUser,
  updateUser,
  deleteUser,
  setProductionApprover
} from './services/authService';
import { ROLES, PERMISSIONS, normalizeRole } from './config/rbac';
import {consumePasswordResetLink} from './services/passwordResetLink';
import { LoginPage } from './components/LoginPage';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { KpiGrid } from './components/KpiGrid';
import { AlertsSection } from './components/AlertsSection';
import { SubscriptionsTable } from './components/SubscriptionsTable';
import { TokenSection } from './components/TokenSection';
import { TokenHistoryTable } from './components/TokenHistoryTable';
import { UserModal } from './components/UserModal';
import { SubscriptionModal } from './components/SubscriptionModal';
import { archiveSubscriptionRecord, deleteSubscriptionRecord, saveSubscriptionRecord } from './services/api';
import { TokenModal } from './components/TokenModal';
import { Building2, CreditCard, Megaphone, Loader2 } from 'lucide-react';
import { Toast } from './components/Toast';



import { ErrorDialog } from './components/common/ErrorDialog';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { CommandPalette } from './components/common/CommandPalette';



import {viewUnits, managedUnits, canOpenMenu, MENU_DEFINITIONS} from './utils/menuAccess';


const GiftSetsSection = lazy(() => import('./components/gift-sets/GiftSetsSection').then(m => ({default:m.GiftSetsSection}))); 
const AgencyPage = lazy(() => import('./components/AgencyPage').then(m => ({default:m.AgencyPage}))); 
const DesignMockupSection = lazy(() => import('./components/DesignMockupSection').then(m => ({default:m.DesignMockupSection}))); 
const BrandColourEditor = lazy(() => import('./components/BrandColourEditor').then(m => ({default:m.BrandColourEditor}))); 
const BrandIdentityPage = lazy(() => import('./components/BrandIdentityPage').then(m => ({default:m.BrandIdentityPage}))); 
const AdminSecurityPanel = lazy(() => import('./components/AdminSecurityPanel').then(m => ({default:m.AdminSecurityPanel}))); 
const ProductionGuidelines = lazy(() => import('./components/ProductionGuidelines').then(m => ({default:m.ProductionGuidelines}))); 
const AssetPillarSettings = lazy(() => import('./components/AssetPillarSettings').then(m => ({default:m.AssetPillarSettings}))); 
const PortalMenuSettings = lazy(() => import('./components/PortalMenuSettings').then(m => ({default:m.PortalMenuSettings}))); 
const AssetLibrarySection = lazy(() => import('./components/assets/AssetLibrarySection').then(m => ({default:m.AssetLibrarySection}))); 
const SupplierDirectorySection = lazy(() => import('./components/suppliers/SupplierDirectorySection').then(m => ({default:m.SupplierDirectorySection}))); 
const ProductionOrdersSection = lazy(() => import('./components/production-orders/ProductionOrdersSection').then(m => ({default:m.ProductionOrdersSection}))); 
const ImportantWorkSection = lazy(() => import('./components/ImportantWorkSection').then(m => ({default:m.ImportantWorkSection}))); 
const RecruitmentSection = lazy(() => import('./components/recruitment/RecruitmentSection').then(m => ({default:m.RecruitmentSection}))); 
const ProductionInventorySection = lazy(() => import('./components/production-inventory/ProductionInventorySection').then(m => ({default:m.ProductionInventorySection}))); 
const PropertiesListSection = lazy(() => import('./components/properties/PropertiesListSection').then(m => ({default:m.PropertiesListSection}))); 

// Lazy-loaded chunked components for optimized initial bundle loading
const ReportsDataSection = lazy(() =>
  import('./components/ReportsDataSection').then((m) => ({ default: m.ReportsDataSection }))
);
const UserManagementSection = lazy(() =>
  import('./components/UserManagementSection').then((m) => ({ default: m.UserManagementSection }))
);
const PrintReport = lazy(() =>
  import('./components/PrintReport').then((m) => ({ default: m.PrintReport }))
);
import { fetchSuppliers } from './services/supplierService';
import { fetchProductionOrders } from './services/productionOrderService';
import { fetchAssets } from './services/assetService';

const HASH_MAP = {
  '': 'dashboard',
  '#': 'dashboard',
  'dashboard': 'dashboard',
  'alerts': 'alerts',
  'production-guidelines': 'production-guidelines',
  'brand-settings':'brand-settings',
  'subscriptions': 'subscriptions',
  'tokens': 'tokens',
  'token-usage': 'tokens',
  'magnific': 'tokens',
  'important-work': 'important-work',
  'reminders': 'important-work',
  'gift-sets':'gift-sets',
  'gift-set':'gift-sets',
  'design-mockup':'design-mockup',
  'reports': 'reports',
  'reports-data': 'reports',
  'kbz-bank': 'kbz-bank',
  'asset-kbz-bank': 'kbz-bank',
  'kbz-pay': 'kbz-pay',
  'asset-kbz-pay': 'kbz-pay',
  'kbz-comms': 'kbz-comms',
  'asset-kbz-comms': 'kbz-comms',
  'suppliers': 'suppliers',
  'supplier-directory': 'suppliers',
  'production-orders': 'production-orders',
  'production': 'production-orders',
  'production-inventory': 'production-inventory',
  'production-store': 'production-inventory',
  'properties': 'properties',
  'property-list': 'properties',
  'recruitment': 'recruitment',
  'interview-process': 'recruitment',
  'user-management': 'user-management',
  'users': 'user-management'
};

const getCanonicalSection = (hash) => {
  if((!hash||hash==='#design-mockup')&&new URLSearchParams(window.location.search).get('mockup')==='giftset')return 'gift-sets';
  if (!hash) return 'dashboard';
  const clean = hash.replace(/^#\/?/, '').trim().toLowerCase();
  return /^asset-custom_[a-f0-9]+$/.test(clean) ? clean : HASH_MAP[clean] || 'dashboard';
};

const incomingResetToken = consumePasswordResetLink(window.location, window.history);
if(window.location.pathname.replace(/\/$/,'')==='/brand/identity/gift-sets'||(['/', '/index.html'].includes(window.location.pathname)&&new URLSearchParams(window.location.search).get('mockup')==='giftset')){window.history.replaceState({},'', '/#gift-sets');}

function DashboardApp() {
  const [resetToken,setResetToken] = useState(incomingResetToken);
  const { user, isSuperAdmin, isAdmin, can, isAuthenticated, logout, loading, authError, retrySession } = useAuth();

  const {
    state,
    saveStatus,
    reportMonth,
    subscriptions,
    selectedMonthEntries,
    selectedYear,
    selectedYearEntries,
    totalSubscriptionsCount,
    activeSubscriptionsCount,
    activePercentage,
    knownMonthlyCost,
    magnificAllocationTotal,
    selectedMonthTokensUsed,
    selectedMonthTokenCost,
    alerts,
    overdueCount,
    executiveSummary,
    dashboardError,
    setReportMonth,
    addSubscription,
    updateSubscription,
    archiveSubscription,
    deleteSubscription,
    addTokenEntry,
    updateTokenEntry,
    archiveTokenEntry,
    deleteTokenEntry,
    importBackup,
    resetToDemo
  } = useDashboardState();

  const [assetPillars,setAssetPillars] = useState([]);
  const [pillarsLoaded,setPillarsLoaded] = useState(false);
  const refreshPillars=useCallback(()=>pillarApi().then(data=>{setAssetPillars(data.pillars);setPillarsLoaded(true);}),[]);
  useEffect(()=>{if(!isAuthenticated)return;const refresh=()=>refreshPillars().catch(()=>{});refresh();window.addEventListener('focus',refresh);const timer=setInterval(refresh,60000);return()=>{clearInterval(timer);window.removeEventListener('focus',refresh);};},[isAuthenticated,refreshPillars]);
  const [hiddenMenus,setHiddenMenus] = useState([]);
  useEffect(()=>{if(!isAuthenticated)return; const refresh=()=>loadPortalMenus().then(setHiddenMenus).catch(()=>{});refresh();window.addEventListener('focus',refresh);const timer=setInterval(refresh,60000);return()=>{clearInterval(timer);window.removeEventListener('focus',refresh);};},[isAuthenticated]);
  const [reportView,setReportView]=useState('reports');
  const [activeSection, setActiveSection] = useState(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      return getCanonicalSection(window.location.hash);
    }
    return 'dashboard';
  });
  const [editingSubscription, setEditingSubscription] = useState(null);
  const [isSubModalOpen, setIsSubModalOpen] = useState(false);
  const [editingToken, setEditingToken] = useState(null);
  const [isTokenModalOpen, setIsTokenModalOpen] = useState(false);
  const [printScope,setPrintScope]=useState('All');
  const canDataEntry=!!user && ['super_admin','admin','head_brand','bank_design','pay_design','comms_design','procurement_officer'].includes(user.role);
  const [tokenReportScope,setTokenReportScope]=useState('All');
  const [printType, setPrintType] = useState(null);
  const [reportPicker, setReportPicker] = useState(null);
  const [reportSections, setReportSections] = useState(['subscriptions', 'tokens']);
  const [printData, setPrintData] = useState({ suppliers: [], productionOrders: [], assets: [] });
  const [toast, setToast] = useState(null);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // User Management State (Authoritative from Backend MongoDB)
  const [usersList, setUsersList] = useState([]);
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [appError, setAppError] = useState(null);

  // Client-Side Dark/Light Theme State & Persistence
  const [theme, setTheme] = useState(() => {
    try {
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('kbz_theme');
        if (saved === 'dark' || saved === 'light') return saved;
      }
    } catch {
      // Safe fallback for restricted storage environments
    }
    return 'light';
  });

  useEffect(() => {
    try {
      document.documentElement.setAttribute('data-theme', theme);
      localStorage.setItem('kbz_theme', theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
  };

  // Global Cmd+K / Ctrl+K keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Preload search/print data for Omnisearch when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      Promise.all([
        fetchSuppliers().catch(() => []),
        fetchProductionOrders().catch(() => []),
        fetchAssets({ library: 'kbz_bank' }).catch(() => []),
        fetchAssets({ library: 'kbz_pay' }).catch(() => []),
        fetchAssets({ library: 'kbz_comms' }).catch(() => [])
      ]).then(([supData, poData, bankAssets, payAssets, commsAssets]) => {
        setPrintData({
          suppliers: supData || [],
          productionOrders: poData || [],
          assets: [...(bankAssets || []), ...(payAssets || []), ...(commsAssets || [])]
        });
      }).catch(() => {});
    }
  }, [isAuthenticated]);

  const refreshUsers = useCallback(async () => {
    if (isAuthenticated && isAdmin) {
      try {
        const liveUsers = await fetchUsersApi();
        if (Array.isArray(liveUsers)) {
          setUsersList(liveUsers);
        }
      } catch {
        // A later manual refresh can retry without exposing backend details.
      }
    }
  }, [isAuthenticated, isAdmin]);

  const handleSetProductionApprover = async (targetUser, enabled) => {
    try {
      await setProductionApprover(targetUser.id, enabled);
      await refreshUsers();
      showToast(`${targetUser.name} ${enabled ? 'assigned as' : 'removed from'} Production Approver.`, 'success');
    } catch (err) {
      showToast(err.message || 'Unable to update approver.', 'error');
    }
  };

  // Sync users from MongoDB when authenticated as Admin / Super Admin
  useEffect(() => {
    if (isAuthenticated && isAdmin) {
      refreshUsers();
    }
  }, [isAuthenticated, isAdmin, refreshUsers]);

  // Route permission validator
  const checkPermissionForSection = useCallback((sec) => {
    if(sec==='design-mockup')sec='reports';
    if(sec==='brand-settings')return isSuperAdmin&&!hiddenMenus.includes(sec);
    if(sec==='production-guidelines') return isSuperAdmin && !hiddenMenus.includes(sec);
    if(sec.startsWith('asset-custom_')) {const pillar=assetPillars.find(p=>'asset-'+p.key===sec);return !!pillar&&!pillar.archived&&!pillar.mergedInto&&(isSuperAdmin||[...(pillar.viewRoles||[]),...(pillar.writeRoles||[])].includes(user?.role));}
    const builtinPillar=assetPillars.find(p=>p.key===sec.replaceAll('-','_'));
    if(builtinPillar?.archived || builtinPillar?.mergedInto) return false;
    if(hiddenMenus.includes(sec)) return false;
    if(!canOpenMenu(user,sec)) return false;
    switch (sec) {
      case 'kbz-bank':
        return can(PERMISSIONS.ASSET_READ_BANK);
      case 'kbz-pay':
        return can(PERMISSIONS.ASSET_READ_PAY);
      case 'kbz-comms':
        return can(PERMISSIONS.ASSET_READ_COMMS);
      case 'suppliers':
        return can(PERMISSIONS.SUPPLIER_READ);
      case 'production-inventory':
        return viewUnits(user,'posm').length > 0;
      case 'production-orders':
        return can(PERMISSIONS.PRODUCTION_ORDER_READ);
      case 'properties':
        return can(PERMISSIONS.PROPERTY_READ);
      case 'user-management':
        return isAdmin;
      case 'recruitment':
        return isSuperAdmin || isAdmin || ['head', 'deputy_head', 'manager'].includes(user?.jobLevel);
      default:
        return true;
    }
  }, [can, isAdmin, isSuperAdmin, user, hiddenMenus, assetPillars]);

  // Synchronize activeSection with window.location.hash and browser Back/Forward navigation
  useEffect(() => {
    if (!isAuthenticated) return;

    const handleHashChange = () => {
      const target = getCanonicalSection(window.location.hash);
      if(target==='gift-sets'&&new URLSearchParams(window.location.search).get('mockup')==='giftset'){
        const next=new URL(window.location.href);next.searchParams.delete('mockup');next.hash='gift-sets';window.history.replaceState({},'',next.pathname+next.search+next.hash);
      }
      if(target.startsWith('asset-custom_')&&!pillarsLoaded)return;
      if (checkPermissionForSection(target)) {
        setActiveSection(target);
      } else {
        const fallback=MENU_DEFINITIONS.map(([id])=>id).find(id=>checkPermissionForSection(id));
        setActiveSection(fallback || 'no-access');
        if(fallback && window.location.hash !== '#'+fallback) window.location.hash='#'+fallback;
      }
      window.scrollTo({ top: 0, behavior: 'instant' });
    };

    handleHashChange();

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [isAuthenticated, checkPermissionForSection, pillarsLoaded]);

  const handleNavigate = (sec) => {
    if (!checkPermissionForSection(sec)) return;
    setActiveSection(sec);
    if (window.location.hash !== `#${sec}`) {
      window.location.hash = `#${sec}`;
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  // Subscriptions Modal Handlers
  const handleOpenAddSubscription = () => {
    if (!canDataEntry) throw new Error('This account has view-only access.');
    setEditingSubscription(null);
    setIsSubModalOpen(true);
  };

  const handleOpenEditSubscription = (sub) => {
    if (!canDataEntry) throw new Error('This account has view-only access.');
    setEditingSubscription(sub);
    setIsSubModalOpen(true);
  };

  const handleRenewSubscription = async (sub,expiry) => {
    const saved=await renewSubscriptionRecord(sub,expiry);
    updateSubscription(saved.id,saved,false);
    showToast(`Renewal completed for ${saved.product}. New expiry: ${saved.expiry}.`, 'success');
  };

  const handleSaveSubscription = async (formData) => {
    if (!canDataEntry) throw new Error('This account has view-only access.');
    try {
      const saved = await saveSubscriptionRecord(formData, editingSubscription?.id);
      if (editingSubscription) updateSubscription(saved.id, saved, false);
      else addSubscription(saved, false);
      showToast(`${editingSubscription ? 'Updated' : 'Added'} "${formData.product}" subscription.`, 'success');
    } catch (error) {
      showToast(error.message || 'Unable to save subscription.', 'error');
      throw error;
    }
  };

  const handleArchiveSubscription = async (id) => {
    if (!isAdmin) return;
    try {
      await archiveSubscriptionRecord(id);
      archiveSubscription(id);
      showToast('Subscription archived from active view.', 'info');
    } catch (error) {
      showToast(error.message || 'Unable to archive subscription.', 'error');
    }
  };

  const handleDeleteSubscription = async (id) => {
    if (!isSuperAdmin) return;
    try {
      await deleteSubscriptionRecord(id);
      deleteSubscription(id);
      showToast('Subscription permanently deleted.', 'info');
    } catch (error) {
      showToast(error.message || 'Unable to delete subscription.', 'error');
    }
  };

  // Token Modal Handlers
  const handleOpenNewToken = () => {
    if (!canDataEntry) throw new Error('This account has view-only access.');
    setEditingToken(null);
    setIsTokenModalOpen(true);
  };

  const handleOpenEditToken = (tok) => {
    if (!canDataEntry) throw new Error('This account has view-only access.');
    setEditingToken(tok);
    setIsTokenModalOpen(true);
  };

  const handleSaveToken = async (formData) => {
    if (!canDataEntry) throw new Error('This account has view-only access.');
    const account=String(formData.account||'').trim().toLowerCase();
    const ledger=tokenLedger(subscriptions,state.tokenEntries).find(row=>row.account===account);
    const previous=editingToken&&!editingToken.archived&&String(editingToken.account||'').trim().toLowerCase()===account?Number(editingToken.tokens)||0:0;
    const entered=Number(formData.tokens)||0,available=Math.max(0,(ledger?.purchased||0)-(ledger?.used||0)+previous);
    if(entered>available&&!(previous>0&&entered<=previous))throw new Error(`ဝယ်ထားသော Token ထက် ကျော်လွန်နေပါသည်။ Purchased: ${(ledger?.purchased||0).toLocaleString()} · Used: ${(ledger?.used||0).toLocaleString()} · Available: ${available.toLocaleString()} · Entered: ${entered.toLocaleString()}. မသိမ်းထားပါ။`);
    if (editingToken) {
      await updateTokenEntry(editingToken.id, formData);
      showToast('Updated token usage entry.', 'success');
    } else {
      await addTokenEntry(formData);
      showToast('Recorded new token usage entry.', 'success');
    }
  };

  // User Management Handlers (3-Tier Canonical RBAC)
  const handleOpenAddUser = () => {
    if (!isAdmin) return;
    setEditingUser(null);
    setIsUserModalOpen(true);
  };

  const handleOpenEditUser = (targetUser) => {
    if (!targetUser) return;
    const targetRole = normalizeRole(targetUser.role);
    let editPerm;
    if (targetRole === ROLES.SUPER_ADMIN) {
      editPerm = PERMISSIONS.USER_UPDATE_SUPER_ADMIN;
    } else if (targetRole === ROLES.ADMIN) {
      editPerm = PERMISSIONS.USER_UPDATE_ADMIN;
    } else {
      editPerm = PERMISSIONS.USER_UPDATE_VIEWER;
    }

    if (!can(editPerm, targetUser)) {
      setAppError('You do not have permission to edit this account.');
      return;
    }
    setEditingUser(targetUser);
    setIsUserModalOpen(true);
  };

  const handleSaveUser = async (userData) => {
    if (!isAdmin) throw new Error('Please sign in with an authorized Admin account.');
    if (editingUser) {
      await updateUser(editingUser.id, userData, user);
      await refreshUsers();
      showToast(`User "${userData.name}" updated successfully.`, 'success');
    } else {
      const created=await createUser(userData, user);
      await refreshUsers();
      if(created.invitation?.sent) {
        showToast(`Account created. Invitation email sent to ${userData.email}. Ask the owner to check Inbox and Spam.`, 'success');
      } else {
        setAppError('Account created, but the invitation email was not sent. Open Edit Account and choose Resend invitation email.');
      }
    }
    setIsUserModalOpen(false);
    setEditingUser(null);
  };

  const handleDeleteUser = async (userId) => {
    const targetUser = usersList.find((u) => String(u.id) === String(userId));
    if (!targetUser) {
      setAppError('User account not found.');
      return;
    }

    const targetRole = normalizeRole(targetUser.role);
    const superAdminCount = usersList.filter((u) => normalizeRole(u.role) === ROLES.SUPER_ADMIN).length;

    let deletePerm;
    if (targetRole === ROLES.SUPER_ADMIN) {
      deletePerm = PERMISSIONS.USER_DELETE_SUPER_ADMIN;
    } else if (targetRole === ROLES.ADMIN) {
      deletePerm = PERMISSIONS.USER_DELETE_ADMIN;
    } else {
      deletePerm = PERMISSIONS.USER_DELETE_VIEWER;
    }

    if (!can(deletePerm, targetUser, { superAdminCount })) {
      setAppError('You do not have permission to delete this account.');
      return;
    }

    try {
      await deleteUser(userId, user);
      await refreshUsers();
      showToast('User account removed successfully.', 'info');
    } catch (err) {
      setAppError(err.message || 'Failed to delete user account.');
    }
  };

  // PDF / Print Generation (server-authorized and audited)
  const handlePrint = (type,scope='All') => {
    setPrintScope(normalizeReportScope(scope));
    setReportSections(activeSection === 'tokens' ? ['tokens'] : ['subscriptions', 'tokens'].filter(id => canOpenMenu(user, id)));
    setReportPicker(type);
  };
  useEffect(()=>{const show=event=>setAppError(event.detail || 'The security check failed.');window.addEventListener('marcomms:security-error',show);return()=>window.removeEventListener('marcomms:security-error',show);},[]);
  const printSelectedReport = async () => {
    try{await authRequest('exports',{scope:'reports',format:'pdf'});}catch(error){setAppError(error.message);return;}
    await import('./components/PrintReport');
    setPrintType(reportPicker);
    setReportPicker(null);
    setTimeout(() => window.print(), 500);
  };

  if (resetToken) return <LoginPage initialResetToken={resetToken} onResetExit={()=>setResetToken('')}/>;
  if (loading) return <div className="login-screen"><div className="login-card surface-light"><BrandLoading message="Checking your session…"/></div></div>;
  if (authError && !isAuthenticated) return <div className="login-screen"><div className="login-card surface-light"><h2>Checking your Portal session</h2><p role="alert">{authError}</p><button className="btn btn-primary" onClick={retrySession}>Retry session check</button></div></div>;
  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <div className={`app-container ${activeSection==='important-work'?'work-route':''}`}>
      <Sidebar assetPillars={assetPillars} hiddenMenus={hiddenMenus}
        activeSection={activeSection}
        onNavigate={handleNavigate}
        alertCount={alerts.length}
        saveStatus={saveStatus}
        user={user}
        isSuperAdmin={isSuperAdmin}
        isAdmin={isAdmin}
        onLogout={logout}
        mobileOpen={mobileMenuOpen}
        onMobileClose={() => setMobileMenuOpen(false)}
      />

      <main className="main-content">
        <Suspense fallback={<BrandLoading message="Loading page…" />}>
        <button type="button" className="mobile-menu-button" onClick={() => setMobileMenuOpen(true)} aria-label="Open navigation menu">☰ <span>Menu</span></button>
        <Header reportView={reportView}
          activeSection={activeSection}
          reportMonth={reportMonth}
          onMonthChange={setReportMonth}
          onPrintMonthly={(scope='All') => handlePrint('month',scope)}
          onPrintYearly={(scope='All') => handlePrint('year',scope)}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
          theme={theme}
          onToggleTheme={toggleTheme}
          user={user}
          isSuperAdmin={isSuperAdmin}
          isAdmin={isAdmin}
        />

        {/* VIEW 1: EXECUTIVE DASHBOARD */}
        {activeSection === 'dashboard' && (
          <>
            <KpiGrid
              totalCount={executiveSummary?.subscriptions?.total ?? totalSubscriptionsCount}
              activeCount={executiveSummary?.subscriptions?.active ?? activeSubscriptionsCount}
              activePercentage={activePercentage}
              overdueCount={overdueCount}
              monthlyCost={knownMonthlyCost}
              monthTokensUsed={selectedMonthTokensUsed}
              productionTotal={executiveSummary?.production?.total}
              productionCompleted={executiveSummary?.production?.completed}
              dataSource={executiveSummary?.source}
            />

            {dashboardError && <div className="dashboard-data-warning" role="alert">{dashboardError}</div>}

            {alerts.length > 0 && (
              <AlertsSection
                alerts={alerts}
                isAdmin={isAdmin}
                onRenewSubscription={handleRenewSubscription}
                onEditSubscription={handleOpenEditSubscription}
                onNotify={showToast}
              />
            )}

            {canOpenMenu(user,'subscriptions') && <SubscriptionsTable
              subscriptions={subscriptions}
              tokenEntries={state.tokenEntries}
              isAdmin={canDataEntry}
              canManage={isAdmin}
              isSuperAdmin={isSuperAdmin}
              onAddSubscription={handleOpenAddSubscription}
              onRenewSubscription={handleRenewSubscription}
                onEditSubscription={handleOpenEditSubscription}
              onArchiveSubscription={handleArchiveSubscription}
              onDeleteSubscription={handleDeleteSubscription}
            />}
          </>
        )}

        {activeSection === 'no-access' && <div className="section-card"><h2>No menus assigned</h2><p>Super Admin ထံမှ Menu access ရရှိပြီးမှ အသုံးပြုနိုင်ပါမည်။</p></div>}
        {/* VIEW 2: ALERTS & RENEWALS */}
        {activeSection === 'alerts' && (
          <AlertsSection
            alerts={alerts}
            isAdmin={isAdmin}
            isSuperAdmin={isSuperAdmin}
            onRenewSubscription={handleRenewSubscription}
                onEditSubscription={handleOpenEditSubscription}
            onNotify={showToast}
          />
        )}

        {/* VIEW 3: SUBSCRIPTIONS */}
        {activeSection === 'subscriptions' && (
          <SubscriptionsTable
            subscriptions={subscriptions}
              tokenEntries={state.tokenEntries}
            isAdmin={canDataEntry}
              canManage={isAdmin}
            isSuperAdmin={isSuperAdmin}
            onAddSubscription={handleOpenAddSubscription}
            onRenewSubscription={handleRenewSubscription}
                onEditSubscription={handleOpenEditSubscription}
            onArchiveSubscription={handleArchiveSubscription}
            onDeleteSubscription={handleDeleteSubscription}
          />
        )}

        {/* VIEW 4: TOKEN USAGE & ANALYTICS */}
        {activeSection === 'tokens' && (
          <>
            <TokenSection
              scope={tokenReportScope}
              onScopeChange={setTokenReportScope}
              subscriptions={subscriptions}
              allEntries={state.tokenEntries}
              entries={selectedMonthEntries}
              reportMonth={reportMonth}
              selectedYear={selectedYear}
              tokenAllocationTotal={magnificAllocationTotal}
              tokensUsedTotal={selectedMonthTokensUsed}
              tokenCostTotal={selectedMonthTokenCost}
              isAdmin={canDataEntry}
              canManage={isAdmin}
              onNewTokenEntry={handleOpenNewToken}
              onPrintMonthly={(scope='All') => handlePrint('month',scope)}
              onPrintYearly={(scope='All') => handlePrint('year',scope)}
            />

            <TokenHistoryTable
              entries={scopedTokenData(subscriptions,state.tokenEntries,tokenReportScope).entries}
              reportMonth={reportMonth}
              isAdmin={canDataEntry}
              canManage={isAdmin}
              onEditToken={handleOpenEditToken}
              onArchiveToken={async (id) => {
                if (!isAdmin) return;
                try { await archiveTokenEntry(id); showToast('Token entry archived.', 'info'); } catch(error) { showToast(error.message, 'error'); }
              }}
              onDeleteToken={async (id) => {
                if (!isAdmin) return;
                try { await deleteTokenEntry(id); showToast('Token entry deleted.', 'info'); } catch(error) { showToast(error.message, 'error'); }
              }}
            />
          </>
        )}

        {/* VIEW 5: REPORTS & DATA */}
        {activeSection==='gift-sets'&&checkPermissionForSection('gift-sets')&&<GiftSetsSection/>}
        {activeSection==='design-mockup'&&<DesignMockupSection/>}
        {activeSection === 'reports' && (
          <Suspense
            fallback={
              <div style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
                <Loader2 size={24} className="animate-spin" style={{ margin: '0 auto 12px' }} />
                <div style={{ fontSize: '13px', fontWeight: 600 }}>Loading Reports & Data Hub...</div>
              </div>
            }
          >
            <ReportsDataSection reportView={reportView} onViewChange={setReportView}
              user={user}
              canManageMonthly={managedUnits(user).length > 0}
              reportMonth={reportMonth}
              selectedYear={selectedYear}
              subscriptions={state.subscriptions}
              tokenEntries={state.tokenEntries}
              alerts={alerts}
              fullState={state}
              isAdmin={isAdmin}
              onPrint={handlePrint}
              onImport={importBackup}
              onReset={resetToDemo}
              onNotify={showToast}
            />
          </Suspense>
        )}

        {/* VIEW 6: KBZ BANK ASSET LIBRARY */}
        {activeSection === 'important-work' && (
          <ImportantWorkSection user={user} users={usersList} onNotify={showToast} />
        )}

        {activeSection === 'kbz-bank' && can(PERMISSIONS.ASSET_READ_BANK) && (
          <AssetLibrarySection
            library="kbz_bank"
            title={(assetPillars.find(p=>p.key==='kbz_bank')?.label || 'KBZ Bank')+' Asset Library'}
            subtitle="Official brand identities, vector logomarks, typography, and marketing key visuals for KBZ Bank."
            icon={Building2}
            user={user}
            onNotify={showToast}
          />
        )}

        {/* VIEW 7: KBZPAY ASSET LIBRARY */}
        {activeSection === 'kbz-pay' && can(PERMISSIONS.ASSET_READ_PAY) && (
          <AssetLibrarySection
            library="kbz_pay"
            title={(assetPillars.find(p=>p.key==='kbz_pay')?.label || 'KBZPay')+' Asset Library'}
            subtitle="Official brand assets, mobile app icon sets, partner lockups, and design systems for KBZPay."
            icon={CreditCard}
            user={user}
            onNotify={showToast}
          />
        )}

        {/* VIEW 8: KBZBANK COMMS ASSET LIBRARY */}
        {activeSection === 'kbz-comms' && can(PERMISSIONS.ASSET_READ_COMMS) && (
          <AssetLibrarySection
            library="kbz_comms"
            title={(assetPillars.find(p=>p.key==='kbz_comms')?.label || 'KBZBank Comms')+' Asset Library'}
            subtitle="Corporate communication templates, press kit lockups, event banners, and PR design materials."
            icon={Megaphone}
            user={user}
            onNotify={showToast}
          />
        )}

        {assetPillars.filter(p=>p.key.startsWith('custom_')&&activeSection==='asset-'+p.key&&checkPermissionForSection(activeSection)).map(p=><AssetLibrarySection key={p.key} library={p.key} title={p.label+' Asset Library'} user={user} onNotify={showToast} customPillar={p}/>)}
        {activeSection==='brand-settings'&&isSuperAdmin&&<BrandColourEditor/>}
        {activeSection==='production-guidelines'&&isSuperAdmin&&<ProductionGuidelines/>}
        {/* VIEW 9: PROCUREMENT SUPPLIER DIRECTORY */}
        {activeSection === 'suppliers' && can(PERMISSIONS.SUPPLIER_READ) && (
          <SupplierDirectorySection
            user={user}
            onNotify={showToast}
          />
        )}

        {/* VIEW 10: PRODUCTION ORDERS MATRIX */}
        {activeSection === 'production-orders' && can(PERMISSIONS.PRODUCTION_ORDER_READ) && (
          <ProductionOrdersSection
            users={usersList}
            user={user}
            onNotify={showToast}
          />
        )}

        {activeSection === 'production-inventory' && viewUnits(user,'posm').length > 0 && (
          <ProductionInventorySection user={user} onNotify={showToast} isSuperAdmin={isSuperAdmin} />
        )}

        {activeSection === 'properties' && can(PERMISSIONS.PROPERTY_READ) && (
          <PropertiesListSection user={user} onNotify={showToast} />
        )}

        {activeSection === 'recruitment' && (
          <RecruitmentSection user={user} onNotify={showToast} />
        )}

        {/* VIEW 11: USER MANAGEMENT & ACTIVE SESSIONS */}
        {activeSection === 'user-management' && isAdmin && (
          <Suspense
            fallback={
              <div style={{ padding: '60px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
                <Loader2 size={24} className="animate-spin" style={{ margin: '0 auto 12px' }} />
                <div style={{ fontSize: '13px', fontWeight: 600 }}>Loading User Governance Hub...</div>
              </div>
            }
          >
            {isSuperAdmin && <AssetPillarSettings pillars={assetPillars} onRefresh={refreshPillars} onOpen={handleNavigate}/>}
            {isSuperAdmin && <PortalMenuSettings hiddenMenus={hiddenMenus} onSaved={setHiddenMenus}/> }
            <UserManagementSection
              securityPanel={<AdminSecurityPanel />}
              users={usersList}
              currentUserId={user?.id}
              currentUserRole={user?.role}
              isSuperAdmin={isSuperAdmin}
              onAddUser={handleOpenAddUser}
              onEditUser={handleOpenEditUser}
              onDeleteUser={handleDeleteUser}
              onSetProductionApprover={handleSetProductionApprover}
            />
          </Suspense>
        )}

        <footer style={{ textAlign: 'center', color: '#94a3b8', fontSize: '12px', padding: '24px 0 12px' }}>
          copyright by kbz marcomms.
        </footer>
        </Suspense>
      </main>

      {canDataEntry && (
        <>
          <SubscriptionModal
            isOpen={isSubModalOpen}
            onClose={() => setIsSubModalOpen(false)}
            onSave={handleSaveSubscription}
            subscription={editingSubscription}
          />

          <TokenModal
            isOpen={isTokenModalOpen}
            onClose={() => setIsTokenModalOpen(false)}
            onSave={handleSaveToken}
            tokenEntry={editingToken}
            defaultMonth={reportMonth}
          />

          {isAdmin && <UserModal
            isOpen={isUserModalOpen}
            onClose={() => setIsUserModalOpen(false)}
            onSave={handleSaveUser}
            editingUser={editingUser}
            currentUserRole={user?.role}
          />}
        </>
      )}

      {reportPicker && <div className="modal-overlay"><div className="modal-card report-export-dialog" role="dialog" aria-modal="true" aria-label="Choose PDF sections"><h3>Export PDF report</h3><p>{reportPicker === 'month' ? reportMonth : selectedYear} · Data ရှိသောအပိုင်းများသာ ထုတ်ပါမည်။</p><label className="report-scope-field">အဖွဲ့ ရွေးပါ<select value={printScope} onChange={event=>setPrintScope(event.target.value)}>{REPORT_SCOPES.map(scope=><option key={scope} value={scope}>{reportScopeLabel(scope)}</option>)}</select></label><p className="report-export-hint">Joint projects ကို သက်ဆိုင်ရာအဖွဲ့တွင်ပါမည်။ All teams တွင် တစ်ကြိမ်သာတွက်ပါမည်။</p><div className="report-picker">{[['subscriptions','Subscriptions'],['tokens','AI Token Usage']].filter(([id]) => canOpenMenu(user,id)).map(([id,label]) => <label key={id}><input type="checkbox" checked={reportSections.includes(id)} onChange={e => setReportSections(current => e.target.checked ? [...current,id] : current.filter(item => item !== id))} />{label}</label>)}</div><div className="modal-footer"><button className="btn btn-outline" onClick={() => setReportPicker(null)}>Cancel</button><button className="btn btn-primary" disabled={!reportSections.length} onClick={printSelectedReport}>Print / Save PDF</button></div></div></div>}
      {printType && (
        <Suspense fallback={null}>
          <PrintReport
            ledgerSubscriptions={subscriptions}
            ledgerEntries={state.tokenEntries}
            sections={reportSections}
            type={printType}
            reportMonth={reportMonth}
            selectedYear={selectedYear}
            subscriptions={reportScopeData(subscriptions,[],printScope).subscriptions}
            tokenEntries={reportScopeData([],printType === 'month' ? selectedMonthEntries : selectedYearEntries,printScope).entries}
            scopeLabel={printScope}
            alerts={alerts}
            suppliers={printData.suppliers}
            productionOrders={printData.productionOrders}
            assets={printData.assets}
          />
        </Suspense>
      )}

      {toast && (
        <div className="toast-container">
          <Toast
            message={toast.message}
            type={toast.type}
            onClose={() => setToast(null)}
          />
        </div>
      )}

      <ErrorDialog
        isOpen={Boolean(appError)}
        title="Application Alert"
        message={appError}
        onClose={() => setAppError(null)}
      />

      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onNavigate={handleNavigate}
        user={user}
        isAdmin={isAdmin}
        subscriptions={subscriptions}
              tokenEntries={state.tokenEntries}
        assets={printData.assets}
        suppliers={printData.suppliers}
        productionOrders={printData.productionOrders}
        onAddSubscription={handleOpenAddSubscription}
        onAddToken={handleOpenNewToken}
        onAddUser={handleOpenAddUser}
        onPrintMonthly={(scope='All') => handlePrint('month',scope)}
        onPrintYearly={(scope='All') => handlePrint('year',scope)}
      />
    </div>
  );
}

export function App() {
  // Remove tracking queries while retaining validated brand and mockup navigation.
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search) {
      const cleanUrl = window.location.pathname+cleanPortalQuery(window.location.pathname,window.location.search)+window.location.hash;
      window.history.replaceState({}, document.title, cleanUrl);
    }
  }, []);

  return (
    <ErrorBoundary>
      <AuthProvider>
        <Suspense fallback={<BrandLoading message="Loading Portal…" />}>
        {['/agency/bank','/agency/pay','/agency/manage'].includes(window.location.pathname)?<AgencyPage/>:/^\/brand\/identity(?:\/(?:colors))?\/?$/.test(window.location.pathname)?<BrandIdentityPage/>:<DashboardApp />}
        </Suspense>
      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
