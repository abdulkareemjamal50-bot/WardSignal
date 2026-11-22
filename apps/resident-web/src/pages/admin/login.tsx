import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Button } from '@design-system/react';
import { useAuth } from '../../context/AuthContext';
import { Icon } from '../../components/Icon';

export default function AdminLoginPage() {
  const router = useRouter();
  const { user, isLoading, isAdmin, login, logout } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isLoading && user && isAdmin && !loading && !error) {
      const redirect =
        typeof router.query.redirect === 'string' &&
        (router.query.redirect.startsWith('/admin') || router.query.redirect.startsWith('/agency/admin'))
          ? router.query.redirect
          : '/agency/admin';
      router.replace(redirect);
    }
  }, [isLoading, user, isAdmin]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    setSuccessMsg('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError('Please enter your administrator email and password.');
      return;
    }

    setLoading(true);
    try {
      const { user: loggedInUser } = await login(cleanEmail, password, 'ADMIN');
      if (['STAFF', 'SUPERVISOR', 'MODERATOR'].includes(loggedInUser.role)) {
        logout('ADMIN');
        setError('This is the Admin Login page. Please use the Staff Login page for Staff accounts.');
        setLoading(false);
        return;
      }
      if (!['ADMIN', 'SUPERADMIN'].includes(loggedInUser.role)) {
        logout('ADMIN');
        setError('This portal is for Fix9ja Administrators only. Residents should sign in on the Resident Sign In page.');
        setLoading(false);
        return;
      }

      setSuccessMsg('Welcome back! Opening Admin Dashboard...');
      const redirect =
        typeof router.query.redirect === 'string' &&
        (router.query.redirect.startsWith('/admin') || router.query.redirect.startsWith('/agency/admin'))
          ? router.query.redirect
          : '/agency/admin';
      router.replace(redirect);
    } catch (err: any) {
      const msg =
        err.response?.data?.error ||
        (!err.response
          ? 'Unable to connect to the Fix9ja server right now. Please wait a moment and try again.'
          : 'Sign-in failed. Please check your Admin credentials and try again.');
      setError(msg);
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-12 overflow-hidden bg-[#24352D] font-sans">
      <Head>
        <title>Admin Sign In — Fix9ja Nigeria</title>
      </Head>

      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-105"
        style={{ backgroundImage: "url('/images/fixed-road.jpg')" }}
      />
      <div className="absolute inset-0 bg-gradient-to-br from-[#24352D]/95 via-[#173628]/90 to-[#147A52]/80 backdrop-blur-[2px]" />

      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden shadow-2xl border border-white/20 bg-white">
        {/* Left Admin Info Panel */}
        <div className="lg:col-span-5 bg-[#24352D] p-8 sm:p-10 flex flex-col justify-between text-white">
          <div className="flex items-center justify-between">
            <Link href="/" className="inline-flex items-center bg-white px-3.5 py-2 rounded-2xl shadow-md">
              <img src="/logo.png" alt="Fix9ja" className="h-10 w-auto object-contain" />
            </Link>
            <span className="px-3 py-1 rounded-full bg-[#147A52] text-white text-xs font-bold">
              Admin Portal
            </span>
          </div>

          <div className="my-8 space-y-3">
            <h2 className="text-2xl font-extrabold tracking-tight leading-tight">
              Fix9ja System Administration
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Manage staff accounts, review platform analytics, monitor activity logs, and configure Fix9ja settings.
            </p>
          </div>

          <div className="pt-4 border-t border-white/15 text-xs text-slate-300 flex items-center justify-between">
            <span>Dedicated Admin Session</span>
            <Link href="/staff/login" className="font-bold text-[#EAF4EE] underline hover:text-white">
              Staff Sign In →
            </Link>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 bg-white p-8 sm:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-[#EAF4EE] border border-[#147A52]/20 text-[#147A52] text-xs font-bold mb-3">
              <Icon name="shield" className="w-3.5 h-3.5" />
              <span>Administrator Access Only</span>
            </div>
            <h1 className="text-2xl font-extrabold text-[#24352D]">Admin Login</h1>
            <p className="text-sm text-slate-600 mt-1">
              Sign in with your Fix9ja Administrator email and password.
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold space-y-2">
              <div className="flex items-center space-x-2">
                <Icon name="alert" className="w-4 h-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
              {error.includes('Staff Login') && (
                <div>
                  <Link href="/staff/login" className="inline-block text-[#147A52] font-bold underline">
                    Go to Staff Login →
                  </Link>
                </div>
              )}
            </div>
          )}

          {successMsg && (
            <div className="mb-5 p-3.5 rounded-2xl bg-[#EAF4EE] border border-[#147A52]/30 text-xs text-[#147A52] font-bold flex items-center space-x-2">
              <Icon name="check-circle" className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="admin_email" className="block text-xs font-bold text-[#24352D] mb-1">
                Administrator Email
              </label>
              <input
                id="admin_email"
                name="admin_email"
                type="email"
                autoComplete="username"
                placeholder="admin@fix9ja.org"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm text-[#24352D] bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#147A52]"
              />
            </div>

            <div>
              <label htmlFor="admin_password" className="block text-xs font-bold text-[#24352D] mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  id="admin_password"
                  name="admin_password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your admin password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 pr-10 text-sm text-[#24352D] bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#147A52]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1"
                >
                  <Icon name={showPassword ? 'x' : 'eye'} className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                size="md"
                className="w-full bg-[#24352D] hover:bg-[#147A52] text-white font-bold py-3 rounded-xl shadow-md transition-all"
                loading={loading}
              >
                Sign In to Admin Dashboard →
              </Button>
            </div>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 flex items-center justify-between text-xs">
            <Link href="/" className="text-[#147A52] hover:underline font-bold">
              ← Community Feed
            </Link>
            <div className="flex items-center space-x-3">
              <Link href="/auth/signin" className="text-slate-500 hover:text-slate-700">
                Resident Sign In
              </Link>
              <span className="text-slate-300">|</span>
              <Link href="/staff/login" className="text-[#147A52] font-bold hover:underline">
                Staff Login
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
