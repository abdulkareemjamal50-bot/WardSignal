import React from 'react';
import Link from 'next/link';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-white text-slate-600 py-10 border-t border-slate-200/80 mt-12">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 pb-8 border-b border-slate-100">
          <div className="space-y-2 max-w-md">
            <Link href="/" className="inline-block">
              <img
                src="/logo.png"
                alt="Fix9ja"
                className="h-9 w-auto object-contain"
              />
            </Link>
            <p className="text-xs text-slate-500 leading-relaxed">
              Connecting Nigerian communities to report road defects, drainage blockages, power faults, and sanitation issues with transparent repair tracking.
            </p>
          </div>

          <div className="flex flex-wrap gap-7 text-xs font-semibold text-slate-600">
            <Link href="/" className="hover:text-[#008751] transition-colors">
              Feed
            </Link>
            <Link href="/report/new" className="hover:text-[#008751] transition-colors">
              New Report
            </Link>
            <Link href="/explore" className="hover:text-[#008751] transition-colors">
              Community Map
            </Link>
            <Link href="/how-it-works" className="hover:text-[#008751] transition-colors">
              How It Works
            </Link>
            <Link href="/auth/signin" className="hover:text-[#008751] transition-colors">
              Sign In
            </Link>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row justify-between items-center text-xs text-slate-400">
          <p>© {new Date().getFullYear()} Fix9ja Nigeria. All rights reserved.</p>
          <p className="mt-2 sm:mt-0 text-[#008751] font-semibold">Community Infrastructure Network</p>
        </div>
      </div>
    </footer>
  );
};
