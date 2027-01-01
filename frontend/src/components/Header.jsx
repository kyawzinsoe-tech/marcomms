import React, { useState, useEffect } from 'react';
import { Calendar, Printer, Search, Sun, Moon, WifiOff } from 'lucide-react';

export function Header({
  activeSection = 'dashboard',
  reportView = 'reports',
  reportMonth,
  onMonthChange,
  onPrintMonthly,
  onPrintYearly,
  onOpenCommandPalette,
  theme = 'light',
  onToggleTheme,
  user,
  isSuperAdmin,
  isAdmin
}) {
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' && 'onLine' in navigator ? navigator.onLine : true));

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);
  const getHeaderInfo = () => {
    const pages={
      dashboard:{eyebrow:'Overview',title:'Dashboard',desc:'Subscriptions, renewals and token usage for the selected month.'},
      alerts:{eyebrow:'Subscriptions',title:'Renewal alerts',desc:'Review upcoming renewals and send reminders.'},
      subscriptions:{eyebrow:'Creative tools',title:'Subscriptions',desc:'Plans, renewal dates and billing accounts.'},
      tokens:{eyebrow:'Creative tools',title:'Token usage',desc:'Track allocations, generation records and monthly usage.'},
      'gift-sets':{eyebrow:'Merchandising',title:'Gift Sets & Orders',desc:'Gift Set details, prices, stock availability and orders.'},
      'design-mockup':{eyebrow:'Asset pillars',title:'Design Mockup',desc:'Preview designs and download presentation mockups.'},
      reports:{eyebrow:'Creative team',title:reportView==='workspace'?'Creative workspace':'Reports',desc:reportView==='workspace'?'Team projects, approval slides and monthly worksheets.':'Project reports, exports and backups.'},
      'important-work':{eyebrow:'Team',title:'Important work',desc:'Priorities, deadlines and assigned work.'},
      'kbz-bank':{eyebrow:'Brand assets',title:'KBZ Bank',desc:'Logos, artwork and documents for KBZ Bank.'},
      'kbz-pay':{eyebrow:'Brand assets',title:'KBZPay',desc:'Logos, artwork and documents for KBZPay.'},
      'kbz-comms':{eyebrow:'Brand assets',title:'Communications',desc:'Press materials and communication assets.'},
      suppliers:{eyebrow:'Procurement',title:'Suppliers',desc:'Supplier contacts, services and production details.'},
      'production-orders':{eyebrow:'Production',title:'Production orders',desc:'Orders, specifications, approvals and delivery progress.'},
      'production-inventory':{eyebrow:'Production',title:'Item store',desc:'Production items, quantities and availability.'},
      'production-guidelines':{eyebrow:'Production',title:'Production guidelines',desc:'Specifications and reference documents.'},
      properties:{eyebrow:'Operations',title:'Properties',desc:'Equipment, quantities, condition and responsible owners.'},
      'brand-settings':{eyebrow:'Administration',title:'Brand content',desc:'Manage colours and publish approved references to the Brand page.'},
      'user-management':{eyebrow:'Administration',title:'Users and access',desc:'Manage accounts, roles, menu access and active sessions.'},
      recruitment:{eyebrow:'Team',title:'Interviews',desc:'Candidates, interview schedules and feedback.'}
    };
    const monthPicker=['dashboard','subscriptions','tokens','reports'].includes(activeSection)&&!(activeSection==='reports'&&reportView==='workspace');
    return {...(pages[activeSection]||pages.dashboard),showMonthPicker:monthPicker,showPrint:monthPicker};
  };

  const headerInfo = getHeaderInfo();

  return (
    <header className="topbar">
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
          <span className="eyebrow">
            {headerInfo.eyebrow}
          </span>
          {user && (
            <span
              className={`user-role-badge ${
                isSuperAdmin
                  ? 'badge-role-superadmin'
                  : isAdmin
                  ? 'badge-role-admin'
                  : 'badge-role-user'
              }`}
            >
              {({super_admin:'Super Admin',admin:'Administrator',head_brand:'Head of Brand',bank_design:'KBZ Bank Marketing',pay_design:'KBZPay Marketing',comms_design:'Communication Team',procurement_officer:'Procurement',viewer:'Viewer'})[user.role]||'Staff'}
            </span>
          )}
          {!isOnline && (
            <span
              className="offline-badge"
              role="status"
              aria-live="polite"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '2px 8px',
                borderRadius: '6px',
                fontSize: '11px',
                fontWeight: '600',
                background: '#fef2f2',
                color: '#b91c1c',
                border: '1px solid #fecaca'
              }}
            >
              <WifiOff size={11} /> Offline Mode
            </span>
          )}
        </div>
        <h1>{headerInfo.title}</h1>
        <p>{headerInfo.desc}</p>
      </div>

      <div className="header-controls">
        {/* Global Omnisearch / Command Palette Trigger */}
        <button
          type="button"
          className="search-trigger-btn"
          onClick={onOpenCommandPalette}
          title="Open command palette and global omnisearch (⌘K)"
          aria-label="Search or jump to (Cmd+K)"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '7px 12px',
            background: 'var(--bg-surface-secondary, #f1f5f9)',
            border: '1px solid var(--border-default, #e2e8f0)',
            borderRadius: '8px',
            color: 'var(--text-muted, #64748b)',
            fontSize: '12.5px',
            cursor: 'pointer',
            transition: 'all 0.15s ease'
          }}
        >
          <Search size={14} color="var(--primary, #6366f1)" />
          <span>Search or jump to...</span>
          <kbd
            style={{
              padding: '1px 5px',
              fontSize: '10.5px',
              fontWeight: 700,
              background: 'var(--bg-surface, #ffffff)',
              border: '1px solid var(--border-default, #cbd5e1)',
              borderRadius: '4px',
              color: 'var(--text-secondary, #475569)',
              marginLeft: '4px'
            }}
          >
            ⌘K
          </kbd>
        </button>

        {/* Client-Side Dark/Light Theme Switcher */}
        {onToggleTheme && (
          <button
            type="button"
            className="btn btn-soft theme-toggle-btn"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Switch to Light Theme' : 'Switch to Dark Theme'}
            aria-label="Toggle dark/light theme"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '7px 10px',
              gap: '6px',
              fontSize: '12px',
              borderRadius: '8px'
            }}
          >
            {theme === 'dark' ? (
              <>
                <Sun size={15} color="#f59e0b" />
                <span style={{ fontSize: '11.5px', fontWeight: 600 }}>Light</span>
              </>
            ) : (
              <>
                <Moon size={15} color="#6366f1" />
                <span style={{ fontSize: '11.5px', fontWeight: 600 }}>Dark</span>
              </>
            )}
          </button>
        )}

        {headerInfo.showMonthPicker && (
          <label className="month-picker-label">
            <span>Report Month</span>
            <input
              type="month"
              value={reportMonth}
              onChange={(e) => onMonthChange(e.target.value)}
            />
          </label>
        )}

        {isAdmin && headerInfo.showPrint && (
          <>
            <button
              type="button"
              className="btn btn-soft"
              onClick={()=>onPrintMonthly('All')}
              title="Print or export monthly PDF report"
            >
              <Printer size={15} /> Monthly PDF
            </button>

            <button
              type="button"
              className="btn btn-soft"
              onClick={()=>onPrintYearly('All')}
              title="Print or export yearly PDF report"
            >
              <Calendar size={15} /> Yearly PDF
            </button>
          </>
        )}
      </div>
    </header>
  );
}
