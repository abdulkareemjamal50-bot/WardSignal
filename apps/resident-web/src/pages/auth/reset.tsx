import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Layout } from '../../components/Layout';
import { Button, Card } from '@design-system/react';
import { api } from '../../api/client';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    const qEmail = typeof router.query.email === 'string' ? router.query.email.trim() : '';
    if (qEmail && !email) {
      setEmail(qEmail);
    }
  }, [router.query.email]);

  const handleResend = async () => {
    const cleaned = email.trim();
    if (!cleaned || !cleaned.includes('@')) {
      setError('Enter your email address first to request a new code.');
      return;
    }
    setError('');
    setInfoMessage('');
    setResending(true);
    try {
      const res = await api.auth.forgotPassword(cleaned);
      setInfoMessage(
        res?.message ||
          'If an account exists for that email address, a new 6-digit verification code has been sent.'
      );
    } catch (err: any) {
      setError(
        err?.response?.data?.error || 'Could not resend code right now. Please wait and try again.'
      );
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedEmail = email.trim();
    const cleanedCode = code.replace(/\D/g, '').slice(0, 6);

    if (!cleanedEmail || !cleanedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (cleanedCode.length !== 6) {
      setError('Please enter the 6-digit verification code from your email.');
      return;
    }
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setError('');
    setInfoMessage('');
    setSubmitting(true);
    try {
      await api.auth.resetPassword({
        email: cleanedEmail,
        code: cleanedCode,
        newPassword,
      });
      setCompleted(true);
      setNewPassword('');
      setConfirmPassword('');
      setCode('');
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          'Invalid or expired verification code. Please request a new code and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout title="Verify Code & Reset Password — Fix9ja">
      <div className="py-14 sm:py-20 flex justify-center px-4 bg-[#F8FCF9]">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="inline-block bg-white px-4 py-2.5 rounded-2xl shadow-md border border-slate-200 mb-4">
              <img src="/logo.png" alt="Fix9ja Logo" className="h-12 w-auto mx-auto object-contain" />
            </div>
            <h1 className="text-2xl font-black text-[#0F172A] tracking-tight">
              {completed ? 'Password Updated' : 'Verify & Set New Password'}
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              {completed
                ? 'Your Fix9ja account password has been changed securely.'
                : 'Enter the 6-digit code sent to your email along with your new password.'}
            </p>
          </div>

          <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-xl rounded-2xl space-y-5">
            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                {error}
              </div>
            )}

            {infoMessage && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium">
                {infoMessage}
              </div>
            )}

            {completed ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 leading-relaxed">
                  Your password has been reset successfully. You can now sign in with your new password.
                </div>
                <Link href="/auth/signin" className="block">
                  <Button size="md" className="w-full bg-[#147A52] hover:bg-[#0f6141] text-white font-bold">
                    Sign In with New Password &rarr;
                  </Button>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="reset-email" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Email Address
                  </label>
                  <input
                    id="reset-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#147A52] focus:ring-2 focus:ring-[#147A52]/20"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="reset-code" className="block text-xs font-bold text-slate-700">
                      6-Digit Verification Code
                    </label>
                    <button
                      type="button"
                      disabled={resending}
                      onClick={handleResend}
                      className="text-xs font-semibold text-[#147A52] hover:underline disabled:opacity-50"
                    >
                      {resending ? 'Sending...' : 'Resend code'}
                    </button>
                  </div>
                  <input
                    id="reset-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    placeholder="000000"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-center text-lg font-mono font-bold tracking-[0.4em] text-slate-900 focus:outline-none focus:border-[#147A52] focus:ring-2 focus:ring-[#147A52]/20"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Codes expire after 15 minutes and lock after 5 incorrect attempts.
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="reset-password" className="block text-xs font-bold text-slate-700">
                      New Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                    >
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  <input
                    id="reset-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={6}
                    required
                    placeholder="At least 6 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#147A52] focus:ring-2 focus:ring-[#147A52]/20"
                  />
                </div>

                <div>
                  <label htmlFor="reset-confirm" className="block text-xs font-bold text-slate-700 mb-1.5">
                    Confirm New Password
                  </label>
                  <input
                    id="reset-confirm"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={6}
                    required
                    placeholder="Re-enter your new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm text-slate-900 focus:outline-none focus:border-[#147A52] focus:ring-2 focus:ring-[#147A52]/20"
                  />
                </div>

                <Button
                  type="submit"
                  size="md"
                  loading={submitting}
                  className="w-full bg-[#147A52] hover:bg-[#0f6141] text-white font-bold"
                >
                  {submitting ? 'Updating Password...' : 'Verify Code & Reset Password'}
                </Button>
              </form>
            )}

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <Link href="/auth/forgot" className="font-semibold text-slate-500 hover:text-slate-800">
                &larr; Request New Code
              </Link>
              <Link href="/auth/signin" className="font-semibold text-[#147A52] hover:underline">
                Back to Sign In
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
