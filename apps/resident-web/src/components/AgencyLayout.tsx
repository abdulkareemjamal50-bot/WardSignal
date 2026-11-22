import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Icon, IconName } from './Icon';
import { api } from '../api/client';

interface AgencyLayoutProps {
  children: React.ReactNode;
  title?: string;
  adminOnly?: boolean;
}

export const AgencyLayout: React.FC<AgencyLayoutProps> = ({
  children,
  title = 'Fix9ja Staff & Admin Workspace',
  adminOnly = false
}) => {
  const router = useRouter();
  const { user, logout, isLoading } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [liveAlerts, setLiveAlerts] = useState<any[]>([]);
  const notifiedIdsRef = useRef<Set<string>>(new Set());

  const isAdmin = user ? ['ADMIN', 'SUPERADMIN'].includes(user.role) : false;
  const isStaffOrAdmin = user
    ? ['STAFF', 'SUPERVISOR', 'MODERATOR', 'ADMIN', 'SUPERADMIN'].includes(user.role)
    : false;

  // Route security guard: Verify authenticated backend role
  useEffect(() => {
    if (!isLoading) {
      if (!user) {
        router.push(`/auth/signin?redirect=${encodeURIComponent(router.asPath)}`);
        return;
      }
      if (!isStaffOrAdmin) {
        // Residents are strictly not authorized on staff/admin pages
        router.push('/resident/dashboard?error=unauthorized_agency_route');
        return;
      }
      if (adminOnly && !isAdmin) {
        router.push('/staff/dashboard?error=admin_required');
        return;
      }
    }
  }, [user, isLoading, router.asPath, isStaffOrAdmin, isAdmin, adminOnly]);

  // Poll for Resident "Go Live" broadcasts & send notification to Staff & Admin
  useEffect(() => {
    if (!user || !isStaffOrAdmin) return;

    if (
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'default'
    ) {
      try { const perm = Notification.requestPermission(); if (perm && typeof perm.catch === 'function') perm.catch(() => {}); } catch {}
    }

    const checkLiveBroadcasts = async () => {
      try {
        const res = await api.reports.getLiveAlerts();
        const alerts = res.alerts || [];
        setLiveAlerts(alerts);

        alerts.forEach((alertItem: any) => {
          if (!notifiedIdsRef.current.has(alertItem.id)) {
            notifiedIdsRef.current.add(alertItem.id);
            if (
              typeof window !== 'undefined' &&
              'Notification' in window &&
              Notification.permission === 'granted'
            ) {
              try {
                new Notification('LIVE Report on Fix9ja!', {
                  body: `${alertItem.reporterName || 'A resident'} is reporting live from ${
                    alertItem.publicArea || 'Community'
                  }: ${alertItem.title}`,
                  icon: '/logo.png'
                });
              } catch {}
            }
          }
        });
      } catch {
        // ignore transient network errors
      }
    };

    checkLiveBroadcasts();
    const interval = setInterval(checkLiveBroadcasts, 6000);
    return () => clearInterval(interval);
  }, [user, isStaffOrAdmin]);

  const adminNavItems: { label: string; path: string; icon: IconName }[] = [
    { label: 'Admin Dashboard', path: '/agency/admin', icon: 'shield' },
    { label: 'All Reports', path: '/agency/reports', icon: 'inbox' },
    { label: 'Moderation & Duplicates', path: '/agency/moderation', icon: 'layers' },
    { label: 'Analytics', path: '/agency/analytics', icon: 'chart' },
    { label: 'Staff & Users', path: '/agency/team', icon: 'users' },
    { label: 'Audit Log', path: '/agency/audit', icon: 'document' },
    { label: 'Platform Settings', path: '/agency/settings', icon: 'cog' }
  ];

  const staffNavItems: { label: string; path: string; icon: IconName }[] = [
    { label: 'Staff Dashboard', path: '/staff/dashboard', icon: 'map' },
    { label: 'All Reports', path: '/staff/reports', icon: 'inbox' },
    { label: 'Moderation & Duplicates', path: '/staff/moderation', icon: 'layers' },
    { label: 'Analytics', path: '/staff/analytics', icon: 'chart' },
    { label: 'Staff & Users', path: '/staff/team', icon: 'users' },
    { label: 'Platform Settings', path: '/staff/settings', icon: 'cog' }
  ];

  const navItems = isAdmin ? adminNavItems : staffNavItems;

  const isActive = (path: string) => {
    if (path === '/agency/dashboard') {
      return (
        router.pathname === '/agency/dashboard' ||
        router.pathname === '/staff/dashboard' ||
        router.pathname === '/staff'
      );
    }
    if (path === '/agency/reports') {
      return (
        router.pathname === '/agency/reports' ||
        router.pathname === '/agency/queue' ||
        router.pathname.startsWith('/agency/reports/') ||
        router.pathname === '/staff/reports' ||
        router.pathname === '/staff/queue' ||
        router.pathname.startsWith('/staff/reports/')
      );
    }
    if (path === '/agency/admin') {
      return (
        router.pathname === '/agency/admin' ||
        router.pathname === '/admin' ||
        router.pathname === '/staff/admin'
      );
    }
    if (path === '/agency/team') {
      return (
        router.pathname === '/agency/team' ||
        router.pathname === '/agency/users' ||
        router.pathname === '/staff/team' ||
        router.pathname === '/staff/users'
      );
    }
    return router.pathname === path || router.pathname.startsWith(`${path}/`);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white text-xs font-semibold">
        <div className="flex items-center space-x-2">
          <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
          <span>Verifying authorization...</span>
        </div>
      </div>
    );
  }

  if (!user || !isStaffOrAdmin || (adminOnly && !isAdmin)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 text-white text-xs font-semibold">
        <div className="flex items-center space-x-2">
          <div className="w-4 h-4 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
          <span>Redirecting to authorized workspace...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6F8] flex flex-col md:flex-row text-slate-800 antialiased font-sans">
      <Head>
        <link rel="icon" type="image/png" href="/favicon.png?v=7" />
        <link rel="shortcut icon" href="/favicon.ico?v=7" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=7" />
        <title>{title}</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      {/* Dark Forest-Emerald Sidebar for Enterprise Staff & Admin */}
      <aside className="hidden md:flex flex-col w-64 bg-gradient-to-b from-[#062E22] via-[#0A3D2E] to-[#041F17] text-white border-r border-[#0D4D3A] shadow-xl shrink-0">
        {/* Brand Header */}
        <div className="h-20 flex items-center px-5 border-b border-[#0D4D3A] bg-[#062E22]/90 backdrop-blur-md">
          <Link
            href={isAdmin ? '/agency/admin' : '/agency/dashboard'}
            className="flex items-center space-x-3 w-full"
          >
            <div className="bg-white px-3 py-1.5 rounded-xl shadow-md flex items-center justify-center shrink-0">
              <img src="/logo.png" alt="Fix9ja" className="h-9 w-auto object-contain" />
            </div>
            <span
              className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full ml-auto shrink-0 border shadow-xs tracking-wider ${
                'bg-white text-[#008751] border-white/60'
              }`}
            >
              {isAdmin ? 'ADMIN' : 'STAFF'}
            </span>
          </Link>
        </div>

        {/* User Profile Card */}
        {user && (
          <div className="p-3 mx-3.5 my-3.5 bg-white/10 rounded-2xl border border-white/15 text-xs">
            <div className="flex items-center space-x-3">
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.name || user.email}
                  className="w-9 h-9 rounded-xl object-cover ring-2 ring-emerald-400/30 shrink-0"
                />
              ) : (
                <div
                  className={`w-9 h-9 rounded-xl text-white flex items-center justify-center font-extrabold text-xs shrink-0 shadow-md ${
                    'bg-[#008751] border border-emerald-300/40'
                  }`}
                >
                  {(user.name || user.email || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="font-bold text-white truncate text-xs">
                  {user.name || (isAdmin ? 'Chief Admin' : 'Field Staff')}
                </div>
                <div className="text-[10px] text-emerald-300/80 font-medium truncate">
                  {user.email}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Live Incident Broadcasts Pill */}
        {liveAlerts.length > 0 && (
          <div className="px-3.5 pb-2">
            <div className="p-2.5 rounded-xl bg-red-600/20 border border-red-500/40 text-[11px] text-red-200 flex items-center justify-between">
              <span className="flex items-center space-x-1.5 font-bold">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                <span>{liveAlerts.length} Active Live Incident(s)</span>
              </span>
              <Link
                href="/staff/reports"
                className="text-[10px] uppercase font-black text-red-300 hover:text-white underline"
              >
                View
              </Link>
            </div>
          </div>
        )}

        {/* Navigation Items */}
        <nav className="flex-1 px-3.5 py-1.5 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => {
            const active = isActive(item.path);
            return (
              <Link
                key={item.path}
                href={item.path}
                className={`flex items-center justify-between px-3.5 py-2.5 text-xs font-semibold rounded-xl transition-all ${
                  active
                    ? 'bg-[#008751] text-white font-bold shadow-md shadow-emerald-950/40'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <Icon
                    name={item.icon}
                    className={`w-[17px] h-[17px] shrink-0 ${
                      active ? 'text-white' : 'text-emerald-400'
                    }`}
                  />
                  <span>{item.label}</span>
                </div>
                {active && <span className="w-1.5 h-1.5 rounded-full bg-white shadow-xs" />}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Quick Switch & Sign Out */}
        <div className="p-3.5 border-t border-[#0D4D3A] bg-[#041F17]/60 text-xs space-y-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            className="w-full flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-semibold text-emerald-100 bg-white/10 hover:bg-white/15 border border-white/15 transition-colors cursor-pointer"
          >
            <div className="flex items-center space-x-2">
              <Icon name={isDark ? 'sun' : 'moon'} className="w-4 h-4 text-amber-300" />
              <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/15">
              {isDark ? 'ON' : 'OFF'}
            </span>
          </button>
          <Link
            href="/"
            className="flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-semibold text-emerald-200 bg-white/10 hover:bg-white/15 border border-white/15 transition-colors"
          >
            <div className="flex items-center space-x-2">
              <Icon name="home" className="w-4 h-4 text-emerald-400" />
              <span>Public Community Feed</span>
            </div>
            <span className="text-[11px] font-bold text-emerald-300">↗</span>
          </Link>
          <button
            onClick={() => {
              logout();
              router.push('/auth/signin');
            }}
            className="w-full flex items-center space-x-2 text-left text-slate-300 hover:text-red-400 py-2 px-3.5 rounded-xl hover:bg-white/10 transition-colors text-xs font-semibold"
          >
            <Icon name="logout" className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <div className="md:hidden bg-[#062E22] text-white px-4 py-3 flex justify-between items-center border-b border-[#0D4D3A] shadow-xs">
        <Link
          href={isAdmin ? '/agency/admin' : '/agency/dashboard'}
          className="flex items-center space-x-2.5"
        >
          <div className="bg-white px-2.5 py-1 rounded-xl shadow-xs flex items-center justify-center">
            <img src="/logo.png" alt="Fix9ja" className="h-7 w-auto object-contain" />
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white text-[#008751] border border-white/60">
            {isAdmin ? 'ADMIN' : 'STAFF'}
          </span>
        </Link>
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="p-2 rounded-xl bg-white/10 text-amber-300 border border-white/15"
          >
            <Icon name={isDark ? 'sun' : 'moon'} className="w-4 h-4" />
          </button>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 rounded-xl bg-white/10 text-white border border-white/15"
          >
            <Icon name={sidebarOpen ? 'x' : 'layers'} className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mobile Sidebar Dropdown */}
      {sidebarOpen && (
        <div className="md:hidden bg-[#062E22] text-white p-4 space-y-1.5 text-xs border-b border-emerald-900 shadow-lg">
          {navItems.map((item) => (
            <Link
              key={item.path}
              href={item.path}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center space-x-2.5 py-2.5 px-3.5 rounded-xl ${
                isActive(item.path)
                  ? 'bg-[#008751] text-white font-bold'
                  : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <Icon name={item.icon} className="w-4 h-4" />
              <span>{item.label}</span>
            </Link>
          ))}
          <div className="pt-2 border-t border-[#0D4D3A] flex items-center justify-between">
            <Link
              href="/"
              onClick={() => setSidebarOpen(false)}
              className="text-xs text-emerald-300 font-semibold"
            >
              ← Public Community Feed
            </Link>
            <button
              onClick={() => {
                logout();
                router.push('/auth/signin');
              }}
              className="text-xs text-red-300 font-semibold"
            >
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 overflow-x-hidden min-h-screen">{children}</main>
    </div>
  );
};
