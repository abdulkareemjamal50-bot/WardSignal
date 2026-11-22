import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AgencyLayout } from '../../components/AgencyLayout';
import { Card, Badge } from '@design-system/react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { StaffPinpointMap } from '../../components/StaffPinpointMap';
import { Icon } from '../../components/Icon';
import { getDistinctReportPhoto } from '../../utils/reportImages';
import {
  AnimatedNumber,
  AnimatedDonutChart,
  AnimatedColumnChart,
} from '../../components/AnimatedCharts';

type DashboardFilter =
  | 'all'
  | 'new'
  | 'needs_review'
  | 'mine'
  | 'in_progress'
  | 'info_requested'
  | 'resolved'
  | 'reopened';

export default function StaffDashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<any | null>(null);
  const [reports, setReports] = useState<any[]>([]);
  const [selectedPinReport, setSelectedPinReport] = useState<any | null>(null);
  const [activeFilter, setActiveFilter] = useState<DashboardFilter>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = async () => {
    try {
      setError('');
      const [statsData, repData] = await Promise.all([
        api.meta.getStats().catch(() => ({ stats: null })),
        api.reports.list({ limit: 100 }),
      ]);
      setStats(statsData.stats);
      const items = repData.items || [];
      setReports(items);
      if (items.length > 0 && !selectedPinReport) {
        setSelectedPinReport(items[0]);
      }
    } catch {
      setError('Unable to load reports right now. Please refresh.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCopyId = (id: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(id).catch(() => {});
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const isAssignedToMe = (r: any) =>
    r.assignedStaffUserId === user?.id ||
    (r.assignedStaffName && user?.name && r.assignedStaffName === user.name);

  const counts = useMemo(() => {
    const newReports = reports.filter((r) => r.status === 'SUBMITTED').length;
    const needsReview = reports.filter((r) =>
      ['SUBMITTED', 'UNDER_REVIEW'].includes(r.status)
    ).length;
    const mine = reports.filter(isAssignedToMe).length;
    const inProgress = reports.filter((r) =>
      ['ASSIGNED', 'IN_PROGRESS'].includes(r.status)
    ).length;
    const infoRequested = reports.filter((r) => r.status === 'INFO_REQUESTED').length;
    const resolved = reports.filter((r) =>
      ['RESOLVED', 'CLOSED'].includes(r.status)
    ).length;
    const reopened = reports.filter((r) => r.status === 'REOPENED').length;
    return {
      newReports,
      needsReview,
      mine,
      inProgress,
      infoRequested,
      resolved,
      reopened,
    };
  }, [reports, user]);

  const filteredReports = useMemo(() => {
    switch (activeFilter) {
      case 'new':
        return reports.filter((r) => r.status === 'SUBMITTED');
      case 'needs_review':
        return reports.filter((r) =>
          ['SUBMITTED', 'UNDER_REVIEW'].includes(r.status)
        );
      case 'mine':
        return reports.filter(isAssignedToMe);
      case 'in_progress':
        return reports.filter((r) =>
          ['ASSIGNED', 'IN_PROGRESS'].includes(r.status)
        );
      case 'info_requested':
        return reports.filter((r) => r.status === 'INFO_REQUESTED');
      case 'resolved':
        return reports.filter((r) => ['RESOLVED', 'CLOSED'].includes(r.status));
      case 'reopened':
        return reports.filter((r) => r.status === 'REOPENED');
      default:
        return reports;
    }
  }, [reports, activeFilter, user]);

  const myAssignedReports = useMemo(
    () => reports.filter(isAssignedToMe).slice(0, 5),
    [reports, user]
  );

  const awaitingInfoReports = useMemo(
    () => reports.filter((r) => r.status === 'INFO_REQUESTED').slice(0, 5),
    [reports]
  );

  const summaryCards: {
    id: DashboardFilter;
    label: string;
    value: number;
    hint: string;
  }[] = [
    { id: 'new', label: 'New Reports', value: counts.newReports, hint: 'Just submitted' },
    { id: 'needs_review', label: 'Needs Review', value: counts.needsReview, hint: 'Ready to check' },
    { id: 'mine', label: 'Assigned to Me', value: counts.mine, hint: 'Your workload' },
    { id: 'in_progress', label: 'In Progress', value: counts.inProgress, hint: 'Work underway' },
    { id: 'info_requested', label: 'Awaiting Information', value: counts.infoRequested, hint: 'Waiting on resident' },
    { id: 'resolved', label: 'Resolved', value: counts.resolved, hint: 'Marked resolved' },
    { id: 'reopened', label: 'Reopened', value: counts.reopened, hint: 'Needs attention' },
  ];

  return (
    <AgencyLayout title="Staff Dashboard — Fix9ja">
      <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
        {/* 1. Welcome & "What needs my attention?" */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#EAF4EE] text-[#147A52] text-xs font-bold mb-2">
              <span>Welcome, {user?.name || 'Staff Member'}</span>
            </div>
            <h1 className="text-2xl font-extrabold text-[#24352D] tracking-tight">
              What needs my attention?
            </h1>
            <p className="text-xs sm:text-sm text-[#66736D] mt-1">
              Review new reports, verify details, assign work, post updates to residents, and close resolved issues.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setActiveFilter('all')}
              className="h-10 px-4 rounded-xl bg-white hover:bg-[#EAF4EE] text-[#147A52] border border-[#147A52]/30 text-xs font-bold whitespace-nowrap"
            >
              Show All ({reports.length})
            </button>
            <Link
              href="/staff/reports"
              className="h-10 px-4 rounded-xl bg-[#147A52] hover:bg-[#0f6141] text-white text-xs font-bold inline-flex items-center justify-center whitespace-nowrap"
            >
              Open All Reports →
            </Link>
          </div>
        </div>

        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold">
            {error}
          </div>
        )}

        {/* 2. Clickable Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
          {summaryCards.map((card) => {
            const isSelected = activeFilter === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setActiveFilter(isSelected ? 'all' : card.id)}
                className={`text-left p-4 rounded-2xl border transition-all ${
                  isSelected
                    ? 'bg-[#147A52] text-white border-[#147A52] shadow-sm'
                    : 'bg-white text-[#24352D] border-slate-200 hover:border-[#147A52]/40'
                }`}
              >
                <div
                  className={`text-[11px] font-bold ${
                    isSelected ? 'text-emerald-100' : 'text-[#66736D]'
                  }`}
                >
                  {card.label}
                </div>
                <div className="text-2xl font-black mt-1 font-mono">
                  <AnimatedNumber value={card.value} />
                </div>
                <div
                  className={`text-[10px] mt-1 ${
                    isSelected ? 'text-emerald-100/90' : 'text-[#66736D]'
                  }`}
                >
                  {card.hint}
                </div>
              </button>
            );
          })}
        </div>

        {/* 3. Recent Reports Table */}
        <Card className="bg-white border border-slate-200 shadow-2xs overflow-hidden rounded-2xl">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold text-[#24352D]">
                Recent Reports ({filteredReports.length})
              </h2>
              <p className="text-xs text-[#66736D]">
                Click any report to review details, assign staff, or update status.
              </p>
            </div>
            {activeFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setActiveFilter('all')}
                className="text-xs font-bold text-[#147A52] hover:underline self-start sm:self-auto"
              >
                Clear filter
              </button>
            )}
          </div>

          {loading ? (
            <div className="py-12 text-center text-xs text-[#66736D]">Loading reports...</div>
          ) : filteredReports.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#66736D]">
              No reports in this category right now.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
                <thead className="bg-[#F6F8F7] text-[11px] font-bold text-[#66736D] uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3">Report ID &amp; Title</th>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-5 py-3">Location</th>
                    <th className="px-5 py-3">Priority</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Assigned Staff</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredReports.slice(0, 15).map((r) => (
                    <tr key={r.id} className="hover:bg-[#EAF4EE]/40 transition-colors">
                      <td className="px-5 py-3 max-w-xs">
                        <Link
                          href={`/staff/reports/${r.id}`}
                          className="font-bold text-[#24352D] hover:text-[#147A52] block truncate"
                        >
                          {r.title}
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleCopyId(r.id)}
                          className="text-[10px] font-mono bg-slate-100 hover:bg-[#EAF4EE] text-slate-600 px-1.5 py-0.5 rounded mt-0.5"
                        >
                          {copiedId === r.id ? 'Copied!' : `#${r.id.slice(0, 8)}`}
                        </button>
                      </td>
                      <td className="px-5 py-3 text-[#24352D] font-medium">
                        {r.categoryName || 'General'}
                      </td>
                      <td className="px-5 py-3 text-[#66736D]">
                        {r.publicArea || 'Nigeria'}
                      </td>
                      <td className="px-5 py-3">
                        <Badge status={r.severity} />
                      </td>
                      <td className="px-5 py-3">
                        <Badge status={r.status} />
                      </td>
                      <td className="px-5 py-3 text-[#66736D] font-mono text-[11px] whitespace-nowrap">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-5 py-3 text-[#24352D] font-medium">
                        {r.assignedStaffName || 'Unassigned'}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedPinReport(r)}
                            className="h-8 px-2.5 rounded-lg bg-white border border-[#147A52]/30 text-[#147A52] text-[11px] font-bold hover:bg-[#EAF4EE]"
                          >
                            Map
                          </button>
                          <Link
                            href={`/staff/reports/${r.id}`}
                            className="h-8 px-3 rounded-lg bg-[#147A52] hover:bg-[#0f6141] text-white text-[11px] font-bold inline-flex items-center"
                          >
                            Open →
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        {/* 4. My Assigned Reports & 5. Reports Awaiting Information */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-5 bg-white border border-slate-200 rounded-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h2 className="text-sm font-extrabold text-[#24352D]">
                My Assigned Reports ({counts.mine})
              </h2>
              <button
                type="button"
                onClick={() => setActiveFilter('mine')}
                className="text-xs font-bold text-[#147A52] hover:underline"
              >
                Filter Table
              </button>
            </div>
            {myAssignedReports.length === 0 ? (
              <p className="text-xs text-[#66736D] py-4">No reports assigned to you yet.</p>
            ) : (
              <div className="space-y-2">
                {myAssignedReports.map((r) => (
                  <Link
                    key={r.id}
                    href={`/staff/reports/${r.id}`}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#F6F8F7] hover:bg-[#EAF4EE] border border-slate-200 text-xs transition-colors"
                  >
                    <div className="min-w-0 pr-3">
                      <div className="font-bold text-[#24352D] truncate">{r.title}</div>
                      <div className="text-[11px] text-[#66736D] truncate">
                        {r.publicArea || 'Nigeria'} &bull; {r.categoryName}
                      </div>
                    </div>
                    <Badge status={r.status} />
                  </Link>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5 bg-white border border-slate-200 rounded-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h2 className="text-sm font-extrabold text-[#24352D]">
                Reports Awaiting Information ({counts.infoRequested})
              </h2>
              <button
                type="button"
                onClick={() => setActiveFilter('info_requested')}
                className="text-xs font-bold text-[#147A52] hover:underline"
              >
                Filter Table
              </button>
            </div>
            {awaitingInfoReports.length === 0 ? (
              <p className="text-xs text-[#66736D] py-4">
                No reports are currently waiting on resident information.
              </p>
            ) : (
              <div className="space-y-2">
                {awaitingInfoReports.map((r) => (
                  <Link
                    key={r.id}
                    href={`/staff/reports/${r.id}`}
                    className="flex items-center justify-between p-3 rounded-xl bg-[#F6F8F7] hover:bg-[#EAF4EE] border border-slate-200 text-xs transition-colors"
                  >
                    <div className="min-w-0 pr-3">
                      <div className="font-bold text-[#24352D] truncate">{r.title}</div>
                      <div className="text-[11px] text-[#66736D] truncate">
                        {r.publicArea || 'Nigeria'} &bull; Waiting for resident reply
                      </div>
                    </div>
                    <Badge status={r.status} />
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* 6. Simple Report Charts & 7. Reported Locations Map */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <AnimatedDonutChart
            pending={counts.newReports + counts.infoRequested}
            inProgress={counts.inProgress}
            resolved={counts.resolved}
            title="Reports by Status"
          />
          <AnimatedColumnChart
            title="Reports by Category"
            subtitle="Active reports grouped by infrastructure category"
            items={
              stats?.byCategory && stats.byCategory.length > 0
                ? stats.byCategory.map((c: any) => ({
                    label: c.categoryName,
                    value: c.count,
                    sublabel: 'Reports',
                    color: 'bg-gradient-to-t from-[#147A52] to-emerald-400',
                  }))
                : [
                    { label: 'Roads', value: 0, sublabel: 'Reports' },
                    { label: 'Drainage', value: 0, sublabel: 'Reports' },
                  ]
            }
          />
        </div>

        <StaffPinpointMap
          reports={filteredReports}
          selectedReport={selectedPinReport}
          onSelectReport={(rep) => setSelectedPinReport(rep)}
          getCategoryPhoto={(name?: string) => getDistinctReportPhoto(name, name)}
        />
      </div>
    </AgencyLayout>
  );
}
