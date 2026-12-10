import React from 'react';
import Link from 'next/link';
import { LIVE_VIDEO_AND_REPLAY_ENABLED } from '../api/client';
import { Icon } from './Icon';
import { useTheme } from '../context/ThemeContext';

export const Footer: React.FC = () => {
  const { isDark } = useTheme();
  return (
    <footer className="bg-white text-slate-700 pt-14 pb-10 border-t border-slate-200 mt-16 font-sans">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
        {/* Main Footer Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-10 border-b border-slate-100">
          {/* Brand Info (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <Link href="/" className="inline-block py-1">
              <img
                src={isDark ? '/logo-dark.png' : '/logo.png'}
                alt="Fix9ja"
                className="h-12 sm:h-14 w-auto object-contain"
              />
            </Link>

            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-md">
              Fix9ja is Nigeria&apos;s verified civic infrastructure reporting and live field response network.
              Empowering citizens across all Local Government Areas to report road craters,
              flooded drainages, fallen streetlights, and sanitation hazards with auditable
              repair progression.
            </p>

            <div className="flex items-center space-x-2 pt-1">
              <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-emerald-50 text-[#008751] border border-emerald-200 text-xs font-semibold">
                <span className="w-2 h-2 rounded-full bg-[#008751]" />
                <span>Nigerian Community Infrastructure Network</span>
              </span>
            </div>
          </div>

          {/* Quick Links (2 cols) */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Platform
            </h3>
            <ul className="space-y-2 text-xs text-slate-600">
              <li>
                <Link href="/" className="hover:text-[#008751] transition-colors">
                  Community Feed
                </Link>
              </li>
              <li>
                <Link href="/explore" className="hover:text-[#008751] transition-colors">
                  Community Map
                </Link>
              </li>
              {LIVE_VIDEO_AND_REPLAY_ENABLED && (
                <li className="md:hidden">
                  <Link href="/report/new?live=1" className="text-red-600 hover:text-red-700 font-semibold transition-colors flex items-center space-x-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-ping" />
                    <span>Live Video Stream</span>
                  </Link>
                </li>
              )}
              <li>
                <Link href="/report/new" className="hover:text-[#008751] transition-colors">
                  New Incident Report
                </Link>
              </li>
              <li>
                <Link href="/how-it-works" className="hover:text-[#008751] transition-colors">
                  How It Works
                </Link>
              </li>
              <li>
                <Link href="/faq" className="hover:text-[#008751] transition-colors">
                  Help &amp; FAQ
                </Link>
              </li>
            </ul>
          </div>

          {/* Defect Categories (2 cols) */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Categories
            </h3>
            <ul className="space-y-2 text-xs text-slate-600">
              <li>
                <Link href="/explore" className="hover:text-[#008751] transition-colors">
                  Roads &amp; Potholes
                </Link>
              </li>
              <li>
                <Link href="/explore" className="hover:text-[#008751] transition-colors">
                  Drainage &amp; Flood
                </Link>
              </li>
              <li>
                <Link href="/explore" className="hover:text-[#008751] transition-colors">
                  Power &amp; Streetlights
                </Link>
              </li>
              <li>
                <Link href="/explore" className="hover:text-[#008751] transition-colors">
                  Waste &amp; Sanitation
                </Link>
              </li>
              <li>
                <Link href="/explore" className="hover:text-[#008751] transition-colors">
                  Water &amp; Burst Pipes
                </Link>
              </li>
            </ul>
          </div>

          {/* Community Support & Emergency (3 cols) */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Citizen Support &amp; Emergency
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              Fix9ja is monitored 24/7. Report severe road collapses, electrical hazard cables, or toxic spills immediately for rapid public safety response.
            </p>
            <div className="space-y-2 pt-1 text-xs">
              <div className="text-xs text-slate-700 font-semibold flex items-center space-x-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>Civic Desk: support@fix9ja.org</span>
              </div>
              <a
                href="https://wa.me/2349024759576?text=Hello%20Fix9ja%20Support%20Desk%2C%20I%20would%20like%20assistance%20with%20a%20civic%20report."
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center space-x-1.5 text-xs font-bold text-[#147A52] hover:underline"
              >
                <Icon name="phone" className="w-3.5 h-3.5 text-[#25D366]" />
                <span>WhatsApp Support Desk</span>
              </a>
              <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                <span>Emergency Life-Safety: Dial </span>
                <span className="font-bold text-red-600">112 / 767</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="pt-6 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} Fix9ja Nigeria. All rights reserved.</p>
          <div className="flex items-center space-x-6">
            <Link href="/about" className="hover:text-[#008751] transition-colors">
              About Fix9ja
            </Link>
            <Link href="/contact" className="hover:text-[#008751] transition-colors">
              Contact &amp; LGAs
            </Link>
            <span className="text-[#008751] font-semibold">Community Infrastructure Network</span>
          </div>
        </div>
      </div>
    </footer>
  );
};