import React, { useEffect, useState } from 'react';
import { AgencyLayout } from '../../components/AgencyLayout';
import { Card, Badge, Button } from '@design-system/react';
import { api } from '../../api/client';
import { Icon } from '../../components/Icon';

export default function StaffAuditPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchLogs = () => {
    setLoading(true);
    api.meta
      .getAuditLogs({ limit: 100 })
      .then((data) => setLogs(data.logs || []))
      .catch((err) => console.error('Failed to load audit logs', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  return (
    <AgencyLayout title="System Audit Trail & Compliance — Fix9ja Staff">
      <div className="space-y-6 max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
          <div>
            <div className="flex items-center space-x-2">
              <span className="p-2 rounded-xl bg-emerald-50 text-[#008751]"><Icon name="fileText" className="w-4 h-4" /></span>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                Government Compliance &amp; Audit Trail
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Cryptographically timestamped immutable ledger tracking report creation, dispatch assignments, and lifecycle status changes.
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={fetchLogs}
            className="text-xs font-bold border-slate-300 hover:border-[#008751] hover:text-[#008751] inline-flex items-center space-x-1.5"
          >
            <Icon name="refresh" className="w-3.5 h-3.5" />
            <span>Refresh Ledger</span>
          </Button>
        </div>

        <Card className="overflow-hidden bg-white border border-slate-200 shadow-sm rounded-2xl">
          {loading ? (
            <div className="py-24 text-center text-xs text-slate-400">Loading audit log entries...</div>
          ) : logs.length === 0 ? (
            <div className="py-24 text-center text-xs text-slate-400">No audit events recorded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
                <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-4">Timestamp (UTC)</th>
                    <th className="px-6 py-4">Action Event</th>
                    <th className="px-6 py-4">Officer / Actor</th>
                    <th className="px-6 py-4">Target Entity ID</th>
                    <th className="px-6 py-4">State Payload</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-3.5 text-slate-500 whitespace-nowrap font-sans text-xs">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="px-6 py-3.5">
                        <Badge status={log.action} />
                      </td>
                      <td className="px-6 py-3.5 text-slate-800 font-sans text-xs font-bold">
                        {log.userName || log.userEmail || log.userId}
                      </td>
                      <td className="px-6 py-3.5 text-slate-500 truncate max-w-xs font-mono">
                        {log.targetId ? `#${log.targetId.slice(0, 8)}...` : '—'}
                      </td>
                      <td className="px-6 py-3.5 text-slate-600 truncate max-w-md font-mono text-[10px]">
                        {log.payload || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </AgencyLayout>
  );
}
