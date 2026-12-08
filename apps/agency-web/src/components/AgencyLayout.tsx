import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import { Badge } from '@design-system/react';
import { Icon, IconName } from './Icon';
import { api } from '../api/client';

interface AgencyLayoutProps {
  children: React.ReactNode;
  title?: string;
}

export const AgencyLayout: React.FC<AgencyLayoutProps> = ({
  children,
  title = 'Fix9ja Staff & Admin Portal'
}) => {
  const router = useRouter();
  const { user, logout, isLoading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [liveAlerts, setLiveAlerts] = useState<any[]>([]);
  const notifiedIdsRef = useRef<Set<string>>(new Set());

  const isAdmin = user?.role === 'ADMIN';

  // Poll for Resident "Go Live" broadcasts & send phone/browser notification to Staff & Admin
  useEffect(() => {
    if (!user) return;

    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }

    const checkLiveBroadcasts = async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        const res = await api.reports.getLiveAlerts();
        const alerts = res.alerts || [];
        setLiveAlerts(alerts);

        alerts.forEach((alertItem: any) => {
          if (!notifiedIdsRef.current.has(alertItem.id)) {
            notifiedIdsRef.current.add(alertItem.id);
            if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
              try {
                new Notification('LIVE Report on Fix9ja!', {
                  body: `${alertItem.reporterName || 'A resident'} is reporting live from ${alertItem.publicArea || 'Community'}: ${alertItem.title}`,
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
    const interval = setInterval(checkLiveBroadcasts, 20000);
    return () => clearInterval(interval);
  }, [user]);

  const adminNavItems: { label: string; path: string; icon: IconName }[] = [
    { label: 'Admin Dashboard', path: '/admin', icon: 'shield' },
    { label: 'Area Map & Pins', path: '/', icon: 'map' },
    { label: 'All Reports', path: '/queue', icon: 'inbox' },
    { label: 'Same-Area Reports', path: '/moderation', icon: 'layers' },
    { label: 'Impressions & Charts', path: '/analytics', icon: 'chart' },
    { label: 'Staff & Users', path: '/team', icon: 'users' },
    { label: 'Activity Log', path: '/audit', icon: 'document' },
    { label: 'Settings', path: '/settings', icon: 'cog' }
  ];

  const staffNavItems: { label: string; path: string; icon: IconName }[] = [
    { label: 'Map & My Reports', path: '/', icon: 'map' },
    { label: 'Reports List', path: '/queue', icon: 'inbox' },
    { label: 'Same-Area Reports', path: '/moderation', icon: 'layers' },
    { label: 'Work Progress Charts', path: '/analytics', icon: 'chart' },
    { label: 'Staff Directory', path: '/team', icon: 'users' },
    { label: 'My Profile & Alerts', path: '/settings', icon: 'cog' }
  ];

  const navItems = isAdmin ? adminNavItems : staffNavItems;

  if (!isLoading && !user && router.pathname !== '/login') {
    if (typeof window !== 'undefined') {
      router.push(`/login?redirect=${encodeURIComponent(router.asPath)}`);
    }
    return (
      <div className="min-h-screen flex items-center justify-center bg-emerald-50/40 text-xs text-emerald-700 font-semibold">
        Checking sign-in...
      </div>
    );
  }

  if (!isLoading && user && user.role === 'RESIDENT' && router.pathname !== '/login') {
    if (typeof window !== 'undefined') {
      window.location.href = 'http://localhost:3000/';
    }
    return (
      <div className="min-h-screen flex items-center justify-center bg-emerald-50/40 text-xs text-emerald-700 font-semibold">
        Opening Community Feed...
      </div>
    );
  }

  const isActive = (path: string) => {
    if (path === '/') return router.pathname === '/';
    return router.pathname.startsWith(path);
  };

  return (
    <div className="min-h-screen bg-[#F4F6F8] flex flex-col md:flex-row text-slate-800 antialiased font-sans">
      <Head>
        <title>{title}</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      {/* Dark Forest-Emerald Sidebar for Enterprise Staff & Admin */}
      <aside className="hidden md:flex flex-col w-64 bg-gradient-to-b from-[#062E22] via-[#0A3D2E] to-[#041F17] text-white border-r border-[#0D4D3A] shadow-xl shrink-0">
        {/* Brand Header */}
        <div className="h-20 flex items-center px-5 border-b border-[#0D4D3A] bg-[#062E22]/90 backdrop-blur-md">
          <Link href={isAdmin ? '/admin' : '/'} className="flex items-center space-x-3 w-full">
            <div className="bg-white px-3 py-1.5 rounded-xl shadow-md flex items-center justify-center shrink-0">
              <img
                src="/logo.png"
                alt="Fix9ja"
                className="h-9 w-auto object-contain"
              />
            </div>
            <span
              className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full ml-auto shrink-0 border shadow-xs tracking-wider ${
                isAdmin
                  ? 'bg-amber-400/20 text-amber-300 border-amber-400/30'
                  : 'bg-emerald-400/20 text-emerald-300 border-emerald-400/30'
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
                    isAdmin ? 'bg-amber-500' : 'bg-[#008751]'
                  }`}
                >
                  {(user.name || user.email).charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="font-bold text-white truncate text-xs">
                  {user.name || (isAdmin ? 'Admin' : 'Field Staff')}
                </div>
                <div className="text-[10px] text-emerald-300/80 font-medium truncate">{user.email}</div>
              </div>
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
                    className={`w-[17px] h-[17px] shrink-0 ${active ? 'text-white' : 'text-emerald-400'}`}
                  />
                  <span>{item.label}</span>
                </div>
                {active && <span className="w-1.5 h-1.5 rounded-full bg-white shadow-xs" />}
              </Link>
            );
          })}
        </nav>

        {/* Bottom Links */}
        <div className="p-3.5 border-t border-[#0D4D3A] bg-[#041F17]/60 text-xs space-y-1.5">
          <a
            href="http://localhost:3000"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between px-3.5 py-2 rounded-xl text-xs font-semibold text-emerald-200 bg-white/10 hover:bg-white/15 border border-white/15 transition-colors"
          >
            <span>Public Community Feed</span>
            <span className="text-[11px] font-bold text-emerald-300">↗</span>
          </a>
          <button
            onClick={() => {
              logout();
              router.push('/login');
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
        <Link href={isAdmin ? '/admin' : '/'} className="flex items-center space-x-2.5">
          <div className="bg-white px-2.5 py-1 rounded-xl shadow-xs flex items-center justify-center">
            <img src="/logo.png" alt="Fix9ja" className="h-7 w-auto object-contain" />
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 border border-emerald-400/30">
            {isAdmin ? 'ADMIN' : 'STAFF'}
          </span>
        </Link>
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-2 rounded-xl bg-white/10 text-white border border-white/15"
        >
          <Icon name={sidebarOpen ? 'x' : 'layers'} className="w-4 h-4" />
        </button>
      </div>

      {/* Mobile Sidebar Dropdown */}
      {sidebarOpen && (
        <div className="md:hidden bg-white text-slate-800 p-4 space-y-1.5 text-xs border-b border-emerald-200 shadow-lg">
          {navItems.map((item) => (
            <Link
              key={item.path}
              href={item.path}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center space-x-2.5 py-2.5 px-3.5 rounded-xl ${
                isActive(item.path)
                  ? 'bg-gradient-to-r from-[#059669] to-[#10B981] text-white font-bold shadow-sm'
                  : 'text-slate-700 hover:bg-emerald-50'
              }`}
            >
              <Icon name={item.icon} className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          ))}
          <div className="pt-2 border-t border-emerald-100">
            <button
              onClick={() => {
                logout();
                router.push('/login');
              }}
              className="block w-full text-left py-2 px-3.5 text-red-600 font-semibold hover:bg-red-50 rounded-xl"
            >
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        {/* LIVE BROADCAST PHONE / CONSOLE ALERT BANNER FOR STAFF & ADMIN */}
        {liveAlerts.length > 0 && (
          <div className="bg-gradient-to-r from-red-600 via-rose-600 to-red-500 text-white px-5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-md">
            <div className="flex items-center space-x-2.5 text-xs">
              <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-white text-red-600 font-extrabold text-[10px] shadow-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-ping"></span>
                <span>LIVE NOW</span>
              </span>
              <span className="font-semibold">
                {liveAlerts[0].reporterName || 'A Resident'} is streaming live from{' '}
                <strong>{liveAlerts[0].publicArea || 'Community'}</strong>: &ldquo;{liveAlerts[0].title}&rdquo;
              </span>
            </div>
            <Link
              href={`/report/${liveAlerts[0].id}`}
              className="px-3.5 py-1 rounded-xl bg-white text-red-600 hover:bg-red-50 text-xs font-bold shrink-0 text-center shadow-xs transition-colors"
            >
              Watch Live Stream →
            </Link>
          </div>
        )}

        {/* Luminous Top Navbar */}
        <header className="h-15 bg-white/85 backdrop-blur-md border-b border-emerald-200/70 px-6 py-3 flex items-center justify-between shrink-0 shadow-[0_2px_12px_-4px_rgba(16,185,129,0.08)]">
          <div className="flex items-center space-x-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-gradient-to-r from-[#059669] to-[#34D399] shadow-sm shadow-emerald-400"></span>
            <span className="text-sm font-extrabold text-slate-900 tracking-tight">
              {isAdmin ? 'Executive Admin Command Center' : 'Field Staff Operations Workspace'}
            </span>
          </div>

          <div className="flex items-center space-x-3 text-xs">
            {isAdmin && (
              <Link
                href="/admin"
                className="hidden sm:inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#059669] to-[#10B981] text-white font-bold shadow-sm shadow-emerald-500/20 hover:opacity-95 transition-all"
              >
                <Icon name="shield" className="w-3.5 h-3.5" />
                <span>Admin Console</span>
              </Link>
            )}
            <Link
              href="/queue"
              className="px-3 py-1.5 rounded-xl bg-emerald-50/80 border border-emerald-200/80 text-emerald-900 hover:bg-emerald-100 font-semibold transition-colors flex items-center space-x-1.5"
            >
              <Icon name="bell" className="w-4 h-4 text-[#059669]" />
              <span className="hidden sm:inline">
                Reports ({liveAlerts.length > 0 ? `${liveAlerts.length} Live` : 'All'})
              </span>
            </Link>
            <Badge status={user?.role || 'STAFF'} />
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 p-5 md:p-7">{children}</main>
      </div>
    </div>
  );
};
