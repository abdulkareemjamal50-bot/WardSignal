import React from 'react';
import Link from 'next/link';
import { Layout } from '../../components/Layout';
import { Button, Card } from '@design-system/react';

export default function ResetPasswordPage() {
  return (
    <Layout title="Password Reset Unavailable — Fix9ja">
      <div className="py-16 sm:py-20 flex justify-center px-4 bg-[#F8FCF9]">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="inline-block bg-white px-4 py-2.5 rounded-2xl shadow-md border border-slate-200 mb-4">
              <img src="/logo.png" alt="Fix9ja Logo" className="h-12 w-auto mx-auto object-contain" />
            </div>
            <h1 className="text-2xl font-black text-[#0F172A] tracking-tight">Password Reset Paused</h1>
            <p className="text-xs text-slate-500 mt-1">
              Verified email recovery is being finalized before self-service reset is re-enabled.
            </p>
          </div>

          <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-xl rounded-2xl space-y-5">
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
              <p className="font-bold mb-1">Self-service password reset is temporarily unavailable</p>
              <p>
                Please sign in with <strong>Continue with Google</strong> using your registered email address, or reach out to Fix9ja Support if you need manual recovery help.
              </p>
            </div>

            <div className="space-y-2.5">
              <Link href="/auth/signin" className="block">
                <Button size="md" className="w-full bg-[#147A52] hover:bg-[#0f6141] text-white font-bold">
                  Go to Sign In →
                </Button>
              </Link>
              <Link href="/help" className="block">
                <Button variant="outline" size="sm" className="w-full font-semibold text-xs">
                  Contact Fix9ja Support
                </Button>
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </Layout>
  );
}
