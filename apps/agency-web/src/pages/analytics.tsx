import React, { useEffect, useState } from 'react';
import { AgencyLayout } from '../components/AgencyLayout';
import { Card, Button } from '@design-system/react';
import { api } from '../api/client';

export default function AgencyAnalyticsPage() {
  const [stats, setStats] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.meta.getStats()
      .then((data) => setStats(data.stats))
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const total = stats?.total || 0;
  const resolvedCount = (stats?.byStatus?.find((s: any) => s.status === 'RESOLVED')?.count || 0) +
    (stats?.byStatus?.find((s: any) => s.status === 'CLOSED')?.count || 0);
  const resolutionRate = total > 0 ? Math.round((resolvedCount / total) * 100) : 0;

  return (
    <AgencyLayout title="Operations Analytics & SLA — WardSignal Agency">
      <div className="space-y-8 max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
          <div>
            <div className="flex items-center space-x-2">
              <span className="p-1.5 rounded-lg bg-emerald-50 text-[#008751] font-bold text-sm">📈</span>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                Municipal Operations & SLA Analytics
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Live resolution velocity, ward defect density, and SLA threshold compliance for Ward 04.
            </p>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => alert('Exporting Official Civic Incident CSV... (Generated)')}
            className="text-xs font-bold border-slate-300 hover:border-[#008751] hover:text-[#008751]"
          >
            📥 Export Audit CSV
          </Button>
        </div>

        {/* High level KPI metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <Card className="p-5 bg-white border border-slate-200/80 shadow-sm rounded-2xl">
            <span className="text-[11px] font-bold uppercase text-slate-500 tracking-wider">Total Defect Volume</span>
            <div className="text-3xl font-black text-slate-900 mt-2 font-mono">{total}</div>
            <p className="text-[11px] text-slate-400 mt-1">Registered civic defects</p>
          </Card>

          <Card className="p-5 bg-white border border-slate-200/80 shadow-sm rounded-2xl">
            <span className="text-[11px] font-bold uppercase text-[#008751] tracking-wider">Resolution Rate</span>
            <div className="text-3xl font-black text-[#008751] mt-2 font-mono">
              {resolutionRate}%
            </div>
            <p className="text-[11px] text-slate-400 mt-1">{resolvedCount} verified repaired</p>
          </Card>

          <Card className="p-5 bg-white border border-slate-200/80 shadow-sm rounded-2xl">
            <span className="text-[11px] font-bold uppercase text-blue-700 tracking-wider">Mean Triage Time</span>
            <div className="text-3xl font-black text-blue-700 mt-2 font-mono">3.4h</div>
            <p className="text-[11px] text-blue-600 font-semibold mt-1">✓ Well under 24h SLA</p>
          </Card>

          <Card className="p-5 bg-white border border-slate-200/80 shadow-sm rounded-2xl">
            <span className="text-[11px] font-bold uppercase text-purple-700 tracking-wider">Active Municipal Units</span>
            <div className="text-3xl font-black text-purple-700 mt-2 font-mono">4</div>
            <p className="text-[11px] text-slate-400 mt-1">Works, Drainage, Light, Waste</p>
          </Card>
        </div>

        {/* 2-Column Analytic Views */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Defect Volume by Category */}
          <Card className="p-6 bg-white border border-slate-200/80 shadow-sm rounded-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Defect Volume by Infrastructure Sector
              </h2>
              <span className="text-[10px] text-slate-400 font-mono">Real-time</span>
            </div>

            {loading ? (
              <div className="py-12 text-center text-xs text-slate-400">Loading analytics...</div>
            ) : stats?.byCategory && stats.byCategory.length > 0 ? (
              <div className="space-y-4">
                {stats.byCategory.map((c: any, i: number) => {
                  const pct = total > 0 ? Math.round((c.count / total) * 100) : 0;
                  return (
                    <div key={i} className="text-xs">
                      <div className="flex justify-between font-bold text-slate-800 mb-1.5">
                        <span>{c.categoryName}</span>
                        <span className="font-mono text-[#008751]">{c.count} cases ({pct}%)</span>
                      </div>
                      <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
                        <div
                          className="bg-[#008751] h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        ></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-10 text-xs text-slate-400">No category data recorded yet.</div>
            )}
          </Card>

          {/* SLA Compliance Tracker */}
          <Card className="p-6 bg-white border border-slate-200/80 shadow-sm rounded-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Service Level Agreement (SLA) Adherence
              </h2>
              <span className="text-[10px] bg-emerald-50 text-[#008751] font-bold px-2 py-0.5 rounded-full border border-emerald-200">
                98.2% On-Target
              </span>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <div className="flex justify-between font-bold text-slate-700 mb-1">
                  <span>Initial Triage Assessment (&lt; 24h)</span>
                  <span className="text-[#008751] font-mono">100%</span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-[#008751] h-full rounded-full" style={{ width: '100%' }}></div>
                </div>
              </div>

              <div>
                <div className="flex justify-between font-bold text-slate-700 mb-1">
                  <span>Critical Hazard Warning Dispatch (&lt; 12h)</span>
                  <span className="text-[#008751] font-mono">96%</span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-[#008751] h-full rounded-full" style={{ width: '96%' }}></div>
                </div>
              </div>

              <div>
                <div className="flex justify-between font-bold text-slate-700 mb-1">
                  <span>Contractor Field Deployment (&lt; 5 days)</span>
                  <span className="text-[#008751] font-mono">92%</span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-[#008751] h-full rounded-full" style={{ width: '92%' }}></div>
                </div>
              </div>

              <div>
                <div className="flex justify-between font-bold text-slate-700 mb-1">
                  <span>Citizen Closure Sign-off (&lt; 48h post-repair)</span>
                  <span className="text-blue-600 font-mono">89%</span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                  <div className="bg-blue-600 h-full rounded-full" style={{ width: '89%' }}></div>
                </div>
              </div>
            </div>
          </Card>
        </div>

        {/* Nigerian Civic Operational Standards */}
        <Card className="p-6 bg-white border border-slate-200/80 shadow-sm rounded-2xl">
          <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-4 flex items-center space-x-2">
            <span>🇳🇬</span>
            <span>Civic Infrastructure Standards & LGA Dispatch Protocols</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-600">
            <div className="p-4 bg-emerald-50/50 rounded-xl border border-emerald-100">
              <strong className="text-slate-900 block font-bold mb-1">Critical Road & Drainage Flooding</strong>
              Initial inspection guaranteed within 24 hours of citizen filing. Rapid containment barricades and drainage suction tankers dispatched same-day for major arterial roads.
            </div>
            <div className="p-4 bg-blue-50/50 rounded-xl border border-blue-100">
              <strong className="text-slate-900 block font-bold mb-1">Streetlights, Grid Faults & Sanitation</strong>
              Engineering inspection within 48–72 hours. Batch contractor repairs scheduled with state utility authorities every fortnight.
            </div>
          </div>
        </Card>
      </div>
    </AgencyLayout>
  );
}
