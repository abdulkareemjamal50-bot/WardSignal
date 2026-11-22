import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Button } from '@design-system/react';
import { useAuth } from '../../context/AuthContext';
import { Icon } from '../../components/Icon';

export default function StaffLoginPage() {
  const router = useRouter();
  const { user, isLoading, isStaff, login, logout } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isLoading && user && isStaff && !loading && !error) {
      const redirect =
        typeof router.query.redirect === 'string' && router.query.redirect.startsWith('/staff')
          ? router.query.redirect
          : '/staff/dashboard';
      router.replace(redirect);
    }
  }, [isLoading, user, isStaff]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    setSuccessMsg('');

    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setError('Please enter your staff email and password.');
      return;
    }

    setLoading(true);
    try {
      const { user: loggedInUser } = await login(cleanEmail, password, 'STAFF');
      if (['ADMIN', 'SUPERADMIN'].includes(loggedInUser.role)) {
        logout('STAFF');
        setError('This is the Staff Login page. Please use the Admin Login page for Administrator accounts.');
        setLoading(false);
        return;
      }
      if (!['STAFF', 'SUPERVISOR', 'MODERATOR'].includes(loggedInUser.role)) {
        logout('STAFF');
        setError('This portal is for Fix9ja Staff only. Residents should sign in on the Resident Sign In page.');
        setLoading(false);
        return;
      }

      setSuccessMsg('Welcome back! Opening your Staff Dashboard...');
      const redirect =
        typeof router.query.redirect === 'string' && router.query.redirect.startsWith('/staff')
          ? router.query.redirect
          : '/staff/dashboard';
      router.replace(redirect);
    } catch (err: any) {
      const msg =
        err.response?.data?.error ||
        (!err.response
          ? 'Unable to connect to the Fix9ja server right now. Please wait a moment and try again.'
          : 'Sign-in failed. Please check your Staff credentials and try again.');
      setError(msg);
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-12 overflow-hidden bg-[#24352D] font-sans">
      <Head>
        <title>Staff Sign In — Fix9ja Nigeria</title>
      </Head>

      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-105"
        style={{ backgroundImage: "url('/images/fixed-road.jpg')" }}
      />
      <div className="absolute inset-0 bg-gradient-to-br from-[#147A52]/90 via-[#1E4D38]/85 to-[#24352D]/95 backdrop-blur-[2px]" />

      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden shadow-2xl border border-white/20 bg-white">
        {/* Left Staff Info Panel */}
        <div className="lg:col-span-5 bg-[#147A52] p-8 sm:p-10 flex flex-col justify-between text-white">
          <div className="flex items-center justify-between">
            <Link href="/" className="inline-flex items-center bg-white px-3.5 py-2 rounded-2xl shadow-md">
              <img src="/logo.png" alt="Fix9ja" className="h-10 w-auto object-contain" />
            </Link>
            <span className="px-3 py-1 rounded-full bg-white/15 border border-white/25 text-white text-xs font-bold">
              Staff Portal
            </span>
          </div>

          <div className="my-8 space-y-3">
            <h2 className="text-2xl font-extrabold tracking-tight leading-tight">
              Fix9ja Operations Staff Workspace
            </h2>
            <p className="text-sm text-[#EAF4EE] leading-relaxed">
              Review resident reports, update repair progress, message residents, and mark issues as fixed.
            </p>
          </div>

          <div className="pt-4 border-t border-white/20 text-xs text-[#EAF4EE] flex items-center justify-between">
            <span>Dedicated Staff Session</span>
            <Link href="/admin/login" className="font-bold text-white underline hover:text-[#EAF4EE]">
              Admin Sign In →
            </Link>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 bg-white p-8 sm:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-[#EAF4EE] border border-[#147A52]/20 text-[#147A52] text-xs font-bold mb-3">
              <Icon name="user-check" className="w-3.5 h-3.5" />
              <span>Staff Member Sign In</span>
            </div>
            <h1 className="text-2xl font-extrabold text-[#24352D]">Staff Login</h1>
            <p className="text-sm text-slate-600 mt-1">
              Sign in with your Fix9ja Staff email and password.
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold space-y-2">
              <div className="flex items-center space-x-2">
                <Icon name="alert" className="w-4 h-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
              {error.includes('Admin Login') && (
                <div>
                  <Link href="/admin/login" className="inline-block text-[#147A52] font-bold underline">
                    Go to Admin Login →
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
              <label htmlFor="staff_email" className="block text-xs font-bold text-[#24352D] mb-1">
                Staff Email
              </label>
              <input
                id="staff_email"
                name="staff_email"
                type="email"
                autoComplete="username"
                placeholder="staff@fix9ja.org"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 text-sm text-[#24352D] bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#147A52]"
              />
            </div>

            <div>
              <label htmlFor="staff_password" className="block text-xs font-bold text-[#24352D] mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  id="staff_password"
                  name="staff_password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your staff password"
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
                className="w-full bg-[#147A52] hover:bg-[#0F5E3E] text-white font-bold py-3 rounded-xl shadow-md transition-all"
                loading={loading}
              >
                Sign In to Staff Workspace →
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
              <Link href="/admin/login" className="text-[#147A52] font-bold hover:underline">
                Admin Login
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
