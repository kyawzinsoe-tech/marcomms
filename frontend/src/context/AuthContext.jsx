import React, { useState, useEffect, useCallback } from 'react';
import { loginUser, logoutUser, touchActiveSession } from '../services/authService';
import { ROLES, normalizeRole, hasPermission } from '../config/rbac';
import { AuthContext } from './authContextValue';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError,setAuthError]=useState('');
  const retrySession=useCallback(async()=>{
    setLoading(true);setAuthError('');
    try {
      for(let attempt=0;attempt<3;attempt++){
        try{await touchActiveSession();return;}
        catch(error){if(attempt===2)throw error;await new Promise(resolve=>setTimeout(resolve,1200));}
      }
    }catch(error){setAuthError(error.status===403?error.message:'Your session could not be checked. The server may be starting. Please retry.');}
    finally{setLoading(false);}
  },[]);
  useEffect(() => {retrySession();}, [retrySession]);

  // Keep an authenticated session alive only while the person is actively using the portal.
  useEffect(() => {
    if (!user) return undefined;

    let lastActivityAt = Date.now();
    const noteActivity = () => {
      lastActivityAt = Date.now();
    };
    const activityEvents = ['pointerdown', 'keydown', 'scroll', 'touchstart'];
    activityEvents.forEach((eventName) => window.addEventListener(eventName, noteActivity, { passive: true }));

    const heartbeat = window.setInterval(() => {
      const activeWithinFiveMinutes = Date.now() - lastActivityAt < 5 * 60 * 1000;
      if (activeWithinFiveMinutes && document.visibilityState === 'visible') {
        touchActiveSession().catch(() => {});
      }
    }, 2 * 60 * 1000);

    return () => {
      window.clearInterval(heartbeat);
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, noteActivity));
    };
  }, [user]);

  useEffect(() => { const refresh=e=>setUser(e.detail); window.addEventListener('marcomms:profile-refreshed',refresh); return ()=>window.removeEventListener('marcomms:profile-refreshed',refresh); },[]);

  // Listen for decoupled session expiration events (e.g. 401 Unauthorized from API calls)
  useEffect(() => {
    const handleSessionExpired = () => {
      localStorage.removeItem('creativeHubAuthUser');
      setUser(null);
    };

    window.addEventListener('marcomms:session-expired', handleSessionExpired);
    return () => window.removeEventListener('marcomms:session-expired', handleSessionExpired);
  }, []);

  const login = useCallback(async (email, password) => {
    const sessionUser = await loginUser(email, password);
    if (!sessionUser.mfaRequired) setUser(sessionUser);
    return sessionUser;
  }, []);

  const logout = useCallback(() => {
    logoutUser().catch(()=>{});
    setUser(null);
  }, []);

  const currentRole = user ? normalizeRole(user.role) : null;
  const isSuperAdmin = currentRole === ROLES.SUPER_ADMIN;
  const isAdmin = currentRole === ROLES.SUPER_ADMIN || currentRole === ROLES.ADMIN;
  const isViewer = currentRole === ROLES.VIEWER;

  // Granular Single-Source-of-Truth RBAC permission evaluator
  const can = useCallback(
    (permission, target = null, context = {}) => {
      if (!user) return false;
      return hasPermission(user, permission, target, context);
    },
    [user]
  );

  const value = {
    user,
    role: currentRole,
    isSuperAdmin,
    isAdmin,
    isViewer,
    can,
    hasPermission: can,
    isAuthenticated: !!user,
    loading,
    authError,
    retrySession,
    login,
    logout
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
