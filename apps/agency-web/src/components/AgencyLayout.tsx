import React, { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import { Badge } from '@design-system/react';

interface AgencyLayoutProps {
  children: React.ReactNode;
  title?: string;
}

export const AgencyLayout: React.FC<AgencyLayoutProps> = ({
  children,
  title = 'Agency Command Center — WardSignal'
}) => {
  const router = useRouter();
  const { user, logout, isLoading } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const navItems = [
    { label: 'Operations Dashboard', path: '/', icon: '📊' },
    { label: 'Report Queue', path: '/queue', icon: '📥' },
    { label: 'Moderation & Triage', path: '/moderation', icon: '🛡️' },
    { label: 'Analytics & SLA', path: '/analytics', icon: '📈' },
    { label: 'Team & Access', path: '/team', icon: '👥' },
    { label: 'Agency Settings', path: '/settings', icon: '⚙️' },
    { label: 'Audit Trail', path: '/audit', icon: '📜' },
    { label: 'System Admin', path: '/admin', icon: '🔐' }
  ];

  if (!isLoading && !user && router.pathname !== '/login') {
    if (typeof window !== 'undefined') {
      router.push(`/login?redirect=${encodeURIComponent(router.asPath)}`);
    }
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-xs text-slate-500 font-medium">
        Verifying staff credentials...
      </div>
    );
  }

  if (!isLoading && user && user.role === 'RESIDENT' && router.pathname !== '/login') {
    if (typeof window !== 'undefined') {
      logout();
      router.push('/login?error=resident_unauthorized');
    }
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-xs text-red-500 font-medium">
        Citizen accounts cannot access Municipal Agency Desk. Redirecting to login...
      </div>
    );
  }

  const isActive = (path: string) => {
    if (path === '/') return router.pathname === '/';
    return router.pathname.startsWith(path);
  };

  return (
    <div className="min-h-screen bg-[#F8FCF9] flex flex-col md:flex-row text-slate-800 antialiased font-sans">
      <Head>
        <title>{title}</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      {/* Sidebar for Desktop */}
      <aside className="hidden md:flex flex-col w-64 bg-[#0F172A] text-slate-200 border-r border-slate-800 shrink-0">
        {/* Brand Header */}
        <div className="h-20 flex items-center px-4 border-b border-slate-800/80 bg-slate-900/60">
          <Link href="/" className="flex items-center space-x-2 group w-full">
            <img
              src="/logo-white.png"
              alt="WardSignal Official Logo"
              className="h-9 w-auto object-contain transition-transform group-hover:scale-105"
            />
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#008751]/40 text-[#00C853] border border-[#008751]/50 ml-auto shrink-0">
              STAFF
            </span>
          </Link>
        </div>

        {/* Staff Identity Tag */}
        {user && (
          <div className="p-3.5 mx-3 my-3 bg-slate-800/70 rounded-xl border border-slate-700/50 text-xs shadow-inner">
            <div className="flex items-center space-x-2.5">
              <div className="w-8 h-8 rounded-full bg-[#008751] text-white flex items-center justify-center font-bold text-xs ring-2 ring-emerald-500/30">
                {(user.name || user.email).charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-white truncate text-xs">{user.name || 'Staff Officer'}</div>
                <div className="text-[10px] text-slate-400 truncate">{user.email}</div>
              </div>
            </div>
            <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-700/60 text-[10px]">
              <span className="text-slate-400 font-mono">Role:</span>
              <Badge status={user.role} />
            </div>
          </div>
        )}

        {/* Navigation Items */}
        <div className="px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Command Menu
        </div>
        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = isActive(item.path);
            return (
              <Link
                key={item.path}
                href={item.path}
                className={`flex items-center justify-between px-3 py-2.5 text-xs font-semibold rounded-lg transition-all ${
                  active
                    ? 'bg-[#008751] text-white shadow-md shadow-[#008751]/20 font-bold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <span className="text-sm">{item.icon}</span>
                  <span>{item.label}</span>
                </div>
                {active && (
                  <span className="w-1.5 h-1.5 rounded-full bg-white"></span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Agency Bottom Session & Quick Links */}
        <div className="p-3 border-t border-slate-800 text-xs bg-slate-900/50 space-y-2">
          <a
            href="http://localhost:3000"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between px-2.5 py-1.5 rounded text-[11px] text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <span>🌐 View Resident Portal</span>
            <span className="text-[10px] text-emerald-400 font-mono">:3000 ↗</span>
          </a>
          <button
            onClick={() => { logout(); router.push('/login'); }}
            className="w-full flex items-center space-x-2 text-left text-slate-400 hover:text-red-400 py-1.5 px-2.5 rounded hover:bg-red-950/30 transition-colors text-xs font-medium"
          >
            <span>🚪</span>
            <span>Sign Out of Portal</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Header */}
      <div className="md:hidden bg-[#0F172A] text-white px-4 py-3 flex justify-between items-center border-b border-slate-800">
        <Link href="/" className="flex items-center space-x-2">
          <img src="/logo-white.png" alt="WardSignal" className="h-7 w-auto object-contain" />
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#008751]/40 text-[#00C853] border border-[#008751]/50">
            STAFF
          </span>
        </Link>
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-1.5 rounded bg-slate-800 text-slate-200 hover:text-white"
        >
          {sidebarOpen ? '✕' : '☰'}
        </button>
      </div>

      {/* Mobile Sidebar Dropdown */}
      {sidebarOpen && (
        <div className="md:hidden bg-[#0F172A] text-white p-4 space-y-2 text-xs border-b border-slate-800 shadow-xl">
          {navItems.map((item) => (
            <Link
              key={item.path}
              href={item.path}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center space-x-2 py-2 px-3 rounded-lg ${
                isActive(item.path) ? 'bg-[#008751] text-white font-bold' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          ))}
          <div className="pt-2 border-t border-slate-800">
            <button
              onClick={() => { logout(); router.push('/login'); }}
              className="block w-full text-left py-2 px-3 text-red-400 hover:bg-slate-800 rounded"
            >
              🚪 Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        {/* Top Navbar */}
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between shrink-0 shadow-sm">
          <div className="flex items-center space-x-3">
            <span className="w-2.5 h-2.5 rounded-full bg-[#008751] animate-pulse"></span>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Federal / State Municipal Works Command
            </div>
            <span className="hidden sm:inline-block text-[11px] px-2 py-0.5 rounded bg-emerald-50 text-[#008751] font-semibold border border-emerald-200">
              Ward 04 Dispatch Live
            </span>
          </div>
          <div className="flex items-center space-x-4 text-xs">
            <div className="hidden lg:flex items-center space-x-2 text-slate-500 text-[11px]">
              <span className="w-2 h-2 rounded-full bg-[#008751]"></span>
              <span>API Gateway: Operational</span>
            </div>
            <span className="text-slate-300">|</span>
            <div className="flex items-center space-x-2">
              <span className="text-slate-600 font-medium">Jurisdiction:</span>
              <span className="font-bold text-slate-900 bg-slate-100 px-2 py-1 rounded text-[11px]">
                Lagos Metropolitan LGA
              </span>
            </div>
          </div>
        </header>

        {/* Page Children */}
        <main className="p-6 md:p-8 flex-1 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
