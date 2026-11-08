import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AgencyLayout } from '../components/AgencyLayout';
import { Button, Card, Badge } from '@design-system/react';
import { api } from '../api/client';

export default function AgencyDashboardPage() {
  const [stats, setStats] = useState<any | null>(null);
  const [recentReports, setRecentReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [statsData, repData] = await Promise.all([
          api.meta.getStats().catch(() => ({ stats: null })),
          api.reports.list({ limit: 8 }).catch(() => ({ items: [] }))
        ]);
        setStats(statsData.stats);
        setRecentReports(repData.items || []);
      } catch (err) {
        console.error('Failed to load agency stats', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const getStatusCount = (st: string) => {
    if (!stats?.byStatus) return 0;
    const found = stats.byStatus.find((x: any) => x.status === st);
    return found ? found.count : 0;
  };

  const pendingCount = getStatusCount('SUBMITTED');
  const acknowledgedCount = getStatusCount('ACKNOWLEDGED');
  const inProgressCount = getStatusCount('IN_PROGRESS') + getStatusCount('ASSIGNED');
  const resolvedCount = getStatusCount('RESOLVED') + getStatusCount('CLOSED');

  // Category fallback photos for Nigerian civic infrastructure
  const getCategoryPhoto = (name: string) => {
    const n = (name || '').toLowerCase();
    if (n.includes('road') || n.includes('pothole') || n.includes('traffic')) {
      return '/images/awolowo-crater.jpg';
    }
    if (n.includes('drain') || n.includes('flood') || n.includes('water')) {
      return '/images/drainage.jpg';
    }
    if (n.includes('waste') || n.includes('refuse') || n.includes('sanitation')) {
      return '/images/waste-sanitation.jpg';
    }
    if (n.includes('light') || n.includes('power') || n.includes('electric')) {
      return '/images/streetlight.jpg';
    }
    return '/images/fixed-road.jpg';
  };

  return (
    <AgencyLayout title="Operations Overview — WardSignal Agency Desk">
      <div className="space-y-8">
        {/* Top Hero / Header banner */}
        <div className="bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#008751] rounded-2xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
          <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm text-[11px] font-bold tracking-wider text-emerald-300 border border-white/20">
                <span className="w-2 h-2 rounded-full bg-[#00C853] animate-ping"></span>
                <span>LAGOS METROPOLITAN DISPATCH ACTIVE</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                Municipal Operations Command Center
              </h1>
              <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
                Real-time civic defect surveillance, inspector routing, contractor dispatch, and citizen resolution feedback loop across all designated wards.
              </p>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap gap-3 shrink-0">
              <Link href="/queue">
                <Button size="md" className="bg-[#008751] hover:bg-[#00663C] text-white font-bold shadow-lg border border-emerald-400/30">
                  ⚡ Open Triage Queue ({pendingCount})
                </Button>
              </Link>
              <Link href="/analytics">
                <Button size="md" variant="outline" className="bg-white/10 hover:bg-white/20 text-white border-white/30 backdrop-blur-sm font-semibold">
                  📈 SLA Report
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* High-level KPI Cards with Nigerian Flag Green accents */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <Card className="p-5 border-l-4 border-l-amber-500 bg-white hover:shadow-md transition-shadow">
            <div className="flex justify-between items-start">
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  New / Pending Review
                </div>
                <div className="text-3xl font-black text-slate-900 mt-2 font-mono">
                  {pendingCount}
                </div>
              </div>
              <span className="p-2.5 rounded-xl bg-amber-50 text-amber-600 text-lg">⚠️</span>
            </div>
            <div className="flex items-center justify-between text-[11px] mt-3 pt-3 border-t border-slate-100">
              <span className="text-amber-600 font-semibold">Target SLA: &lt; 24h</span>
              <span className="text-slate-400">Needs Triage</span>
            </div>
          </Card>

          <Card className="p-5 border-l-4 border-l-blue-500 bg-white hover:shadow-md transition-shadow">
            <div className="flex justify-between items-start">
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Acknowledged & Routing
                </div>
                <div className="text-3xl font-black text-slate-900 mt-2 font-mono">
                  {acknowledgedCount}
                </div>
              </div>
              <span className="p-2.5 rounded-xl bg-blue-50 text-blue-600 text-lg">📋</span>
            </div>
            <div className="flex items-center justify-between text-[11px] mt-3 pt-3 border-t border-slate-100">
              <span className="text-blue-600 font-semibold">LGA Engineering Alerted</span>
              <span className="text-slate-400">Under Review</span>
            </div>
          </Card>

          <Card className="p-5 border-l-4 border-l-purple-500 bg-white hover:shadow-md transition-shadow">
            <div className="flex justify-between items-start">
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Active Field Works
                </div>
                <div className="text-3xl font-black text-slate-900 mt-2 font-mono">
                  {inProgressCount}
                </div>
              </div>
              <span className="p-2.5 rounded-xl bg-purple-50 text-purple-600 text-lg">🚜</span>
            </div>
            <div className="flex items-center justify-between text-[11px] mt-3 pt-3 border-t border-slate-100">
              <span className="text-purple-600 font-semibold">Contractors on Site</span>
              <span className="text-slate-400">In Progress</span>
            </div>
          </Card>

          <Card className="p-5 border-l-4 border-l-[#008751] bg-white hover:shadow-md transition-shadow">
            <div className="flex justify-between items-start">
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Resolved & Verified
                </div>
                <div className="text-3xl font-black text-[#008751] mt-2 font-mono">
                  {resolvedCount}
                </div>
              </div>
              <span className="p-2.5 rounded-xl bg-emerald-50 text-[#008751] text-lg">✅</span>
            </div>
            <div className="flex items-center justify-between text-[11px] mt-3 pt-3 border-t border-slate-100">
              <span className="text-[#008751] font-semibold">Community Verified</span>
              <span className="text-slate-400">96.4% Satisfaction</span>
            </div>
          </Card>
        </div>

        {/* Middle Section: Visual Category Cards & Quick Dispatch Bar */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Defect Categories with real photos */}
          <Card className="p-6 bg-white">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Defects by Infrastructure Category
              </h2>
              <span className="text-[10px] text-slate-400 font-mono">Ward 04</span>
            </div>

            {stats?.byCategory && stats.byCategory.length > 0 ? (
              <div className="space-y-4">
                {stats.byCategory.map((cat: any, i: number) => {
                  const pct = stats.total > 0 ? Math.round((cat.count / stats.total) * 100) : 0;
                  const photo = getCategoryPhoto(cat.categoryName);
                  return (
                    <div key={i} className="flex items-center space-x-3 p-2 rounded-xl hover:bg-slate-50 transition-colors">
                      <img
                        src={photo}
                        alt={cat.categoryName}
                        className="w-12 h-12 rounded-lg object-cover shadow-sm shrink-0 border border-slate-200"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between text-xs font-bold text-slate-800 mb-1">
                          <span className="truncate">{cat.categoryName}</span>
                          <span className="font-mono text-[#008751]">{cat.count} ({pct}%)</span>
                        </div>
                        <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                          <div
                            className="bg-[#008751] h-full rounded-full transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-slate-400">
                No category breakdown recorded yet.
              </div>
            )}

            <div className="mt-6 pt-4 border-t border-slate-100 flex justify-between items-center text-xs">
              <span className="text-slate-500 font-medium">Total Registered Incidents:</span>
              <span className="font-bold text-slate-900 text-sm font-mono">{stats?.total || 0}</span>
            </div>
          </Card>

          {/* Incoming Queue Preview */}
          <div className="lg:col-span-2">
            <Card className="overflow-hidden bg-white">
              <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/70">
                <div className="flex items-center space-x-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
                  <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    Recent Triage Queue ({recentReports.length})
                  </h2>
                </div>
                <Link href="/queue" className="text-xs font-bold text-[#008751] hover:underline flex items-center space-x-1">
                  <span>View All In Queue</span>
                  <span>→</span>
                </Link>
              </div>

              {loading ? (
                <div className="py-16 text-center text-xs text-slate-400">Loading triage queue...</div>
              ) : recentReports.length === 0 ? (
                <div className="py-16 text-center text-xs text-slate-400">No incoming reports pending triage.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
                    <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      <tr>
                        <th className="px-5 py-3.5">Defect & Image</th>
                        <th className="px-5 py-3.5">Location</th>
                        <th className="px-5 py-3.5">Severity</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-5 py-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recentReports.map((r) => {
                        const thumb = r.images && r.images.length > 0 ? r.images[0].url : getCategoryPhoto(r.categoryName);
                        return (
                          <tr key={r.id} className="hover:bg-emerald-50/30 transition-colors">
                            <td className="px-5 py-3 max-w-xs">
                              <div className="flex items-center space-x-3">
                                <img
                                  src={thumb}
                                  alt=""
                                  className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0 shadow-xs"
                                />
                                <div className="min-w-0">
                                  <Link
                                    href={`/report/${r.id}`}
                                    className="font-bold text-slate-900 hover:text-[#008751] block truncate"
                                  >
                                    {r.title}
                                  </Link>
                                  <span className="text-[11px] text-slate-500 block truncate">
                                    {r.categoryName || 'General Defect'}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className="px-5 py-3 text-slate-600">
                              <div className="font-medium text-slate-800 truncate max-w-[140px]">
                                {r.publicArea || 'Ward 04'}
                              </div>
                              <span className="text-[10px] text-slate-400 font-mono">
                                {new Date(r.createdAt).toLocaleDateString()}
                              </span>
                            </td>
                            <td className="px-5 py-3">
                              <Badge status={r.severity} />
                            </td>
                            <td className="px-5 py-3">
                              <Badge status={r.status} />
                            </td>
                            <td className="px-5 py-3 text-right whitespace-nowrap">
                              <Link href={`/report/${r.id}`}>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="text-xs hover:border-[#008751] hover:text-[#008751] font-semibold"
                                >
                                  Case File →
                                </Button>
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    </AgencyLayout>
  );
}
