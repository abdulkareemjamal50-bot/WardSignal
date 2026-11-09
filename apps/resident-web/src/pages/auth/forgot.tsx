import React, { useState } from 'react';
import Link from 'next/link';
import { Layout } from '../../components/Layout';
import { Button, Input, Card } from '@design-system/react';
import { api } from '../../api/client';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setError('');
    setLoading(true);

    try {
      await api.auth.forgotPassword(email.trim());
      setSubmitted(true);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to dispatch recovery link');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout title="Citizen Password Recovery — Fix9ja">
      <div className="py-16 sm:py-20 flex justify-center px-4 bg-[#F8FCF9]">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="inline-block bg-white px-4 py-2.5 rounded-2xl shadow-md border border-slate-200 mb-4">
              <img src="/logo.png" alt="Fix9ja Logo" className="h-12 w-auto mx-auto object-contain" />
            </div>
            <h1 className="text-2xl font-black text-[#0F172A] tracking-tight">Citizen Password Recovery</h1>
            <p className="text-xs text-slate-500 mt-1">
              Enter your registered email address to receive secure reset instructions.
            </p>
          </div>

          <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-xl rounded-2xl">
            {error && (
              <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                ⚠️ {error}
              </div>
            )}

            {submitted ? (
              <div className="text-center py-4">
                <div className="w-14 h-14 bg-[#EAF8EF] text-[#008751] rounded-full flex items-center justify-center mx-auto mb-3 font-bold text-2xl border border-emerald-200">
                  ✓
                </div>
                <h3 className="text-sm font-bold text-slate-900 mb-1">Check Your Inbox</h3>
                <p className="text-xs text-slate-600 mb-6 leading-relaxed">
                  If an account exists for <strong>{email}</strong>, a recovery link has been dispatched.
                </p>
                <Link href="/auth/signin">
                  <Button variant="outline" size="sm" className="font-semibold text-xs">
                    ← Return to Sign In
                  </Button>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <Input
                  label="Registered Email Address"
                  type="email"
                  placeholder="citizen@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                <Button
                  type="submit"
                  size="md"
                  className="w-full bg-[#008751] hover:bg-[#00663C] text-white font-bold shadow-md"
                  loading={loading}
                >
                  Send Recovery Link →
                </Button>
              </form>
            )}

            <div className="mt-6 pt-5 border-t border-slate-100 text-center text-xs text-slate-500">
              Remember your password?{' '}
              <Link href="/auth/signin" className="font-bold text-[#008751] hover:underline">
                Sign In
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
