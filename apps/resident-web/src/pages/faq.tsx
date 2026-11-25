import React, { useState } from 'react';
import { Layout } from '../components/Layout';
import { Card, Input } from '@design-system/react';
import { Icon } from '../components/Icon';

export default function FAQPage() {
  const [search, setSearch] = useState('');
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = [
    {
      category: 'Reporting & Verification',
      q: 'Does filing a report guarantee that the government will fix it immediately?',
      a: 'No digital platform can physically guarantee instant contractor deployment. However, Fix9ja guarantees that your issue is recorded in an immutable ledger, assigned a tracking reference, routed to the verified LGA department (Works, Drainage, or Lighting), and tracked under public scrutiny.'
    },
    {
      category: 'Citizen Account & Privacy',
      q: 'Do I need an account to report an infrastructure defect?',
      a: 'Yes. Registering a free citizen account ensures you receive instant email and SMS notifications when municipal crews inspect or resolve your issue, and prevents automated spam from flooding agency triage queues.'
    },
    {
      category: 'Privacy & Data Protection',
      q: 'Is my personal citizen information shared with the public?',
      a: 'Never. Fix9ja adheres to the Nigeria Data Protection Act (NDPA). Only the issue title, description, category, approximate public area (e.g. "Ward 04 Central"), photographs, and official status are visible. Your personal identity and residential location remain strictly confidential.'
    },
    {
      category: 'Emergency Protocols',
      q: 'How does Fix9ja handle urgent life-safety emergencies?',
      a: 'Fix9ja is designed for non-emergency civil infrastructure triage. For immediate life-safety crises—such as active fallen high-voltage power lines, vehicle entrapment, or gas line leaks—call the State Emergency Hotlines (LASG 112 / 767) immediately.'
    },
    {
      category: 'Tracking & SLAs',
      q: 'How long does it take for the local team to check a report?',
      a: 'Fix9ja targets initial triage by municipal inspectors within 24 hours of filing. Emergency hazard markers are dispatched within 12 hours, while standard road repairs or drainage clearing are assigned to contractor work orders within 5 business days.'
    },
    {
      category: 'Community Support',
      q: 'What does the "I Am Also Affected" button do?',
      a: 'When other residents in your neighborhood click support on your report, it elevates the Community Impact Signal. Community supervisors use this metric to prioritize roads and culverts that affect high volumes of daily commuters.'
    }
  ];

  const filteredFaqs = faqs.filter(
    (f) =>
      f.q.toLowerCase().includes(search.toLowerCase()) ||
      f.a.toLowerCase().includes(search.toLowerCase()) ||
      f.category.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <Layout title="Help & FAQ — Fix9ja Civic Registry">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-50 text-[#008751] text-xs font-bold border border-emerald-200 mb-3">
            <Icon name="bulb" className="w-3.5 h-3.5" />
            <span>CITIZEN KNOWLEDGE BASE & HELP CENTER</span>
          </div>
          <h1 className="text-3xl font-black text-[#0F172A] tracking-tight mb-3">
            Frequently Asked Questions
          </h1>
          <p className="text-xs text-slate-500 leading-relaxed mb-6">
            Clear answers on how to report local issues, follow repair progress, and protect your privacy.
          </p>

          <Input
            placeholder="Search questions (e.g. emergency, response time, privacy, account)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* FAQ Accordion List */}
        <div className="space-y-4">
          {filteredFaqs.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200 p-8">
              No answers found matching your search.
            </div>
          ) : (
            filteredFaqs.map((f, i) => {
              const isOpen = openIndex === i;
              return (
                <Card
                  key={i}
                  className={`overflow-hidden transition-all bg-white border ${
                    isOpen ? 'border-[#008751]/40 shadow-sm' : 'border-slate-200 hover:border-slate-300'
                  } rounded-2xl`}
                >
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : i)}
                    className="w-full p-5 text-left flex justify-between items-center transition-colors hover:bg-slate-50/50"
                  >
                    <div>
                      <span className="text-[10px] font-bold text-[#008751] uppercase tracking-wider block mb-1">
                        {f.category}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900">{f.q}</h3>
                    </div>
                    <span className="text-slate-400 font-bold text-base ml-4 shrink-0">
                      {isOpen ? '−' : '+'}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-5 pt-1 text-xs text-slate-600 leading-relaxed border-t border-slate-100 bg-slate-50/40">
                      {f.a}
                    </div>
                  )}
                </Card>
              );
            })
          )}
        </div>

        {/* Bottom Help Desk Card */}
        <div className="mt-12 p-6 bg-emerald-50/60 border border-emerald-200 rounded-2xl flex flex-col sm:flex-row justify-between items-center gap-4 text-xs">
          <div>
            <strong className="text-slate-900 block font-bold text-sm mb-1">Still have questions?</strong>
            <span className="text-slate-600">Our local support team is ready to help community residents.</span>
          </div>
          <a
            href="/contact"
            className="px-4 py-2 bg-[#008751] hover:bg-[#00663C] text-white font-bold rounded-xl text-xs shadow-sm whitespace-nowrap transition-colors"
          >
            Contact Civic Helpdesk →
          </a>
        </div>
      </div>
    </Layout>
  );
}
