import React from 'react';
import Link from 'next/link';
import { Layout } from '../components/Layout';
import { Button, Card } from '@design-system/react';
import { Icon } from '../components/Icon';

export default function HowItWorksPage() {
  const steps = [
    {
      step: '01',
      title: 'Spot & Capture Evidence',
      desc: 'Document the defect on your street—potholes, flooded culverts, burst water mains, or fallen poles. Take clear photos capturing context.',
      image: '/images/awolowo-crater.jpg',
      badge: 'Step 1: Evidence'
    },
    {
      step: '02',
      title: 'Lodge with Community Location',
      desc: 'Specify the street landmark or allow GPS pin detection. Fix9ja validates required fields and generates an immutable tracking code.',
      image: '/images/drainage.jpg',
      badge: 'Step 2: Geocoding'
    },
    {
      step: '03',
      title: 'Staff Check & Assignment',
      desc: 'Municipal inspectors and community desk officers review the ticket, verify jurisdiction, acknowledge receipt, and assign specialized crews.',
      image: '/images/streetlight.jpg',
      badge: 'Step 3: Verification'
    },
    {
      step: '04',
      title: 'Auditable Resolution',
      desc: 'Follow status progressions in real time. Official agency statements and field completion notes are published directly to the public registry.',
      image: '/images/fixed-road.jpg',
      badge: 'Step 4: Completion'
    }
  ];

  return (
    <Layout title="How Fix9ja Works — Civic Accountability Loop">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="max-w-3xl mb-14">
          <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-[#008751]/10 text-[#008751] mb-3 border border-[#008751]/20">
            Accountability Architecture
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-[#0F172A] tracking-tight">
            How Fix9ja Solves the Civic Information Gap
          </h1>
          <p className="text-sm sm:text-base text-slate-600 mt-3 leading-relaxed">
            By transforming scattered social media complaints and calls into structured, geocoded, auditable municipal tickets, Fix9ja holds public works agencies accountable to local residents.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
          {steps.map((s, idx) => (
            <Card key={idx} className="flex flex-col justify-between overflow-hidden border border-slate-200 shadow-sm hover:shadow-lg transition-all duration-200 group">
              <div>
                <div className="relative aspect-video w-full overflow-hidden bg-slate-100">
                  <img
                    src={s.image}
                    alt={s.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-2.5 left-2.5 bg-black/75 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded">
                    {s.badge}
                  </div>
                  <div className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-[#008751] text-white flex items-center justify-center font-black text-xs shadow-md">
                    {s.step}
                  </div>
                </div>

                <div className="p-6">
                  <h3 className="text-base font-bold text-slate-900 mb-2 group-hover:text-[#008751] transition-colors">
                    {s.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {s.desc}
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>

        {/* SLA Notice Card */}
        <div className="bg-[#EAF8EF] border border-[#008751]/30 rounded-2xl p-8 max-w-4xl mx-auto shadow-sm">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="w-16 h-16 rounded-2xl bg-white shadow-sm flex items-center justify-center shrink-0 text-[#008751] border border-[#008751]/20">
              <Icon name="clipboard" className="w-7 h-7" />
            </div>
            <div className="flex-1 text-center sm:text-left">
              <h3 className="text-lg font-bold text-slate-900 mb-1">
                Transparency Standard: Verifiable Proof & Attribution
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed mb-4">
                Fix9ja ensures every status change, internal inspection note, and public response is signed by an authorized municipal officer and recorded in an immutable ledger.
              </p>
              <div className="flex flex-wrap gap-3 justify-center sm:justify-start">
                <Link href="/report/new">
                  <Button size="md">
                    File an Official Report Now →
                  </Button>
                </Link>
                <Link href="/explore">
                  <Button variant="outline" size="md">
                    Explore Public Reports
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
