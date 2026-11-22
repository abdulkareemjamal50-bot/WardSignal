import React, { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Button, Input } from '@design-system/react';
import { useAuth } from '../../context/AuthContext';
import { Icon } from '../../components/Icon';

export default function AgencyLoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [roleDetectedMsg, setRoleDetectedMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const routeByUserRole = (user: any) => {
    if (user.role === 'RESIDENT') {
      setRoleDetectedMsg('Welcome! Opening your Community Feed...');
      router.push('/resident/dashboard');
      return;
    }

    if (user.role === 'ADMIN' || user.role === 'SUPERADMIN') {
      setRoleDetectedMsg('Welcome back! Opening Admin Dashboard...');
      router.push('/agency/admin');
      return;
    }

    setRoleDetectedMsg('Welcome back! Opening Staff Workspace...');
    router.push('/staff/dashboard');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setRoleDetectedMsg('');
    setLoading(true);

    try {
      const { user } = await login(email.trim(), password);
      routeByUserRole(user);
    } catch (err: any) {
      const msg =
        err.response?.data?.error ||
        (err.response ? 'Incorrect email or password. Please try again.' : 'Unable to reach server. Please wait a moment and try again.');
      setError(msg);
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-12 overflow-hidden bg-slate-900 font-sans">
      <Head>
        <title>Agency Sign In — Fix9ja Nigeria</title>
      </Head>

      {/* Full-Bleed Nigerian Civic Background Picture */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-105"
        style={{ backgroundImage: "url('/images/fixed-road.jpg')" }}
      />
      <div className="absolute inset-0 bg-gradient-to-br from-[#064E3B]/85 via-[#047857]/75 to-[#0F172A]/90 backdrop-blur-[2px]" />

      {/* Luminous Emerald Orbs */}
      <div className="absolute -top-24 -left-24 w-96 h-96 rounded-full bg-emerald-400/30 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-teal-300/25 blur-3xl pointer-events-none" />

      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden shadow-[0_25px_70px_-15px_rgba(0,0,0,0.55)] border border-white/25 bg-white/10 backdrop-blur-xl">
        {/* Left Visual Banner */}
        <div className="lg:col-span-6 relative p-8 sm:p-10 flex flex-col justify-between text-white overflow-hidden">
          <img
            src="/images/fixed-road.jpg"
            alt="Fix9ja Civic Infrastructure"
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#022C22]/95 via-[#065F46]/80 to-[#047857]/60" />

          <div className="relative z-10 flex items-center justify-between">
            <Link href="/" className="inline-flex items-center space-x-2 bg-white px-4 py-2.5 rounded-2xl shadow-md">
              <img src="/logo.png" alt="Fix9ja" className="h-11 sm:h-12 w-auto object-contain" />
            </Link>
            <span className="px-3 py-1 rounded-full bg-emerald-300/20 border border-emerald-200/40 text-emerald-100 text-xs font-bold">
              Agency Operations Portal
            </span>
          </div>

          <div className="relative z-10 my-8 space-y-3">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
              Rapid Community Response Across Nigeria.
            </h2>
            <p className="text-sm text-emerald-100/90 leading-relaxed">
              Sign in with your official agency credentials. Fix9ja verifies your clearance and routes you to your authorized operations console.
            </p>
          </div>

          <div className="relative z-10 grid grid-cols-3 gap-2.5 text-center pt-4 border-t border-white/15">
            <div className="p-2.5 rounded-xl bg-white/10 backdrop-blur-sm">
              <div className="text-sm font-black text-emerald-300">Live GIS</div>
              <div className="text-[10px] text-emerald-100">Pinpoint Map</div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/10 backdrop-blur-sm">
              <div className="text-sm font-black text-emerald-300">Real-Time</div>
              <div className="text-[10px] text-emerald-100">Field Status</div>
            </div>
            <div className="p-2.5 rounded-xl bg-white/10 backdrop-blur-sm">
              <div className="text-sm font-black text-emerald-300">Verified</div>
              <div className="text-[10px] text-emerald-100">Role Security</div>
            </div>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="lg:col-span-6 bg-white/95 backdrop-blur-2xl p-8 sm:p-10 flex flex-col justify-center">
          <div className="mb-6">
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[#008751] text-xs font-bold mb-3">
              <Icon name="lock" className="w-3.5 h-3.5 text-[#008751]" />
              <span>Officer Clearance Verified</span>
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900">Agency Sign In</h1>
            <p className="text-sm text-slate-600 mt-1">
              Field Staff, Inspectors, and Administrators sign in below.
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-center space-x-2">
              <Icon name="alert" className="w-4 h-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {roleDetectedMsg && (
            <div className="mb-5 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-[#008751] font-bold flex items-center space-x-2">
              <Icon name="check-circle" className="w-4 h-4 shrink-0 text-[#008751]" />
              <span>{roleDetectedMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Staff / Official Email"
              type="email"
              placeholder="staff@fix9ja.org"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <Input
              label="Password"
              type="password"
              placeholder="Enter your credentials"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <div className="pt-2">
              <Button
                type="submit"
                size="md"
                className="w-full bg-gradient-to-r from-[#008751] via-[#059669] to-[#10B981] hover:from-[#006B3F] hover:to-[#059669] text-white font-bold py-3 rounded-xl shadow-lg shadow-emerald-600/25 transition-all"
                loading={loading}
              >
                Access Agency Console →
              </Button>
            </div>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200/80 text-center flex items-center justify-between text-xs">
            <Link href="/" className="text-[#008751] hover:underline font-bold">
              ← Community Feed
            </Link>
            <Link href="/auth/signin" className="text-slate-500 hover:text-slate-700">
              Resident Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
