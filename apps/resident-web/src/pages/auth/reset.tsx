import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Layout } from '../../components/Layout';
import { Button, Input, Card } from '@design-system/react';
import { Icon } from '../../components/Icon';
import { api } from '../../api/client';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (router.query.email && typeof router.query.email === 'string') {
      setEmail(router.query.email);
    }
  }, [router.query.email]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!email.trim()) {
      setError('Email address is required.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await api.auth.resetPassword({ email: email.trim(), newPassword: password });
      setSubmitted(true);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to update password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout title="Set New Password — Fix9ja">
      <div className="py-16 sm:py-20 flex justify-center px-4 bg-[#F8FCF9]">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="inline-block bg-white px-4 py-2.5 rounded-2xl shadow-md border border-slate-200 mb-4">
              <img src="/logo.png" alt="Fix9ja Logo" className="h-12 w-auto mx-auto object-contain" />
            </div>
            <h1 className="text-2xl font-black text-[#0F172A] tracking-tight">Set New Password</h1>
            <p className="text-xs text-slate-500 mt-1">
              Choose a new password for your Fix9ja account.
            </p>
          </div>

          <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-xl rounded-2xl">
            {submitted ? (
              <div className="text-center py-4">
                <div className="w-14 h-14 bg-[#EAF8EF] text-[#147A52] rounded-full flex items-center justify-center mx-auto mb-3 font-bold text-2xl border border-emerald-200">
                  ✓
                </div>
                <h3 className="text-sm font-bold text-slate-900 mb-1">Password Updated</h3>
                <p className="text-xs text-slate-600 mb-6 leading-relaxed">
                  Your password has been updated. You can now sign in with your new password.
                </p>
                <Link href="/auth/signin">
                  <Button size="md" className="w-full bg-[#147A52] hover:bg-[#0f6141] text-white font-bold">
                    Proceed to Sign In →
                  </Button>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
                    {error}
                  </div>
                )}

                <Input
                  label="Registered Email Address"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="At least 6 characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 pr-10 text-xs text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#147A52]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      <Icon name={showPassword ? 'x' : 'eye'} className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Confirm New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirm ? 'text' : 'password'}
                      placeholder="Repeat new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      required
                      className="w-full px-3.5 py-2.5 pr-10 text-xs text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#147A52]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm(!showConfirm)}
                      aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      <Icon name={showConfirm ? 'x' : 'eye'} className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  size="md"
                  className="w-full bg-[#147A52] hover:bg-[#0f6141] text-white font-bold shadow-md"
                  loading={loading}
                >
                  Update Password →
                </Button>
              </form>
            )}

            <div className="mt-6 pt-5 border-t border-slate-100 text-center text-xs text-slate-500">
              <Link href="/auth/signin" className="font-bold text-[#147A52] hover:underline">
                ← Back to Sign In
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
