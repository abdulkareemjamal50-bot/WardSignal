import React from 'react';
import { Layout } from '../components/Layout';
import { Card } from '@design-system/react';
import { Icon } from '../components/Icon';

export default function AboutPage() {
  return (
    <Layout title="About Fix9ja — Local Community Accountability">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14">
        {/* Hero Section */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-50 text-[#008751] text-xs font-bold border border-emerald-200 mb-3">
            <Icon name="shieldCheck" className="w-3.5 h-3.5" />
            <span>NIGERIAN CIVIC DIGITAL INFRASTRUCTURE</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#0F172A] tracking-tight mb-4">
            Democratizing Public Works & Community Transparency
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Fix9ja bridges Nigerian residents with Local Government Area (LGA) engineering directorates, eliminating bureaucratic bottlenecks through open geotagged defect reporting and verifiable repair accountability.
          </p>
        </div>

        {/* Hero Imagery Banner */}
        <div className="relative rounded-2xl overflow-hidden shadow-xl mb-12 h-64 sm:h-80 border border-slate-200">
          <img
            src="/images/fixed-road.jpg"
            alt="Nigerian Infrastructure Development"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-[#0F172A]/40 to-transparent flex items-end p-6 sm:p-8">
            <div className="text-white max-w-xl">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 block mb-1">
                Public Accountability In Action
              </span>
              <p className="text-sm sm:text-base font-bold text-white">
                "Transparent municipal governance begins when every citizen can point to a road, drainage, or lighting defect, and track its repair until completion."
              </p>
            </div>
          </div>
        </div>

        {/* Core Principles Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12 text-xs">
          <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-[#008751] font-bold flex items-center justify-center mb-3 border border-emerald-200">
              <Icon name="target" className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-2">Our Civic Mission</h3>
            <p className="text-slate-600 leading-relaxed">
              Equip citizens across Nigerian communities with an accessible, mobile-first platform to document public infrastructure defects while providing state and LGA ministries with structured, geolocated data to optimize budget expenditure and contractor dispatch.
            </p>
          </Card>

          <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 font-bold flex items-center justify-center mb-3 border border-blue-200">
              <Icon name="scale" className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900 mb-2">Open Civic Integrity</h3>
            <p className="text-slate-600 leading-relaxed">
              Every status transition—from initial citizen filing through engineering assessment to field repair closure—is permanently logged in an open audit ledger. Local responses and contractor remarks are public record.
            </p>
          </Card>
        </div>

        {/* Core Pillars */}
        <Card className="p-8 bg-white border border-slate-200 shadow-sm rounded-2xl">
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-6 flex items-center space-x-2">
            <Icon name="landmark" className="w-4 h-4 text-[#008751]" />
            <span>Four Pillars of Fix9ja Governance</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs text-slate-600">
            <div className="border-l-2 border-[#008751] pl-4">
              <strong className="text-slate-900 block font-bold mb-1">1. Complete Transparency</strong>
              All verified local problem reports show on the public map with clear status history and repair updates.
            </div>
            <div className="border-l-2 border-blue-500 pl-4">
              <strong className="text-slate-900 block font-bold mb-1">2. Clear Response Times</strong>
              We aim to check new reports within 24 hours, urgent dangers within 12 hours, and finish repairs within 5 working days.
            </div>
            <div className="border-l-2 border-purple-500 pl-4">
              <strong className="text-slate-900 block font-bold mb-1">3. Citizen Privacy & Safety</strong>
              Personal citizen identities and residential addresses are safeguarded; only public infrastructure coordinates are shown.
            </div>
            <div className="border-l-2 border-amber-500 pl-4">
              <strong className="text-slate-900 block font-bold mb-1">4. Community Co-Sponsorship</strong>
              Upvote and impact signals allow neighbors to aggregate collective community urgency on shared access roads.
            </div>
          </div>
        </Card>
      </div>
    </Layout>
  );
}
