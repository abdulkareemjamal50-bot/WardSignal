import React, { useState } from 'react';
import Link from 'next/link';
import { Layout } from '../components/Layout';
import { Button, Input, Card } from '@design-system/react';

const LGA_DESKS = [
  {
    lga: 'Ikeja Local Government Area',
    state: 'Lagos State',
    office: 'Obafemi Awolowo Way, Alausa, Ikeja',
    phone: '+2348003499521',
    displayPhone: '+234 800 349 9521',
    email: 'ikeja-works@fix9ja.org',
  },
  {
    lga: 'Abuja Municipal Area Council (AMAC)',
    state: 'FCT Abuja',
    office: 'Area 10, Garki, Abuja FCT',
    phone: '+2348003499522',
    displayPhone: '+234 800 349 9522',
    email: 'amac-works@fix9ja.org',
  },
  {
    lga: 'Port Harcourt City LGA',
    state: 'Rivers State',
    office: 'Moscow Road, Old GRA, Port Harcourt',
    phone: '+2348003499523',
    displayPhone: '+234 800 349 9523',
    email: 'phc-works@fix9ja.org',
  },
  {
    lga: 'Kano Municipal LGA',
    state: 'Kano State',
    office: 'Kofar Nassarawa Secretariat, Kano',
    phone: '+2348003499524',
    displayPhone: '+234 800 349 9524',
    email: 'kano-works@fix9ja.org',
  },
  {
    lga: 'Ibadan North LGA',
    state: 'Oyo State',
    office: 'Agodi Gate Secretariat, Ibadan',
    phone: '+2348003499525',
    displayPhone: '+234 800 349 9525',
    email: 'ibadan-works@fix9ja.org',
  },
  {
    lga: 'Enugu North LGA',
    state: 'Enugu State',
    office: 'Okpara Avenue, Enugu',
    phone: '+2348003499526',
    displayPhone: '+234 800 349 9526',
    email: 'enugu-works@fix9ja.org',
  },
];

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [selectedLga, setSelectedLga] = useState('National Civic Support Desk');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setSubmitted(true);
  };

  return (
    <Layout title="Contact Civic Support & LGA Directory — Fix9ja">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-12">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1 rounded-full bg-emerald-50 text-[#008751] text-xs font-bold border border-emerald-200 mb-3">
            <span>☎️</span>
            <span>MUNICIPAL HELPDESK &amp; LGA DIRECTORY</span>
          </div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight mb-2">
            Contact Civic Support &amp; LGAs
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
            Reach the Fix9ja community liaison desk, dial verified Nigerian emergency hotlines, or contact your Local Government Area (LGA) public works office directly.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          {/* Left: Contact Form */}
          <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-sm rounded-2xl">
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-1">
              Send an Inquiry to the Community Desk
            </h2>
            <p className="text-xs text-slate-500 mb-6">
              Our civic liaison team typically responds within 1 business day.
            </p>

            {submitted ? (
              <div className="text-center py-10 bg-emerald-50/50 rounded-xl border border-emerald-200 p-6">
                <div className="w-14 h-14 bg-[#EAF8EF] text-[#008751] rounded-full flex items-center justify-center mx-auto mb-3 font-bold text-2xl border border-emerald-200">
                  ✓
                </div>
                <h3 className="text-base font-bold text-slate-900 mb-1">Inquiry Dispatched</h3>
                <p className="text-xs text-slate-600 mb-5 leading-relaxed">
                  Thank you, <strong>{name}</strong>. Your message for <strong>{selectedLga}</strong> has been logged, and our team will follow up at <strong>{email}</strong>.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setSubmitted(false);
                    setName('');
                    setEmail('');
                    setMessage('');
                  }}
                  className="text-xs font-bold border-[#008751]/30 text-[#008751] hover:bg-emerald-50"
                >
                  Send Another Message
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                <Input
                  label="Citizen Full Name"
                  placeholder="e.g. Babatunde Adeyemi"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />

                <Input
                  label="Email Address"
                  type="email"
                  placeholder="citizen@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Destination Office / LGA Desk
                  </label>
                  <select
                    value={selectedLga}
                    onChange={(e) => setSelectedLga(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#008751] font-semibold"
                  >
                    <option value="National Civic Support Desk">National Civic Support Desk</option>
                    {LGA_DESKS.map((d) => (
                      <option key={d.lga} value={d.lga}>
                        {d.lga} ({d.state})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Inquiry / Feedback
                  </label>
                  <textarea
                    rows={4}
                    className="w-full px-3.5 py-2.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#008751]"
                    placeholder="Describe how we can assist you with your report or LGA liaison..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    required
                  />
                </div>

                <Button
                  type="submit"
                  size="md"
                  className="w-full bg-[#008751] hover:bg-[#00663C] text-white font-bold shadow-md h-10"
                >
                  Send Inquiry to Community Desk →
                </Button>
              </form>
            )}
          </Card>

          {/* Right: Official Nigerian Emergency & Municipal Hotlines */}
          <div className="space-y-6">
            <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl">
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-4 flex items-center space-x-2">
                <span>🇳🇬</span>
                <span>Nigerian Emergency &amp; Infrastructure Hotlines</span>
              </h2>

              <div className="space-y-3 text-xs">
                <div className="p-3.5 bg-emerald-50/50 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <strong className="text-slate-900 block font-bold">
                      Nigeria National Emergency Services (Nationwide)
                    </strong>
                    <span className="text-[11px] text-slate-600">
                      Fire, Police, Ambulance &amp; Medical Rescue (All 36 States &amp; FCT)
                    </span>
                  </div>
                  <a
                    href="tel:112"
                    className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg bg-[#008751] hover:bg-[#006B3F] text-white font-mono font-bold text-xs shadow-xs shrink-0 whitespace-nowrap transition-colors"
                  >
                    📞 Call 112 / 767
                  </a>
                </div>

                <div className="p-3.5 bg-emerald-50/50 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <strong className="text-slate-900 block font-bold">
                      Federal Road Safety Corps (FRSC)
                    </strong>
                    <span className="text-[11px] text-slate-600">
                      Major Arterial Collisions &amp; Road Obstructions
                    </span>
                  </div>
                  <a
                    href="tel:122"
                    className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg bg-[#008751] hover:bg-[#006B3F] text-white font-mono font-bold text-xs shadow-xs shrink-0 whitespace-nowrap transition-colors"
                  >
                    📞 Call 122
                  </a>
                </div>

                <div className="p-3.5 bg-emerald-50/50 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <strong className="text-slate-900 block font-bold">
                      Municipal Public Works Dispatch
                    </strong>
                    <span className="text-[11px] text-slate-600">
                      Community Drainage, Streetlights &amp; Road Works
                    </span>
                  </div>
                  <a
                    href="tel:+23418009273"
                    className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg bg-[#008751] hover:bg-[#006B3F] text-white font-mono font-bold text-xs shadow-xs shrink-0 whitespace-nowrap transition-colors"
                  >
                    📞 +234 1 800 9273
                  </a>
                </div>
              </div>
            </Card>

            <Card className="p-6 bg-[#062E22] text-white rounded-2xl shadow-md border border-[#0D4D3A]">
              <div className="flex items-center space-x-3 mb-2">
                <div className="bg-white px-2.5 py-1 rounded-xl shrink-0">
                  <img src="/logo.png" alt="Fix9ja" className="h-7 w-auto object-contain" />
                </div>
                <span className="font-bold text-sm">Community Municipal Liaison Office</span>
              </div>
              <p className="text-xs text-emerald-100/90 leading-relaxed mb-4">
                Open Monday through Friday, 8:00 AM – 4:00 PM for walk-in community consultations and civic grievance documentation.
              </p>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/15">
                <span className="text-[11px] text-emerald-300 font-medium">
                  📍 Civic Liaison &amp; Municipal Secretariats Nationwide
                </span>
                <Link
                  href="/report/new"
                  className="inline-flex items-center justify-center px-3.5 py-2 rounded-lg bg-white text-[#008751] hover:bg-emerald-50 font-bold text-xs shrink-0 whitespace-nowrap transition-colors"
                >
                  + Submit Report
                </Link>
              </div>
            </Card>
          </div>
        </div>

        {/* LGA Civic Liaison Directory */}
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-3">
            <div>
              <h2 className="text-lg font-black text-slate-900">
                Local Government Area (LGA) Civic Works Directory
              </h2>
              <p className="text-xs text-slate-500">
                Direct phone, email, and reporting links for active Nigerian LGA public works desks.
              </p>
            </div>
            <Link
              href="/explore"
              className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-[#008751] hover:bg-[#006B3F] text-white text-xs font-bold shrink-0 whitespace-nowrap transition-colors"
            >
              Open Live LGA Map →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {LGA_DESKS.map((desk) => (
              <Card
                key={desk.lga}
                className="p-5 bg-white border border-slate-200 rounded-2xl shadow-2xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#008751] border border-emerald-200 text-[10px] font-bold">
                      {desk.state}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">Active Desk</span>
                  </div>
                  <h3 className="text-sm font-black text-slate-900 leading-snug">
                    {desk.lga}
                  </h3>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    📍 {desk.office}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100">
                  <a
                    href={`tel:${desk.phone}`}
                    className="inline-flex items-center justify-center h-9 px-3 rounded-xl bg-white border border-[#008751]/30 text-[#008751] hover:bg-emerald-50 text-xs font-bold whitespace-nowrap transition-colors"
                  >
                    📞 Call Desk
                  </a>
                  <a
                    href={`mailto:${desk.email}`}
                    className="inline-flex items-center justify-center h-9 px-3 rounded-xl bg-[#008751] hover:bg-[#006B3F] text-white text-xs font-bold whitespace-nowrap transition-colors"
                  >
                    ✉️ Email LGA
                  </a>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </div>
    </Layout>
  );
}
