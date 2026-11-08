import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Layout } from '../components/Layout';
import { Button, Card, Badge } from '@design-system/react';
import { api } from '../api/client';

export default function HomePage() {
  const [categories, setCategories] = useState<any[]>([]);
  const [recentReports, setRecentReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [catData, repData] = await Promise.all([
          api.meta.getCategories().catch(() => ({ categories: [] })),
          api.reports.list({ limit: 4 }).catch(() => ({ items: [], total: 0 }))
        ]);
        setCategories(catData.categories || []);
        setRecentReports(repData.items || []);
      } catch (err) {
        console.error('Failed to load home data', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const categoryIcons: Record<string, string> = {
    'Potholes & Road Damage': '🛣️',
    'Flooding & Drainage': '🌊',
    'Streetlights & Signals': '💡',
    'Water & Pipeline Leaks': '🚰',
    'Waste & Sanitation': '🗑️',
    'Public Facilities & Parks': '🏛️'
  };

  const getCategoryPhoto = (name: string) => {
    const n = (name || '').toLowerCase();
    if (n.includes('road') || n.includes('pothole') || n.includes('traffic')) return '/images/awolowo-crater.jpg';
    if (n.includes('drain') || n.includes('flood') || n.includes('water')) return '/images/drainage.jpg';
    if (n.includes('waste') || n.includes('refuse') || n.includes('sanitation')) return '/images/waste-sanitation.jpg';
    if (n.includes('light') || n.includes('power') || n.includes('electric')) return '/images/streetlight.jpg';
    return '/images/fixed-road.jpg';
  };

  return (
    <Layout title="WardSignal — Report it. Track it. Improve your community.">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#EAF8EF] via-[#f7fcf9] to-white border-b border-slate-200/80 py-16 sm:py-24">
        {/* Subtle decorative background pattern */}
        <div className="absolute inset-0 opacity-15 pointer-events-none">
          <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="hero-pattern" width="32" height="32" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1.5" fill="#008751" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#hero-pattern)" />
          </svg>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Column: Mission & CTAs */}
            <div className="lg:col-span-7">
              <div className="inline-flex items-center px-3.5 py-1.5 rounded-full text-xs font-bold bg-[#008751]/10 text-[#008751] mb-5 border border-[#008751]/20">
                <span className="w-2 h-2 rounded-full bg-[#008751] animate-ping mr-2.5"></span>
                🇳🇬 Official Civic Infrastructure Reporting Platform
              </div>

              <h1 className="text-3xl sm:text-5xl font-black text-[#0F172A] tracking-tight leading-[1.15]">
                Report civic defects in your ward. <span className="text-[#008751]">Track verifiable government repairs.</span>
              </h1>

              <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                WardSignal bridges residents with local government public works, drainage authorities, and electrical maintenance crews. Document craters, blocked drains, and burst mains with tamper-proof reference tracking.
              </p>

              <div className="mt-8 flex flex-col sm:flex-row gap-3.5">
                <Link href="/report/new">
                  <Button size="lg" className="w-full sm:w-auto shadow-md hover:shadow-lg text-base">
                    📢 File an Infrastructure Report
                  </Button>
                </Link>
                <Link href="/explore">
                  <Button variant="outline" size="lg" className="w-full sm:w-auto text-base">
                    🗺️ Explore Public Ward Map
                  </Button>
                </Link>
              </div>

              {/* Trust badges */}
              <div className="mt-10 pt-6 border-t border-slate-200/80 grid grid-cols-3 gap-4 text-left">
                <div>
                  <div className="text-2xl font-black text-[#008751]">100%</div>
                  <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mt-0.5">
                    Open Public Audit
                  </div>
                </div>
                <div>
                  <div className="text-2xl font-black text-[#008751]">24–48h</div>
                  <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mt-0.5">
                    Target Initial Review
                  </div>
                </div>
                <div>
                  <div className="text-2xl font-black text-[#008751]">Privacy-Safe</div>
                  <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider mt-0.5">
                    Obscured Home GPS
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Hero Visual Showcase */}
            <div className="lg:col-span-5 relative">
              <div className="relative mx-auto max-w-md lg:max-w-none rounded-2xl overflow-hidden shadow-2xl border-4 border-white bg-slate-900 group">
                {/* Nigerian Infrastructure Showcase Photo */}
                <img
                  src="/images/awolowo-crater.jpg"
                  alt="Awolowo Road Crater Maintenance"
                  className="w-full h-80 sm:h-96 object-cover opacity-95 transition-transform duration-500 group-hover:scale-105"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = '/images/fixed-road.jpg';
                  }}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent"></div>

                {/* Floating Official Banner */}
                <div className="absolute top-4 left-4 bg-white/95 backdrop-blur-md px-3.5 py-1.5 rounded-lg shadow-md flex items-center space-x-2 border border-slate-100">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#008751]"></span>
                  <span className="text-xs font-bold text-slate-900">Ward District Registry Live</span>
                </div>

                {/* Floating Bottom Card */}
                <div className="absolute bottom-4 left-4 right-4 bg-white/95 backdrop-blur-md p-4 rounded-xl shadow-lg border border-slate-100">
                  <div className="flex justify-between items-start mb-1">
                    <span className="text-[10px] font-bold text-[#008751] uppercase tracking-wider">
                      Live Triage Dispatch
                    </span>
                    <Badge status="IN_PROGRESS" />
                  </div>
                  <div className="text-xs font-bold text-slate-900 truncate">
                    Awolowo Road Crater Maintenance
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5 flex justify-between">
                    <span>Public Works Department Crew</span>
                    <span className="text-emerald-700 font-semibold">Verified On-Site</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Key Civic Categories Grid */}
      <section className="py-16 bg-white border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#008751] mb-1">
                Official Taxonomy
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
                Key Public Infrastructure Categories
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Select a defect classification to lodge an official report or discover active works.
              </p>
            </div>
            <Link href="/categories" className="text-xs font-bold text-[#008751] hover:underline mt-2 sm:mt-0">
              View all taxonomies →
            </Link>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {categories.slice(0, 6).map((cat) => (
              <Link
                key={cat.id}
                href={`/report/new?category=${encodeURIComponent(cat.id)}`}
                className="group p-5 bg-[#F8FCF9] hover:bg-[#EAF8EF] border border-slate-200 hover:border-[#008751]/40 rounded-xl transition-all duration-200 flex flex-col items-center text-center shadow-xs hover:shadow-md"
              >
                <div className="w-12 h-12 rounded-xl bg-white shadow-xs border border-slate-200 flex items-center justify-center text-2xl mb-3 group-hover:scale-110 transition-transform">
                  {categoryIcons[cat.name] || '🏛️'}
                </div>
                <h3 className="text-xs font-bold text-slate-900 group-hover:text-[#008751] line-clamp-2">
                  {cat.name}
                </h3>
                <span className="text-[10px] text-slate-500 mt-1.5 opacity-0 group-hover:opacity-100 transition-opacity font-semibold">
                  Report defect →
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* How it Works: Accountability Loop */}
      <section className="py-20 bg-slate-50 border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-wider text-[#008751] bg-[#EAF8EF] px-3 py-1 rounded-full border border-[#008751]/20">
              Accountability Loop
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold text-[#0F172A] mt-3">
              How WardSignal Delivers Real Solutions
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              From civic defect reporting to physical government repair verification.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <Card className="p-8 border-t-4 border-t-[#008751] shadow-sm hover:shadow-md transition-shadow">
              <div className="w-10 h-10 rounded-full bg-[#008751] text-white font-black flex items-center justify-center text-base mb-5 shadow-sm">
                1
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Capture & Submit Evidence</h3>
              <p className="text-xs text-slate-600 leading-relaxed mb-4">
                Take photos, pin your ward street landmark or GPS location, and describe the defect severity. Your submission generates a unique, immutable public tracking reference.
              </p>
              <div className="text-[11px] font-semibold text-[#008751]">✓ Instant Reference Code Generated</div>
            </Card>

            <Card className="p-8 border-t-4 border-t-blue-600 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-10 h-10 rounded-full bg-blue-600 text-white font-black flex items-center justify-center text-base mb-5 shadow-sm">
                2
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Agency Triage & Dispatch</h3>
              <p className="text-xs text-slate-600 leading-relaxed mb-4">
                Authorized municipal works supervisors review the ticket, verify jurisdiction, acknowledge receipt, and assign specialized contractor units to the field.
              </p>
              <div className="text-[11px] font-semibold text-blue-700">✓ Responsible Team Directly Assigned</div>
            </Card>

            <Card className="p-8 border-t-4 border-t-emerald-600 shadow-sm hover:shadow-md transition-shadow">
              <div className="w-10 h-10 rounded-full bg-emerald-600 text-white font-black flex items-center justify-center text-base mb-5 shadow-sm">
                3
              </div>
              <h3 className="text-lg font-bold text-slate-900 mb-2">Transparent Resolution</h3>
              <p className="text-xs text-slate-600 leading-relaxed mb-4">
                Track status transitions from In Progress to Resolved. Official agency responses, completion dates, and field notes are openly visible to the whole community.
              </p>
              <div className="text-[11px] font-semibold text-emerald-700">✓ Verified Public Status History</div>
            </Card>
          </div>
        </div>
      </section>

      {/* Recent Community Reports */}
      <section className="py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8">
            <div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
                Recent Community Reports
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                Active municipal cases documented by citizens across the ward.
              </p>
            </div>
            <Link href="/explore">
              <Button variant="secondary" size="sm">
                Browse Full Registry & Map →
              </Button>
            </Link>
          </div>

          {loading ? (
            <div className="py-16 text-center text-slate-400 text-sm">Loading community reports...</div>
          ) : recentReports.length === 0 ? (
            <div className="py-16 text-center bg-slate-50 border border-dashed border-slate-300 rounded-xl p-8">
              <p className="text-slate-500 text-sm">No reports documented yet in this district.</p>
              <Link href="/report/new" className="mt-3 inline-block">
                <Button size="sm">File First Ward Report</Button>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {recentReports.map((report) => (
                <Card key={report.id} hoverable className="flex flex-col h-full border border-slate-200 overflow-hidden shadow-xs hover:shadow-md transition-shadow group">
                  <div className="aspect-video w-full overflow-hidden bg-slate-900 border-b border-slate-100 relative">
                    <img
                      src={report.coverImage || getCategoryPhoto(report.categoryName)}
                      alt={report.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = getCategoryPhoto(report.categoryName);
                      }}
                    />
                    <div className="absolute top-2 left-2 bg-black/75 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded shadow-xs">
                      {report.categoryName || 'Civic Defect'}
                    </div>
                  </div>

                  <div className="p-5 flex-1 flex flex-col">
                    <div className="flex justify-between items-start mb-2">
                      <span className="text-[10px] font-bold text-[#008751] uppercase tracking-wider">
                        {report.categoryName || 'General'}
                      </span>
                      <Badge status={report.status} />
                    </div>

                    <h3 className="text-sm font-bold text-slate-900 mb-1.5 line-clamp-2">
                      <Link href={`/report/${report.id}`} className="hover:text-[#008751]">
                        {report.title}
                      </Link>
                    </h3>

                    <p className="text-xs text-slate-600 line-clamp-2 mb-3 leading-relaxed">
                      {report.description}
                    </p>

                    <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                      <span className="truncate max-w-[140px]">{report.publicArea || 'Ward district'}</span>
                      <span>{new Date(report.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Government / Institutional CTA Banner */}
      <section className="bg-[#0F172A] text-white py-14 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <div className="text-xs font-bold text-[#00C853] uppercase tracking-wider mb-1">
              Authorized Public Sector Access
            </div>
            <h2 className="text-2xl font-bold tracking-tight">
              Are you a municipal engineer, inspector, or LGA agency official?
            </h2>
            <p className="text-xs text-slate-400 mt-1 max-w-xl">
              Access the secure WardSignal Operations Portal to triage pending citizen tickets, assign contractor field crews, and publish verified resolution notices.
            </p>
          </div>

          <div className="flex items-center space-x-3 shrink-0">
            <a
              href="http://localhost:3001"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center font-bold px-5 py-2.5 rounded-md bg-[#008751] text-white hover:bg-[#00663C] shadow-md transition-all text-sm"
            >
              Enter Agency Operations Desk →
            </a>
          </div>
        </div>
      </section>
    </Layout>
  );
}
