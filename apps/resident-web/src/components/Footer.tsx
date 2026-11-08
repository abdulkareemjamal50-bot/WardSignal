import React from 'react';
import Link from 'next/link';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[#0F172A] text-slate-300 pt-14 pb-8 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-12">
          {/* Brand & mission */}
          <div className="space-y-3 md:col-span-1">
            <Link href="/" className="inline-block py-1">
              <img
                src="/logo-white.png"
                alt="WardSignal Official Logo"
                className="h-10 w-auto object-contain"
              />
            </Link>
            <p className="text-xs text-slate-300 leading-relaxed">
              Open civic infrastructure platform empowering Nigerian residents to document community defects and follow verified LGA agency responses transparently.
            </p>
            <div className="text-[11px] text-[#00C853] font-bold pt-1 flex items-center space-x-1.5">
              <span>🇳🇬</span>
              <span>Serving Nigerian Local Government Areas & Municipal Wards</span>
            </div>
          </div>

          {/* Citizen services */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3 flex items-center space-x-1.5">
              <span>🏛️</span>
              <span>Citizen Services</span>
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/report/new" className="hover:text-emerald-400 transition-colors">
                  Report Infrastructure Defect
                </Link>
              </li>
              <li>
                <Link href="/explore" className="hover:text-emerald-400 transition-colors">
                  Explore Public Ward Reports
                </Link>
              </li>
              <li>
                <Link href="/categories" className="hover:text-emerald-400 transition-colors">
                  Infrastructure Categories
                </Link>
              </li>
              <li>
                <Link href="/how-it-works" className="hover:text-emerald-400 transition-colors">
                  How WardSignal Works
                </Link>
              </li>
            </ul>
          </div>

          {/* Support & Transparency */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3 flex items-center space-x-1.5">
              <span>📖</span>
              <span>Guidance & FAQ</span>
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/faq" className="hover:text-emerald-400 transition-colors">
                  Frequently Asked Questions
                </Link>
              </li>
              <li>
                <Link href="/help" className="hover:text-emerald-400 transition-colors">
                  Help Center & SLA Guidelines
                </Link>
              </li>
              <li>
                <Link href="/about" className="hover:text-emerald-400 transition-colors">
                  About the Civic Initiative
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-emerald-400 transition-colors">
                  Emergency Hotlines & Contact
                </Link>
              </li>
            </ul>
          </div>

          {/* Civic notice & Agency Portal link */}
          <div className="bg-slate-800/80 p-4 rounded-xl border border-slate-700/60">
            <h5 className="text-xs font-bold text-white mb-1.5 flex items-center space-x-2">
              <span className="w-2 h-2 rounded-full bg-[#00C853]"></span>
              <span>Municipal Agency Desk</span>
            </h5>
            <p className="text-[11px] text-slate-300 leading-normal mb-3">
              Authorized municipal inspectors, LGA engineers, and utility dispatchers can manage cases via the command console.
            </p>
            <a
              href="http://localhost:3001"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center space-x-1 text-xs font-bold text-emerald-400 hover:text-emerald-300"
            >
              <span>Access Agency Desk (Port 3001)</span>
              <span>↗</span>
            </a>
          </div>
        </div>

        <div className="pt-6 border-t border-slate-800 flex flex-col sm:flex-row justify-between items-center text-xs text-slate-400">
          <p>© {new Date().getFullYear()} WardSignal Civic Infrastructure Desk &bull; Federal Republic of Nigeria.</p>
          <div className="flex space-x-4 mt-3 sm:mt-0 text-[11px]">
            <Link href="/about" className="hover:text-slate-300">Privacy & NDPA</Link>
            <Link href="/faq" className="hover:text-slate-300">SLA Terms</Link>
            <Link href="/contact" className="hover:text-slate-300">Community Standards</Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
