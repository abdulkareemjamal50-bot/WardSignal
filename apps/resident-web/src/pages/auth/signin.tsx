import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Layout } from '../../components/Layout';
import { Button, Input, Card } from '@design-system/react';
import { useAuth } from '../../context/AuthContext';

export default function SignInPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email || !password) {
      setError('Email and password are required');
      return;
    }

    setLoading(true);
    try {
      await login(email, password);
      const redirect = (router.query.redirect as string) || '/dashboard';
      router.push(redirect);
    } catch (err: any) {
      const msg = err.response?.data?.error || 'Invalid credentials. Please verify your email and password.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout title="Sign In — WardSignal Resident Portal">
      <div className="py-16 sm:py-20 flex justify-center px-4 bg-[#F8FCF9]">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="inline-block bg-white p-2 rounded-2xl shadow-md border border-slate-200 mb-4">
              <img src="/logo.png" alt="WardSignal Logo" className="h-10 w-auto mx-auto" />
            </div>
            <h1 className="text-2xl font-black text-[#0F172A] tracking-tight">Sign in to WardSignal</h1>
            <p className="text-xs text-slate-500 mt-1">
              Access your civic defect reports, track repair progression, and receive ward notifications.
            </p>
          </div>

          <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-xl rounded-2xl">
            {error && (
              <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium flex items-center space-x-2">
                <span>⚠️</span>
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Registered Email Address"
                type="email"
                placeholder="resident@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />

              <div>
                <Input
                  label="Password"
                  type="password"
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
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
                  className="w-full bg-[#008751] hover:bg-[#00663C] text-white font-bold shadow-md"
                  loading={loading}
                >
                  Sign In to Citizen Portal →
                </Button>
              </div>
            </form>

            {/* Quick Demo Helper */}
            <div className="mt-6 pt-5 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setEmail('resident@wardsignal.org');
                  setPassword('password123');
                }}
                className="w-full py-2.5 px-3 text-xs font-bold text-[#008751] bg-[#EAF8EF] hover:bg-emerald-100/70 border border-emerald-200 rounded-xl transition-all text-center flex items-center justify-center space-x-2"
              >
                <span>⚡</span>
                <span>Autofill Demo Citizen (resident@wardsignal.org)</span>
              </button>
            </div>

            <div className="mt-6 text-center text-xs text-slate-500">
              New to WardSignal?{' '}
              <Link href="/auth/signup" className="text-[#008751] font-bold hover:underline">
                Create a Free Citizen Account
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
