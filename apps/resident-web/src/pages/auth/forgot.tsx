import React, { useState } from 'react';
import Link from 'next/link';
import { Layout } from '../../components/Layout';
import { Button, Card } from '@design-system/react';
import { api } from '../../api/client';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [sentMessage, setSentMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim();
    if (!cleaned || !cleaned.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const res = await api.auth.forgotPassword(cleaned);
      setSentMessage(
        res?.message ||
          'If an account exists for that email address, a 6-digit verification code has been sent. The code expires in 15 minutes.'
      );
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          'Unable to send a verification code right now. Please try again shortly.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout title="Forgot Password — Fix9ja">
      <div className="py-14 sm:py-20 flex justify-center px-4 bg-[#F8FCF9]">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="inline-block bg-white px-4 py-2.5 rounded-2xl shadow-md border border-slate-200 mb-4">
              <img src="/logo.png" alt="Fix9ja Logo" className="h-12 w-auto mx-auto object-contain" />
            </div>
            <h1 className="text-2xl font-black text-[#0F172A] tracking-tight">Reset Your Password</h1>
            <p className="text-xs text-slate-500 mt-1">
              Enter your registered email address and we will send a 6-digit verification code.
            </p>
          </div>

          <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-xl rounded-2xl space-y-5">
            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                {error}
              </div>
            )}

            {sentMessage ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 leading-relaxed">
                  <p className="font-bold mb-1">Check your email inbox</p>
                  <p>{sentMessage}</p>
                </div>

                <Link
                  href={`/auth/reset?email=${encodeURIComponent(email.trim())}`}
                  className="block"
                >
                  <Button size="md" className="w-full bg-[#147A52] hover:bg-[#0f6141] text-white font-bold">
                    Enter 6-Digit Code &amp; Reset Password &rarr;
                  </Button>
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    setSentMessage('');
                    setError('');
                  }}
                  className="w-full text-center text-xs font-semibold text-slate-600 hover:text-[#147A52] transition-colors"
                >
                  Use a different email address
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="forgot-email" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Email Address
                  </label>
                  <input
                    id="forgot-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#147A52] focus:ring-2 focus:ring-[#147A52]/20"
                  />
                </div>

                <Button
                  type="submit"
                  size="md"
                  loading={submitting}
                  className="w-full bg-[#147A52] hover:bg-[#0f6141] text-white font-bold"
                >
                  {submitting ? 'Sending Code...' : 'Send 6-Digit Verification Code'}
                </Button>
              </form>
            )}

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <Link href="/auth/signin" className="font-semibold text-[#147A52] hover:underline">
                &larr; Back to Sign In
              </Link>
              <Link href="/auth/reset" className="font-semibold text-slate-500 hover:text-slate-800">
                Already have a code?
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
