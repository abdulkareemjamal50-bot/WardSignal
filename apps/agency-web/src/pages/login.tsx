import React, { useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { Button, Input, Card } from '@design-system/react';
import { useAuth } from '../context/AuthContext';

export default function AgencyLoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
      const redirect = (router.query.redirect as string) || '/';
      router.push(redirect);
    } catch (err: any) {
      const msg = err.response?.data?.error || err.message || 'Staff authentication failed';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemoStaff = async (roleType: 'STAFF' | 'ADMIN' = 'STAFF') => {
    setError('');
    setLoading(true);
    const demoEmail = roleType === 'STAFF' ? 'staff@wardsignal.org' : 'admin@wardsignal.org';
    const demoPass = 'password123';

    try {
      await login(demoEmail, demoPass);
      router.push('/');
    } catch (err: any) {
      setError('Could not sign in: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0F172A] flex flex-col justify-center lg:px-0">
      <Head>
        <title>Agency Desk Login — WardSignal Government Portal</title>
      </Head>

      <div className="min-h-screen flex flex-col lg:flex-row">
        {/* Left Side: Civic Background & Government Context */}
        <div className="relative hidden lg:flex lg:w-1/2 bg-slate-900 text-white flex-col justify-between p-12 overflow-hidden">
          {/* Background image overlay with Nigerian civic infrastructure */}
          <div
            className="absolute inset-0 z-0 bg-cover bg-center opacity-30 mix-blend-luminosity scale-105 transform hover:scale-100 transition-transform duration-1000"
            style={{
              backgroundImage: `url('https://images.unsplash.com/photo-1578575437130-527eed3abbec?auto=format&fit=crop&w=1600&q=80')`
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-[#0F172A]/80 to-[#008751]/40 z-0"></div>

          {/* Top Brand Tag */}
          <div className="relative z-10 flex items-center space-x-3">
            <img src="/logo-white.png" alt="WardSignal Logo" className="h-12 w-auto object-contain" />
            <div className="border-l border-slate-700/80 pl-3">
              <span className="text-[11px] font-bold text-emerald-400 font-mono tracking-wider block">
                MUNICIPAL OPERATIONS COMMAND 🇳🇬
              </span>
              <span className="text-[10px] text-slate-400">Restricted Government Agency Desk</span>
            </div>
          </div>

          {/* Middle Government Mission Statement */}
          <div className="relative z-10 space-y-4 max-w-lg">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-[#008751]/40 border border-emerald-400/40 text-emerald-300 text-xs font-semibold">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span>Secure Government Intranet Portal</span>
            </div>
            <h2 className="text-3xl font-extrabold tracking-tight text-white leading-tight">
              Rapid Municipal Response for Nigerian Communities.
            </h2>
            <p className="text-slate-300 text-sm leading-relaxed">
              Empowering LGA inspectors, public works engineers, and agency supervisors to triage, dispatch, and resolve critical road defects, drainage blockages, power failures, and sanitation reports in record SLA time.
            </p>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-700/60">
              <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700/60 backdrop-blur-sm">
                <div className="text-xl font-bold text-emerald-400 font-mono">99.8%</div>
                <div className="text-[11px] text-slate-400">Dispatch Uptime</div>
              </div>
              <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700/60 backdrop-blur-sm">
                <div className="text-xl font-bold text-emerald-400 font-mono">&lt; 24h</div>
                <div className="text-[11px] text-slate-400">Triage SLA Target</div>
              </div>
              <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700/60 backdrop-blur-sm">
                <div className="text-xl font-bold text-emerald-400 font-mono">Ward 04</div>
                <div className="text-[11px] text-slate-400">Jurisdiction Active</div>
              </div>
            </div>
          </div>

          {/* Bottom Trust Badge */}
          <div className="relative z-10 flex items-center justify-between text-xs text-slate-400 pt-6 border-t border-slate-800">
            <span>Federal Republic of Nigeria — Municipal Digital Services</span>
            <span className="font-mono text-emerald-400/80">TLS 1.3 256-bit Encrypted</span>
          </div>
        </div>

        {/* Right Side: Auth Form */}
        <div className="flex-1 flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16 xl:px-24 bg-[#F8FCF9]">
          <div className="mx-auto w-full max-w-md">
            {/* Mobile Header */}
            <div className="lg:hidden text-center mb-6">
              <div className="inline-block bg-white p-2.5 rounded-xl shadow-md border border-slate-200 mb-2">
                <img src="/logo.png" alt="WardSignal Logo" className="h-10 w-auto mx-auto" />
              </div>
              <h1 className="text-xl font-extrabold text-slate-900">WardSignal Operations</h1>
              <p className="text-xs text-slate-500">Government Agency Dispatch Desk</p>
            </div>

            {/* Form Card */}
            <Card className="p-8 bg-white border border-slate-200/80 shadow-xl rounded-2xl">
              <div className="mb-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Staff Sign In</h2>
                  <span className="text-[11px] font-bold text-[#008751] bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                    Restricted Access
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Authenticate using your official government or agency credentials.
                </p>
              </div>

              {error && (
                <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium flex items-center space-x-2">
                  <span>⚠️</span>
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <Input
                  label="Official Email Address"
                  type="email"
                  placeholder="officer@agency.wardsignal.gov.ng"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />

                <Input
                  label="Security Password"
                  type="password"
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />

                <Button
                  type="submit"
                  size="md"
                  className="w-full bg-[#008751] hover:bg-[#00663C] text-white shadow-md font-bold py-2.5"
                  loading={loading}
                >
                  Sign In to Operations Console →
                </Button>
              </form>

              {/* Evaluation demo buttons */}
              <div className="mt-8 pt-6 border-t border-slate-100">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                    Demo Evaluation Logins:
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">1-Click Access</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleQuickDemoStaff('STAFF')}
                    disabled={loading}
                    className="p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100/70 text-[#008751] text-xs font-bold transition-all flex flex-col items-center justify-center space-y-0.5"
                  >
                    <span>👷 Field Officer</span>
                    <span className="text-[10px] text-slate-500 font-normal">staff@wardsignal.org</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleQuickDemoStaff('ADMIN')}
                    disabled={loading}
                    className="p-2.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold transition-all flex flex-col items-center justify-center space-y-0.5"
                  >
                    <span>🛡️ Administrator</span>
                    <span className="text-[10px] text-slate-500 font-normal">admin@wardsignal.org</span>
                  </button>
                </div>
              </div>

              <div className="mt-6 text-center">
                <a
                  href="http://localhost:3000"
                  className="text-xs text-[#008751] hover:underline font-semibold"
                >
                  ← Return to Resident Public Portal
                </a>
              </div>
            </Card>

            <div className="mt-6 text-center text-xs text-slate-400">
              WardSignal Civic Management Platform &bull; Federal Republic of Nigeria
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
