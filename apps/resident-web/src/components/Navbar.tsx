import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAuth } from '../context/AuthContext';
import { Button } from '@design-system/react';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isActive = (path: string) => router.pathname === path;

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16 items-center">
          {/* Brand with Official Logo */}
          <div className="flex items-center space-x-3">
            <Link href="/" className="flex items-center space-x-2 group py-1">
              <img
                src="/logo.png"
                alt="WardSignal Official Logo"
                className="h-11 sm:h-12 w-auto object-contain transition-transform group-hover:scale-105"
              />
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex space-x-1 lg:space-x-2">
            <Link
              href="/"
              className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                isActive('/') ? 'text-[#008751] bg-[#EAF8EF] font-bold' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              Home
            </Link>
            <Link
              href="/explore"
              className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                isActive('/explore') ? 'text-[#008751] bg-[#EAF8EF] font-bold' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              Explore Reports
            </Link>
            <Link
              href="/how-it-works"
              className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                isActive('/how-it-works') ? 'text-[#008751] bg-[#EAF8EF] font-bold' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              How It Works
            </Link>
            <Link
              href="/categories"
              className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                isActive('/categories') ? 'text-[#008751] bg-[#EAF8EF] font-bold' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
            >
              Categories
            </Link>
            {user && (
              <>
                <Link
                  href="/my-reports"
                  className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                    isActive('/my-reports') ? 'text-[#008751] bg-[#EAF8EF] font-bold' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  }`}
                >
                  My Reports
                </Link>
                <Link
                  href="/notifications"
                  className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
                    isActive('/notifications') ? 'text-[#008751] bg-[#EAF8EF] font-bold' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  }`}
                >
                  🔔 Alerts
                </Link>
              </>
            )}
          </nav>

          {/* User actions */}
          <div className="hidden md:flex items-center space-x-3">
            <Link href="/report/new">
              <Button size="sm" className="shadow-sm">
                <span className="mr-1.5">+</span> Report an Issue
              </Button>
            </Link>

            {user ? (
              <div className="flex items-center space-x-3 border-l pl-3 border-gray-200">
                <Link href="/profile" className="flex items-center space-x-2 group">
                  {(user as any).avatar ? (
                    <img
                      src={(user as any).avatar}
                      alt={user.name || user.email}
                      className="w-8 h-8 rounded-full object-cover border-2 border-[#008751]/30 group-hover:ring-2 ring-[#008751] shadow-xs"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[#008751] text-white flex items-center justify-center font-bold text-xs shadow-xs">
                      {(user.name || user.email).charAt(0).toUpperCase()}
                    </div>
                  )}
                  <span className="text-sm font-bold text-gray-800 group-hover:text-[#008751] truncate max-w-[140px]">
                    {user.name || user.email.split('@')[0]}
                  </span>
                </Link>
                <button
                  onClick={logout}
                  className="text-xs font-medium text-gray-500 hover:text-red-600 px-2 py-1 rounded hover:bg-gray-50 transition-colors"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-2">
                <Link href="/auth/signin">
                  <Button variant="ghost" size="sm">
                    Sign In
                  </Button>
                </Link>
                <Link href="/auth/signup">
                  <Button variant="outline" size="sm">
                    Register
                  </Button>
                </Link>
              </div>
            )}
          </div>

          {/* Mobile hamburger */}
          <div className="md:hidden flex items-center">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-md text-gray-600 hover:text-gray-900 hover:bg-gray-100"
            >
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                {mobileMenuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-gray-200 bg-white px-4 pt-2 pb-4 space-y-1">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 text-base font-medium text-gray-700 hover:bg-gray-50 rounded-md"
          >
            Home
          </Link>
          <Link
            href="/explore"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 text-base font-medium text-gray-700 hover:bg-gray-50 rounded-md"
          >
            Explore Reports
          </Link>
          <Link
            href="/how-it-works"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 text-base font-medium text-gray-700 hover:bg-gray-50 rounded-md"
          >
            How It Works
          </Link>
          <Link
            href="/categories"
            onClick={() => setMobileMenuOpen(false)}
            className="block px-3 py-2 text-base font-medium text-gray-700 hover:bg-gray-50 rounded-md"
          >
            Categories
          </Link>
          {user && (
            <>
              <Link
                href="/dashboard"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 text-base font-medium text-gray-700 hover:bg-gray-50 rounded-md"
              >
                Dashboard
              </Link>
              <Link
                href="/my-reports"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 text-base font-medium text-gray-700 hover:bg-gray-50 rounded-md"
              >
                My Reports
              </Link>
              <Link
                href="/notifications"
                onClick={() => setMobileMenuOpen(false)}
                className="block px-3 py-2 text-base font-medium text-gray-700 hover:bg-gray-50 rounded-md"
              >
                🔔 Alerts & Notifications
              </Link>
            </>
          )}
          <div className="pt-3 border-t border-gray-100 flex flex-col space-y-2">
            <Link href="/report/new" onClick={() => setMobileMenuOpen(false)}>
              <Button size="md" className="w-full">
                + Report an Issue
              </Button>
            </Link>
            {user ? (
              <Button variant="outline" size="md" onClick={() => { logout(); setMobileMenuOpen(false); }}>
                Sign Out ({user.email})
              </Button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link href="/auth/signin" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="outline" size="md" className="w-full">
                    Sign In
                  </Button>
                </Link>
                <Link href="/auth/signup" onClick={() => setMobileMenuOpen(false)}>
                  <Button variant="secondary" size="md" className="w-full">
                    Register
                  </Button>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
