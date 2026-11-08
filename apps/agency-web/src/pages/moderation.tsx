import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AgencyLayout } from '../components/AgencyLayout';
import { Button, Card, Badge, Input } from '@design-system/react';
import { api } from '../api/client';

export default function AgencyModerationPage() {
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState<any | null>(null);
  const [mergeTargetId, setMergeTargetId] = useState('');
  const [actionSuccess, setActionSuccess] = useState('');

  useEffect(() => {
    api.reports.list({ limit: 50 })
      .then((data) => {
        setReports(data.items || []);
        if (data.items && data.items.length > 0) {
          setSelectedReport(data.items[0]);
        }
      })
      .catch((err) => console.error('Failed to load reports for moderation', err))
      .finally(() => setLoading(false));
  }, []);

  const handleMerge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mergeTargetId || !selectedReport) return;
    try {
      await api.reports.merge(selectedReport.id, mergeTargetId.trim());
      setActionSuccess(`Successfully merged #${selectedReport.id.slice(0, 8)} into Primary Ticket #${mergeTargetId.slice(0, 8)}`);
      setMergeTargetId('');
      const data = await api.reports.list({ limit: 50 });
      setReports(data.items || []);
      if (data.items && data.items.length > 0) {
        setSelectedReport(data.items[0]);
      }
      setTimeout(() => setActionSuccess(''), 5000);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to merge reports');
    }
  };

  const handleFlagSpam = async (id: string) => {
    try {
      await api.reports.updateStatus(id, {
        status: 'REJECTED',
        note: 'Flagged as spam or out-of-jurisdiction by civic moderation'
      });
      setActionSuccess(`Ticket #${id.slice(0, 6)} flagged as spam and rejected.`);
      const data = await api.reports.list({ limit: 50 });
      setReports(data.items || []);
      if (data.items && data.items.length > 0) {
        setSelectedReport(data.items[0]);
      }
      setTimeout(() => setActionSuccess(''), 5000);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to flag ticket');
    }
  };

  return (
    <AgencyLayout title="Content Moderation & Duplicate Triage — WardSignal">
      <div className="space-y-6 max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
          <div>
            <div className="flex items-center space-x-2">
              <span className="p-1.5 rounded-lg bg-emerald-50 text-[#008751] font-bold text-sm">🛡️</span>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                Civic Moderation & Duplicate Detection
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Identify duplicate citizen defect submissions, filter spam or invalid reports, and consolidate community upvotes.
            </p>
          </div>

          {actionSuccess && (
            <div className="text-xs bg-emerald-50 text-[#008751] border border-emerald-200 px-3.5 py-1.5 rounded-xl font-bold flex items-center space-x-1.5 shadow-sm">
              <span>✓</span>
              <span>{actionSuccess}</span>
            </div>
          )}
        </div>

        {/* 2-Column Moderation Console */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Report candidate queue */}
          <Card className="lg:col-span-1 p-4 bg-white border border-slate-200 shadow-sm rounded-2xl flex flex-col h-[700px]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Submissions ({reports.length})
              </span>
              <span className="text-[10px] text-slate-400 font-mono">Select to review</span>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 mt-2 space-y-1">
              {loading ? (
                <div className="py-12 text-center text-xs text-slate-400">Loading candidate tickets...</div>
              ) : (
                reports.map((r) => {
                  const isSelected = selectedReport?.id === r.id;
                  return (
                    <div
                      key={r.id}
                      onClick={() => setSelectedReport(r)}
                      className={`p-3 rounded-xl cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-[#008751]/10 border-l-4 border-[#008751] shadow-xs'
                          : 'hover:bg-slate-50 border-l-4 border-transparent'
                      }`}
                    >
                      <div className="flex justify-between items-start mb-1">
                        <span className="font-bold text-slate-900 text-xs truncate max-w-[170px]">
                          {r.title}
                        </span>
                        <Badge status={r.status} />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-500">
                        <span className="truncate max-w-[130px]">{r.publicArea || 'Ward 04'}</span>
                        <span className="font-mono">{new Date(r.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </Card>

          {/* Detailed Inspector & Merge Tool */}
          <div className="lg:col-span-2 space-y-6">
            {selectedReport ? (
              <>
                <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl">
                  <div className="flex flex-wrap justify-between items-center gap-2 pb-4 border-b border-slate-100 mb-4">
                    <div>
                      <span className="text-[10px] font-mono text-slate-400 uppercase">TICKET ID:</span>
                      <span className="font-mono font-bold text-xs text-slate-800 ml-1">
                        #{selectedReport.id}
                      </span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Badge status={selectedReport.severity} />
                      <Badge status={selectedReport.status} />
                    </div>
                  </div>

                  <h2 className="text-xl font-bold text-slate-900 mb-2">
                    {selectedReport.title}
                  </h2>

                  <p className="text-xs text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-100 leading-relaxed mb-4">
                    {selectedReport.description}
                  </p>

                  <div className="grid grid-cols-2 gap-3 text-xs mb-4">
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <span className="text-slate-400 text-[10px] block">Category:</span>
                      <strong className="text-slate-800">{selectedReport.categoryName}</strong>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <span className="text-slate-400 text-[10px] block">Location Area:</span>
                      <strong className="text-slate-800">{selectedReport.publicArea || 'Ward 04 Central'}</strong>
                    </div>
                  </div>

                  {/* Photo evidence if any */}
                  {selectedReport.images && selectedReport.images.length > 0 && (
                    <div className="mb-4">
                      <div className="text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                        Attached Evidence
                      </div>
                      <div className="flex gap-2">
                        {selectedReport.images.map((img: any, i: number) => (
                          <img
                            key={i}
                            src={img.url}
                            alt="Evidence"
                            className="w-24 h-20 rounded-xl object-cover border border-slate-200 shadow-xs"
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-2">
                    <Link href={`/report/${selectedReport.id}`}>
                      <Button size="sm" variant="outline" className="text-xs font-bold">
                        Open Full Case File ↗
                      </Button>
                    </Link>
                    <button
                      onClick={() => handleFlagSpam(selectedReport.id)}
                      className="px-3 py-1.5 rounded-xl border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-xs font-bold transition-colors"
                    >
                      🚫 Mark as Spam / Inappropriate
                    </button>
                  </div>
                </Card>

                {/* Duplicate Merge Console */}
                <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2 flex items-center space-x-2">
                    <span className="p-1 rounded bg-blue-50 text-blue-600">🔗</span>
                    <span>Consolidate / Merge into Parent Incident</span>
                  </h3>
                  <p className="text-xs text-slate-500 mb-4">
                    If multiple residents reported this same road pothole, flooded drainage culvert, or collapsed pole, consolidate this ticket into the primary dispatch case to prevent duplicate contractor dispatches.
                  </p>

                  <form onSubmit={handleMerge} className="space-y-4 text-xs">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 mb-1">
                        Target Primary Incident Ticket ID
                      </label>
                      <Input
                        placeholder="Paste Primary Ticket ID (e.g. 7f12a9...)"
                        value={mergeTargetId}
                        onChange={(e) => setMergeTargetId(e.target.value)}
                        required
                      />
                    </div>

                    <Button
                      type="submit"
                      size="sm"
                      className="bg-[#008751] hover:bg-[#00663C] text-white font-bold"
                    >
                      Merge & Transfer Citizen Upvotes →
                    </Button>
                  </form>
                </Card>
              </>
            ) : (
              <div className="py-24 text-center text-xs text-slate-400">
                Select a ticket from the left panel to inspect and moderate.
              </div>
            )}
          </div>
        </div>
      </div>
    </AgencyLayout>
  );
}
