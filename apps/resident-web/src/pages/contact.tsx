import React, { useState } from 'react';
import { Layout } from '../components/Layout';
import { Button, Input, Card } from '@design-system/react';

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !message) return;
    setSubmitted(true);
  };

  return (
    <Layout title="Contact Civic Support & Municipal Directory — Fix9ja">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-14">
        {/* Header */}
        <div className="text-center max-w-2xl mx-auto mb-12">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-50 text-[#008751] text-xs font-bold border border-emerald-200 mb-3">
            <span>☎️</span>
            <span>MUNICIPAL HELPDESK & EMERGENCY DIRECTORY</span>
          </div>
          <h1 className="text-3xl font-black text-[#0F172A] tracking-tight mb-2">
            Contact Community Civic Support
          </h1>
          <p className="text-xs text-slate-500 leading-relaxed">
            Need technical assistance with your citizen account or seeking direct contact with LGA community officers?
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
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
                <p className="text-xs text-slate-600 mb-4 leading-relaxed">
                  Thank you, {name}. A member of the community administrative desk will follow up at <strong>{email}</strong>.
                </p>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => { setSubmitted(false); setName(''); setEmail(''); setMessage(''); }}
                  className="text-xs font-semibold"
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
                    Inquiry / Feedback
                  </label>
                  <textarea
                    rows={4}
                    className="w-full px-3.5 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#008751]"
                    placeholder="Describe how we can assist you with your report or LGA liaison..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    required
                  />
                </div>

                <Button
                  type="submit"
                  size="md"
                  className="w-full bg-[#008751] hover:bg-[#00663C] text-white font-bold shadow-md"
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
                <span>Nigerian Emergency & Infrastructure Hotlines</span>
              </h2>

              <div className="space-y-3 text-xs">
                <div className="p-3 bg-red-50/70 border border-red-200 rounded-xl flex justify-between items-center">
                  <div>
                    <strong className="text-red-900 block font-bold">Nigeria National Emergency Services (Nationwide)</strong>
                    <span className="text-[11px] text-red-700">Fire, Police, Ambulance & Medical Rescue (All 36 States & FCT)</span>
                  </div>
                  <span className="font-mono font-black text-red-800 text-sm bg-white px-2.5 py-1 rounded-lg border border-red-200">
                    112 / 767
                  </span>
                </div>

                <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl flex justify-between items-center">
                  <div>
                    <strong className="text-amber-900 block font-bold">Federal Road Safety Corps (FRSC)</strong>
                    <span className="text-[11px] text-amber-700">Major Arterial Collisions & Obstructions</span>
                  </div>
                  <span className="font-mono font-black text-amber-800 text-sm bg-white px-2.5 py-1 rounded-lg border border-amber-200">
                    122
                  </span>
                </div>

                <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex justify-between items-center">
                  <div>
                    <strong className="text-emerald-900 block font-bold">Municipal Public Works Dispatch</strong>
                    <span className="text-[11px] text-emerald-700">Community Drainage & Road Works</span>
                  </div>
                  <span className="font-mono font-black text-[#008751] text-sm bg-white px-2.5 py-1 rounded-lg border border-emerald-200">
                    +234 1 800 9273
                  </span>
                </div>
              </div>
            </Card>

            <Card className="p-6 bg-slate-900 text-white rounded-2xl shadow-md border border-slate-800">
              <div className="flex items-center space-x-3 mb-2">
                <img src="/logo-white.png" alt="Fix9ja" className="h-9 w-auto object-contain" />
                <span className="font-bold text-sm">Community Municipal Liaison Office</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed mb-4">
                Open Monday through Friday, 8:00 AM – 4:00 PM for walk-in community consultations and civic grievance documentation.
              </p>
              <div className="text-[11px] text-emerald-400 font-mono">
                📍 Civic Liaison & Municipal Secretariats Nationwide (Federal Capital & 36 States)
              </div>
            </Card>
          </div>
        </div>
      </div>
    </Layout>
  );
}
