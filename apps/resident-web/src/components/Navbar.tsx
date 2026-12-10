import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { LIVE_VIDEO_AND_REPLAY_ENABLED } from '../api/client';
import { Icon, IconName } from './Icon';

export const Navbar: React.FC = () => {
  const { user, logout, isStaffOrAdmin, isAdmin } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (path: string) => router.pathname === path;

  const navItems: { label: string; href: string; icon: IconName }[] = [
    { label: 'Feed', href: '/', icon: 'home' },
    { label: 'Community Map', href: '/explore', icon: 'map' },
    { label: 'How It Works', href: '/how-it-works', icon: 'compass' },
    ...(user ? [{ label: 'My Posts', href: '/my-reports', icon: 'inbox' as IconName }] : [])
  ];

  return (
    <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
        <div className="flex items-center justify-between h-20 gap-6">
          {/* 1. Left: Brand Logo with generous breathing room */}
          <div className="flex items-center shrink-0">
            <Link href="/" className="flex items-center py-1 group">
              <img
                src={isDark ? '/logo-dark.png' : '/logo.png'}
                alt="Fix9ja"
                className="h-12 sm:h-14 w-auto object-contain transition-transform group-hover:scale-105"
              />
            </Link>
          </div>

          {/* 2. Center: Spacious Social Navigation Tabs with Vector SVG Icons */}
          <nav className="hidden md:flex items-center space-x-6 lg:space-x-9">
            {navItems.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative flex items-center space-x-2.5 px-3 py-2.5 text-sm transition-colors ${
                    active
                      ? 'text-[#008751] font-semibold'
                      : 'text-slate-600 hover:text-slate-900 font-medium'
                  }`}
                >
                  <Icon
                    name={item.icon}
                    className={`w-5 h-5 ${active ? 'text-[#008751]' : 'text-slate-500'}`}
                    strokeWidth={active ? 2.2 : 1.8}
                  />
                  <span>{item.label}</span>
                  {active && (
                    <span className="absolute bottom-0 inset-x-2 h-0.5 bg-[#008751] rounded-full" />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* 3. Right: Spacious Action Controls */}
          <div className="hidden md:flex items-center space-x-3 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="inline-flex items-center space-x-1.5 px-3 py-2 rounded-full border border-slate-200 text-xs font-semibold text-slate-700 hover:text-[#008751] hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Icon
                name={isDark ? 'sun' : 'moon'}
                className={`w-4 h-4 ${isDark ? 'text-amber-400' : 'text-slate-600'}`}
              />
              <span>{isDark ? 'Light' : 'Dark'}</span>
            </button>

            <Link
              href="/report/new"
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-full bg-[#008751] hover:bg-[#006B3F] text-white text-xs font-semibold shadow-xs transition-colors"
            >
              <Icon name="plusSquare" className="w-4 h-4 text-white" strokeWidth={2.1} />
              <span>New Report</span>
            </Link>

            {user ? (
              <div className="flex items-center space-x-3.5 pl-4 border-l border-slate-200">
                {isStaffOrAdmin && (
                  <Link
                    href={isAdmin ? '/agency/admin' : '/staff/dashboard'}
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full bg-slate-900 text-emerald-300 hover:bg-slate-800 text-xs font-bold transition-all shadow-xs"
                  >
                    <Icon name="shield" className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{isAdmin ? 'Admin Console' : 'Staff Dashboard'}</span>
                  </Link>
                )}
                <Link
                  href="/profile"
                  className="flex items-center space-x-2.5 py-1 px-2 rounded-full hover:bg-slate-50 transition-colors"
                >
                  {(user as any).avatar ? (
                    <img
                      src={(user as any).avatar}
                      alt={user.name || user.email}
                      className="w-9 h-9 rounded-full object-cover ring-2 ring-[#008751]/20"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#008751] to-emerald-500 text-white flex items-center justify-center font-semibold text-xs shadow-xs">
                      {(user.name || user.email).charAt(0).toUpperCase()}
                    </div>
                  )}
                  <span className="text-sm font-semibold text-slate-800 max-w-[120px] truncate">
                    {user.name || user.email.split('@')[0]}
                  </span>
                </Link>
                <button
                  onClick={logout}
                  title="Sign Out"
                  className="p-2 rounded-full text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                >
                  <Icon name="logout" className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-3 pl-2">
                <Link
                  href="/auth/signin"
                  className="px-4 py-2.5 rounded-full text-sm font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                >
                  Sign In
                </Link>
              </div>
            )}
          </div>

          {/* Mobile Actions & Menu Trigger */}
          <div className="md:hidden flex items-center space-x-2">
            <button
              type="button"
              onClick={toggleTheme}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="p-2 rounded-full border border-slate-200 text-slate-600 hover:text-[#008751]"
            >
              <Icon name={isDark ? 'sun' : 'moon'} className="w-4 h-4" />
            </button>
            <Link
              href="/report/new"
              className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-full bg-[#008751] text-white text-xs font-semibold"
            >
              <Icon name="plus" className="w-3.5 h-3.5" strokeWidth={2.5} />
              <span>Report</span>
            </Link>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2.5 rounded-full text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Icon name={mobileMenuOpen ? 'x' : 'grid'} className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-5 pt-3 pb-6 space-y-2 shadow-lg">
          {navItems.map((item) => {
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`flex items-center space-x-3 px-4 py-3 rounded-xl text-sm ${
                  active
                    ? 'bg-emerald-50 text-[#008751] font-semibold'
                    : 'text-slate-700 hover:bg-slate-50 font-medium'
                }`}
              >
                <Icon name={item.icon} className="w-5 h-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          <div className={`pt-3 border-t border-slate-100 grid gap-3 ${LIVE_VIDEO_AND_REPLAY_ENABLED && user ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {LIVE_VIDEO_AND_REPLAY_ENABLED && user && (
              <Link
                href="/report/new?live=1"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-center space-x-2 py-2.5 rounded-xl bg-red-50 text-red-600 border border-red-200 text-xs font-semibold"
              >
                <Icon name="radio" className="w-4 h-4" />
                <span>Go Live</span>
              </Link>
            )}
            <Link
              href="/report/new"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-center space-x-2 py-2.5 rounded-xl bg-[#008751] text-white text-xs font-semibold"
            >
              <Icon name="plusSquare" className="w-4 h-4" />
              <span>New Report</span>
            </Link>
          </div>

          <div className="pt-2 space-y-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700"
            >
              <div className="flex items-center space-x-2">
                <Icon
                  name={isDark ? 'sun' : 'moon'}
                  className={`w-4 h-4 ${isDark ? 'text-amber-400' : 'text-slate-600'}`}
                />
                <span>{isDark ? 'Light Mode' : 'Dark Mode'}</span>
              </div>
              <span className="text-[11px] font-bold text-[#008751]">
                {isDark ? 'Switch to Light' : 'Switch to Dark'}
              </span>
            </button>
            {user ? (
              <button
                onClick={() => {
                  logout();
                  setMobileMenuOpen(false);
                }}
                className="w-full flex items-center justify-center space-x-2 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                <Icon name="logout" className="w-4 h-4" />
                <span>Sign Out ({user.name || user.email})</span>
              </button>
            ) : (
              <Link
                href="/auth/signin"
                onClick={() => setMobileMenuOpen(false)}
                className="block w-full text-center py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-800"
              >
                Sign In
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
