import React from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { Icon } from '../../components/Icon';

export default function AgencyLoginChooserPage() {
  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-12 overflow-hidden bg-[#24352D] font-sans">
      <Head>
        <title>Agency Portal Sign In — Fix9ja Nigeria</title>
      </Head>

      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat scale-105"
        style={{ backgroundImage: "url('/images/fixed-road.jpg')" }}
      />
      <div className="absolute inset-0 bg-gradient-to-br from-[#147A52]/90 via-[#1E4D38]/85 to-[#24352D]/95 backdrop-blur-[2px]" />

      <div className="relative z-10 w-full max-w-2xl rounded-3xl overflow-hidden shadow-2xl border border-white/20 bg-white p-8 sm:p-10 space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center bg-[#EAF4EE] px-3.5 py-2 rounded-2xl">
            <img src="/logo.png" alt="Fix9ja" className="h-10 w-auto object-contain" />
          </Link>
          <span className="px-3 py-1 rounded-full bg-[#EAF4EE] text-[#147A52] text-xs font-bold">
            Choose Sign-In Portal
          </span>
        </div>

        <div>
          <h1 className="text-2xl font-extrabold text-[#24352D]">Select Your Fix9ja Portal</h1>
          <p className="text-sm text-slate-600 mt-1">
            Staff and Administrators have separate sign-in pages so sessions never interrupt each other.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Link
            href="/staff/login"
            className="group p-6 rounded-2xl border-2 border-[#147A52]/25 bg-[#EAF4EE]/60 hover:bg-[#EAF4EE] hover:border-[#147A52] transition-all space-y-3"
          >
            <div className="w-11 h-11 rounded-xl bg-[#147A52] text-white flex items-center justify-center">
              <Icon name="user-check" className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#24352D] group-hover:text-[#147A52]">
                Staff Sign In →
              </h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                For Fix9ja Operations Staff reviewing reports, updating progress, and resolving community issues.
              </p>
            </div>
          </Link>

          <Link
            href="/admin/login"
            className="group p-6 rounded-2xl border-2 border-slate-200 bg-slate-50 hover:bg-slate-100 hover:border-[#24352D] transition-all space-y-3"
          >
            <div className="w-11 h-11 rounded-xl bg-[#24352D] text-white flex items-center justify-center">
              <Icon name="shield" className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-[#24352D]">
                Admin Sign In →
              </h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                For Fix9ja System Administrators managing staff accounts, analytics, and platform settings.
              </p>
            </div>
          </Link>
        </div>

        <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs">
          <Link href="/" className="text-[#147A52] hover:underline font-bold">
            ← Community Feed
          </Link>
          <Link href="/auth/signin" className="text-slate-500 hover:text-slate-700">
            Resident Sign In
          </Link>
        </div>
      </div>
    </div>
  );
}
