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
    if (!email.trim()) return;
    setError('');
    setLoading(true);

    try {
      await api.auth.forgotPassword(email.trim());
      setSubmitted(true);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Could not verify that email address.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout title="Reset Password — Fix9ja">
      <div className="py-16 sm:py-20 flex justify-center px-4 bg-[#F8FCF9]">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="inline-block bg-white px-4 py-2.5 rounded-2xl shadow-md border border-slate-200 mb-4">
              <img src="/logo.png" alt="Fix9ja Logo" className="h-12 w-auto mx-auto object-contain" />
            </div>
            <h1 className="text-2xl font-black text-[#0F172A] tracking-tight">Forgot Password</h1>
            <p className="text-xs text-slate-500 mt-1">
              Enter your registered email address to verify your account and set a new password.
            </p>
          </div>

          <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-xl rounded-2xl">
            {error && (
              <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
                {error}
              </div>
            )}

            {submitted ? (
              <div className="text-center py-4 space-y-4">
                <div className="w-14 h-14 bg-[#EAF8EF] text-[#147A52] rounded-full flex items-center justify-center mx-auto font-bold text-2xl border border-emerald-200">
                  ✓
                </div>
                <h3 className="text-sm font-bold text-slate-900">Account Verified</h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Your Fix9ja account <strong>{email}</strong> is verified. Click below to set a new password right away.
                </p>
                <div className="space-y-2 pt-1">
                  <Link href={`/auth/reset?email=${encodeURIComponent(email.trim())}`} className="block">
                    <Button size="md" className="w-full bg-[#147A52] hover:bg-[#0f6141] text-white font-bold">
                      Set New Password Now →
                    </Button>
                  </Link>
                  <Link href="/auth/signin" className="block">
                    <Button variant="outline" size="sm" className="w-full font-semibold text-xs">
                      ← Return to Sign In
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <Input
                  label="Registered Email Address"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
                <Button
                  type="submit"
                  size="md"
                  className="w-full bg-[#147A52] hover:bg-[#0f6141] text-white font-bold shadow-md"
                  loading={loading}
                >
                  Verify Account &amp; Continue →
                </Button>
              </form>
            )}

            <div className="mt-6 pt-5 border-t border-slate-100 text-center text-xs text-slate-500">
              Remember your password?{' '}
              <Link href="/auth/signin" className="font-bold text-[#147A52] hover:underline">
                Sign In
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
