import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Layout } from '../../components/Layout';
import { Button, Input } from '@design-system/react';
import { useAuth } from '../../context/AuthContext';
import { Icon } from '../../components/Icon';

export default function SignInPage() {
  const router = useRouter();
  const { user, isLoading, login, loginWithGoogle } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [roleDetectedMsg, setRoleDetectedMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleRoleBasedRedirect = (loggedInUser: any) => {
    const redirectParam = typeof router.query.redirect === 'string' ? router.query.redirect : '';
    const isSafeInternal = redirectParam.startsWith('/') && !redirectParam.startsWith('//');
    if (['ADMIN', 'SUPERADMIN'].includes(loggedInUser.role)) {
      setRoleDetectedMsg('Welcome back! Opening Admin Dashboard...');
      const adminRedirect =
        isSafeInternal &&
        (redirectParam.startsWith('/admin') ||
          redirectParam.startsWith('/agency') ||
          redirectParam.startsWith('/staff'))
          ? redirectParam
          : '/agency/admin';
      router.replace(adminRedirect);
      return;
    }
    if (['STAFF', 'SUPERVISOR', 'MODERATOR'].includes(loggedInUser.role)) {
      setRoleDetectedMsg('Welcome back! Opening Staff Dashboard...');
      const isAdminOnlyTarget =
        redirectParam.startsWith('/admin') ||
        redirectParam.startsWith('/agency/admin') ||
        redirectParam.startsWith('/staff/admin');
      const staffRedirect =
        isSafeInternal &&
        !isAdminOnlyTarget &&
        (redirectParam.startsWith('/staff') || redirectParam.startsWith('/agency'))
          ? redirectParam
          : '/staff/dashboard';
      router.replace(staffRedirect);
      return;
    }
    setRoleDetectedMsg('Welcome back! Opening Community Dashboard...');
    router.replace(
      isSafeInternal &&
        !redirectParam.startsWith('/staff') &&
        !redirectParam.startsWith('/admin') &&
        !redirectParam.startsWith('/agency')
        ? redirectParam
        : '/resident/dashboard'
    );
  };

  useEffect(() => {
    if (router.isReady && !isLoading && user && !loading && !error) {
      handleRoleBasedRedirect(user);
    }
  }, [router.isReady, isLoading, user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    setRoleDetectedMsg('');

    if (!email || !password) {
      setError('Please enter your email and password.');
      return;
    }

    setLoading(true);
    try {
      const { user: loggedInUser } = await login(email.trim(), password);
      setError('');
      handleRoleBasedRedirect(loggedInUser);
    } catch (err: any) {
      const msg =
        err.response?.data?.error ||
        (!err.response
          ? 'Unable to connect to the Fix9ja server right now. Please wait a moment and try again.'
          : 'Sign-in failed. Please check your details and try again.');
      setError(msg);
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (loading || googleLoading) return;
    setError('');
    setRoleDetectedMsg('');
    setGoogleLoading(true);
    try {
      const res = await loginWithGoogle();
      if (!res) {
        setGoogleLoading(false);
        return;
      }
      setError('');
      handleRoleBasedRedirect(res.user);
    } catch (err: any) {
      const msg =
        err?.response?.data?.error ||
        err?.message ||
        'Google Sign-In failed. Please try again.';
      setError(msg);
      setGoogleLoading(false);
    }
  };

  return (
    <Layout title="Sign In — Fix9ja Nigeria">
      <div className="relative min-h-[calc(100vh-4rem)] flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 overflow-hidden">
        {/* Full-Bleed Nigerian Community & Infrastructure Background Photo */}
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-105 transition-transform duration-1000"
          style={{ backgroundImage: "url('/images/fixed-road.jpg')" }}
        />
        {/* Luminous Emerald & Deep Civic Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#022C22]/90 via-[#064E3B]/80 to-[#0F172A]/88 backdrop-blur-[2px]" />

        {/* Ambient Glowing Orbs */}
        <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-[#10B981]/25 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-[#34D399]/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden shadow-[0_25px_70px_-15px_rgba(0,0,0,0.6)] border border-white/20 bg-white/10 backdrop-blur-xl">
          {/* Left Visual Showcase Column */}
          <div className="lg:col-span-6 relative p-8 sm:p-10 flex flex-col justify-between text-white overflow-hidden min-h-[300px]">
            <img
              src="/images/fixed-road.jpg"
              alt="Nigerian Community Road Infrastructure"
              className="absolute inset-0 w-full h-full object-cover opacity-35"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#022C22] via-[#065F46]/80 to-transparent" />

            <div className="relative z-10 flex items-center justify-between">
              <img src="/logo-dark.png" alt="Fix9ja" className="h-12 w-auto object-contain drop-shadow-md" />
              <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/40 text-emerald-100 text-xs font-bold backdrop-blur-md">
                <span className="w-2 h-2 rounded-full bg-emerald-300 animate-ping" />
                <span>Fix9ja Civic Network</span>
              </span>
            </div>

            <div className="relative z-10 my-8 space-y-4">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight text-white drop-shadow-sm">
                Together We Build Cleaner, Safer Nigerian Communities.
              </h2>
              <p className="text-sm text-emerald-100/90 leading-relaxed">
                Share live video reports, attach photo and voice evidence, and track real-time repair progress right from your street.
              </p>

              <div className="grid grid-cols-3 gap-3 pt-2">
                <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15">
                  <div className="text-lg font-black text-emerald-300">Live</div>
                  <div className="text-[11px] text-emerald-100/90 font-medium">Video & Audio</div>
                </div>
                <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15">
                  <div className="text-lg font-black text-emerald-300">36 States</div>
                  <div className="text-[11px] text-emerald-100/90 font-medium">&amp; FCT Coverage</div>
                </div>
                <div className="p-3 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15">
                  <div className="text-lg font-black text-emerald-300">GPS Pin</div>
                  <div className="text-[11px] text-emerald-100/90 font-medium">Direct LGA Dispatch</div>
                </div>
              </div>
            </div>

            <div className="relative z-10 flex items-center justify-between text-xs text-emerald-200/90 pt-4 border-t border-white/15">
              <span>Verified Community Reporting Platform</span>
              <span className="font-semibold text-white">All 36 States &bull; FCT Abuja &bull; Nationwide</span>
            </div>
          </div>

          {/* Right Sign-In Form Card */}
          <div className="lg:col-span-6 bg-white/95 backdrop-blur-2xl p-8 sm:p-10 flex flex-col justify-center">
            <div className="mb-6">
              <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[#008751] text-xs font-bold mb-3">
                <Icon name="shield" className="w-3.5 h-3.5 text-[#008751]" />
                <span>Unified Smart Sign-In</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Welcome Back
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Sign in with your email and password to access your account.
              </p>
            </div>

            {error && (
              <div className="mb-5 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-center space-x-2.5 shadow-xs">
                <Icon name="alert" className="w-4 h-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            {/* Pop-Up Error Feedback Modal */}
            {error && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fade-in">
                <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-red-100 text-center space-y-4">
                  <div className="w-14 h-14 rounded-full bg-red-50 border-2 border-red-200 flex items-center justify-center mx-auto text-red-600">
                    <Icon name="alert" className="w-7 h-7" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-lg font-extrabold text-slate-900">
                      {error.toLowerCase().includes('password')
                        ? 'Incorrect Password'
                        : error.toLowerCase().includes('no fix9ja account')
                        ? 'Account Not Found'
                        : 'Sign-In Error'}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{error}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setError('')}
                    className="w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
                  >
                    Try Again
                  </button>
                </div>
              </div>
            )}

            {roleDetectedMsg && (
              <div className="mb-5 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-[#008751] font-bold flex items-center space-x-2.5 shadow-xs">
                <Icon name="check-circle" className="w-4 h-4 shrink-0 text-[#008751]" />
                <span>{roleDetectedMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Email Address"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 pr-10 text-xs sm:text-sm text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#147A52]"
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
                <div className="flex justify-end mt-1.5">
                  <Link href="/auth/forgot" className="text-xs text-[#008751] hover:underline font-semibold">
                    Forgot password?
                  </Link>
                </div>
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  size="md"
                  className="w-full bg-gradient-to-r from-[#008751] via-[#059669] to-[#10B981] hover:from-[#006B3F] hover:to-[#059669] text-white font-bold py-3 rounded-xl shadow-lg shadow-emerald-600/25 transition-all"
                  loading={loading}
                >
                  Sign In to Fix9ja →
                </Button>
              </div>
            </form>

            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Or continue with
              </span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={loading || googleLoading}
              className="w-full flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-sm font-bold shadow-xs transition-all disabled:opacity-60 cursor-pointer"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64z"/>
                <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.3v3.09A12 12 0 0 0 12 24z"/>
                <path fill="#FBBC05" d="M5.29 14.29A7.2 7.2 0 0 1 4.91 12c0-.79.14-1.56.38-2.29V6.62H1.3A12 12 0 0 0 0 12c0 1.94.46 3.77 1.3 5.38l3.99-3.09z"/>
                <path fill="#EA4335" d="M12 4.77c1.76 0 3.34.61 4.59 1.79l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.3 6.62l3.99 3.09c.94-2.84 3.59-4.94 6.71-4.94z"/>
              </svg>
              <span>{googleLoading ? 'Connecting to Google...' : 'Continue with Google'}</span>
            </button>

            <div className="mt-7 pt-5 border-t border-slate-200/80 text-center text-sm text-slate-600">
              Don&apos;t have an account yet?{' '}
              <Link href="/auth/signup" className="text-[#008751] font-bold hover:underline">
                Create Resident Account
              </Link>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
