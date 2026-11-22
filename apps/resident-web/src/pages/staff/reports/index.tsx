import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AgencyLayout } from '../../../components/AgencyLayout';
import { Button, Input, Card, Badge } from '@design-system/react';
import { api } from '../../../api/client';
import { getDistinctReportPhoto } from '../../../utils/reportImages';

export default function StaffReportsQueuePage() {
  const [reports, setReports] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [staffList, setStaffList] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [assignedFilter, setAssignedFilter] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.meta.getCategories().catch(() => ({ categories: [] })),
      api.users.listStaff().catch(() => ({ staff: [] })),
    ]).then(([catData, staffData]) => {
      setCategories(catData.categories || []);
      setStaffList(staffData.staff || []);
    });
  }, []);

  useEffect(() => {
    setLoading(true);
    api.reports
      .list({
        search: search || undefined,
        status: statusFilter || undefined,
        categoryId: categoryFilter || undefined,
        limit: 100,
      })
      .then((data) => setReports(data.items || []))
      .catch((err) => console.error('Failed to load reports', err))
      .finally(() => setLoading(false));
  }, [search, statusFilter, categoryFilter]);

  const filteredAndSorted = useMemo(() => {
    let list = [...reports];
    if (priorityFilter) {
      list = list.filter((r) => (r.severity || '').toUpperCase() === priorityFilter);
    }
    if (assignedFilter === 'UNASSIGNED') {
      list = list.filter((r) => !r.assignedStaffUserId && !r.assignedStaffName);
    } else if (assignedFilter) {
      list = list.filter(
        (r) => r.assignedStaffUserId === assignedFilter || r.assignedStaffName === assignedFilter
      );
    }
    list.sort((a, b) => {
      const ta = new Date(a.createdAt).getTime();
      const tb = new Date(b.createdAt).getTime();
      return sortOrder === 'newest' ? tb - ta : ta - tb;
    });
    return list;
  }, [reports, priorityFilter, assignedFilter, sortOrder]);

  const handleCopyId = (id: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(id).catch(() => {});
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const quickFilterTabs = [
    { label: 'All Reports', value: '' },
    { label: 'Submitted', value: 'SUBMITTED' },
    { label: 'Acknowledged', value: 'ACKNOWLEDGED' },
    { label: 'Needs Info', value: 'INFO_REQUESTED' },
    { label: 'Assigned', value: 'ASSIGNED' },
    { label: 'In Progress', value: 'IN_PROGRESS' },
    { label: 'Resolved', value: 'RESOLVED' },
    { label: 'Closed', value: 'CLOSED' },
  ];

  return (
    <AgencyLayout title="All Reports — Fix9ja Staff">
      <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs">
          <div>
            <h1 className="text-2xl font-black text-[#24352D] tracking-tight">All Reports</h1>
            <p className="text-xs text-[#66736D] mt-1">
              Search, filter, assign, and open any resident report to update its progress.
            </p>
          </div>
          <div className="text-xs text-[#24352D] font-semibold bg-[#EAF4EE] px-3.5 py-2 rounded-xl border border-[#147A52]/20">
            Showing <strong className="text-[#147A52]">{filteredAndSorted.length}</strong> reports
          </div>
        </div>

        {/* Status Tabs */}
        <div className="flex flex-wrap gap-2">
          {quickFilterTabs.map((tab) => (
            <button
              key={tab.value}
              onClick={() => setStatusFilter(tab.value)}
              className={`px-3.5 py-2 text-xs font-bold rounded-xl transition-colors ${
                statusFilter === tab.value
                  ? 'bg-[#147A52] text-white'
                  : 'bg-white text-[#24352D] hover:bg-[#EAF4EE] border border-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search & Filter Controls */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <Input
            placeholder="Search ID, title, area, description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            className="w-full px-3 py-2 text-xs text-[#24352D] bg-white border border-slate-300 rounded-xl font-medium"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            className="w-full px-3 py-2 text-xs text-[#24352D] bg-white border border-slate-300 rounded-xl font-medium"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
          >
            <option value="">All Priorities</option>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="CRITICAL">Critical</option>
          </select>

          <select
            className="w-full px-3 py-2 text-xs text-[#24352D] bg-white border border-slate-300 rounded-xl font-medium"
            value={assignedFilter}
            onChange={(e) => setAssignedFilter(e.target.value)}
          >
            <option value="">All Assigned Staff</option>
            <option value="UNASSIGNED">Unassigned Only</option>
            {staffList.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name || st.email}
              </option>
            ))}
          </select>

          <select
            className="w-full px-3 py-2 text-xs text-[#24352D] bg-white border border-slate-300 rounded-xl font-medium"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
          >
            <option value="newest">Sort: Newest First</option>
            <option value="oldest">Sort: Oldest First</option>
          </select>
        </div>

        {/* Reports Table */}
        <Card className="overflow-hidden bg-white border border-slate-200 shadow-2xs rounded-2xl">
          {loading ? (
            <div className="py-20 text-center text-xs text-[#66736D]">Loading reports...</div>
          ) : filteredAndSorted.length === 0 ? (
            <div className="py-20 text-center text-xs text-[#66736D]">
              No reports match your search or filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
                <thead className="bg-[#F6F8F7] text-[11px] font-bold text-[#66736D] uppercase tracking-wider">
                  <tr>
                    <th className="px-5 py-3.5">Report &amp; ID</th>
                    <th className="px-5 py-3.5">Category</th>
                    <th className="px-5 py-3.5">Location</th>
                    <th className="px-5 py-3.5">Priority</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5">Assigned Staff</th>
                    <th className="px-5 py-3.5">Submitted</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredAndSorted.map((r) => {
                    const thumb =
                      r.images && r.images.length > 0
                        ? r.images[0].url || r.images[0]
                        : getDistinctReportPhoto(r.categoryName, r.id || r.title);
                    return (
                      <tr key={r.id} className="hover:bg-[#EAF4EE]/40 transition-colors">
                        <td className="px-5 py-3.5 max-w-xs">
                          <div className="flex items-center space-x-3">
                            <img
                              src={thumb}
                              alt=""
                              className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0"
                            />
                            <div className="min-w-0">
                              <Link
                                href={`/staff/reports/${r.id}`}
                                className="font-bold text-[#24352D] hover:text-[#147A52] block truncate"
                              >
                                {r.title}
                              </Link>
                              <button
                                type="button"
                                onClick={() => handleCopyId(r.id)}
                                title="Click to copy Report ID"
                                className="text-[10px] font-mono bg-slate-100 hover:bg-[#EAF4EE] text-slate-600 hover:text-[#147A52] px-1.5 py-0.5 rounded mt-0.5"
                              >
                                {copiedId === r.id ? 'Copied!' : `#${r.id.slice(0, 8)}`}
                              </button>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-[#24352D]">
                          {r.categoryName || 'General'}
                        </td>
                        <td className="px-5 py-3.5 text-[#66736D]">
                          {r.publicArea || 'Nigeria'}
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge status={r.severity} />
                        </td>
                        <td className="px-5 py-3.5">
                          <Badge status={r.status} />
                        </td>
                        <td className="px-5 py-3.5 text-[#24352D] font-medium">
                          {r.assignedStaffName || 'Unassigned'}
                        </td>
                        <td className="px-5 py-3.5 text-[#66736D] whitespace-nowrap font-mono text-[11px]">
                          {new Date(r.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <Link href={`/staff/reports/${r.id}`}>
                            <Button
                              size="sm"
                              className="bg-[#147A52] hover:bg-[#0f6141] text-white text-xs font-bold"
                            >
                              Open Report →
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
    </AgencyLayout>
  );
}
