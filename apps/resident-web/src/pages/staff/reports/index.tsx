import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AgencyLayout } from '../../../components/AgencyLayout';
import { Button, Input, Card, Badge } from '@design-system/react';
import { api } from '../../../api/client';
import { getDistinctReportPhoto } from '../../../utils/reportImages';

export default function StaffReportsQueuePage() {
  const [reports, setReports] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [loading, setLoading] = useState(true);

  // Fallback photo helper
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

  useEffect(() => {
    Promise.all([
      api.meta.getCategories().catch(() => ({ categories: [] })),
      api.meta.getDepartments().catch(() => ({ departments: [] }))
    ]).then(([catData, deptData]) => {
      setCategories(catData.categories || []);
      setDepartments(deptData.departments || []);
    });
  }, []);

  useEffect(() => {
    setLoading(true);
    api.reports
      .list({
        search: search || undefined,
        status: statusFilter || undefined,
        categoryId: categoryFilter || undefined,
        departmentId: departmentFilter || undefined,
        limit: 100
      })
      .then((data) => setReports(data.items || []))
      .catch((err) => console.error('Failed to load queue', err))
      .finally(() => setLoading(false));
  }, [search, statusFilter, categoryFilter, departmentFilter]);

  const quickFilterTabs = [
    { label: 'All Incidents', value: '' },
    { label: 'Pending Review', value: 'SUBMITTED' },
    { label: 'Acknowledged', value: 'ACKNOWLEDGED' },
    { label: 'In Progress', value: 'IN_PROGRESS' },
    { label: 'Resolved', value: 'RESOLVED' }
  ];

  return (
    <AgencyLayout title="Defect Operations Queue — Fix9ja Staff">
      <div className="space-y-6 max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
        {/* Header with Title and Metadata */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div>
            <div className="flex items-center space-x-2">
              <span className="p-1.5 rounded-lg bg-emerald-50 text-[#008751] font-bold text-sm">📥</span>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                Defect Operations Queue
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Active civic tickets awaiting triage, engineering inspection, or dispatch closure across all communities.
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <div className="text-xs text-slate-500 font-mono bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
              Active Items: <strong className="text-slate-900">{reports.length}</strong>
            </div>
          </div>
        </div>

        {/* Quick Filter Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
          {quickFilterTabs.map((tab) => (
            <button
              key={tab.value}
              onClick={() => setStatusFilter(tab.value)}
              className={`px-4 py-2 text-xs font-bold rounded-xl transition-all ${
                statusFilter === tab.value
                  ? 'bg-[#008751] text-white shadow-md shadow-[#008751]/20'
                  : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Filter Controls Bar */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-4 gap-3">
          <Input
            placeholder="Search title, ref, or street..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

          <select
            className="w-full px-3 py-2 text-xs text-slate-800 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#008751]"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">All Statuses</option>
            <option value="SUBMITTED">Submitted (New)</option>
            <option value="ACKNOWLEDGED">Acknowledged</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="RESOLVED">Resolved</option>
            <option value="CLOSED">Closed</option>
          </select>

          <select
            className="w-full px-3 py-2 text-xs text-slate-800 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#008751]"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>

          <select
            className="w-full px-3 py-2 text-xs text-slate-800 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#008751]"
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        </div>

        {/* Queue Table */}
        <Card className="overflow-hidden bg-white border border-slate-200 shadow-sm rounded-2xl">
          {loading ? (
            <div className="py-24 text-center text-xs text-slate-400">Loading operations queue...</div>
          ) : reports.length === 0 ? (
            <div className="py-24 text-center text-slate-400 text-xs">
              No tickets found matching the specified filter criteria.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
                <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-4">Evidence & Defect Title</th>
                    <th className="px-6 py-4">Category</th>
                    <th className="px-6 py-4">Department</th>
                    <th className="px-6 py-4">Severity</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Date Logged</th>
                    <th className="px-6 py-4 text-right">Case File</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {reports.map((r) => {
                    const thumb =
                      r.images && r.images.length > 0
                        ? r.images[0].url || r.images[0]
                        : getDistinctReportPhoto(r.categoryName, r.id || r.title);
                    return (
                      <tr key={r.id} className="hover:bg-emerald-50/30 transition-colors">
                        <td className="px-6 py-4 max-w-sm">
                          <div className="flex items-center space-x-3">
                            <img
                              src={thumb}
                              alt=""
                              className="w-11 h-11 rounded-xl object-cover border border-slate-200 shrink-0 shadow-xs"
                              onError={(e) => {
                                (e.target as HTMLImageElement).src = '/images/fixed-road.jpg';
                              }}
                            />
                            <div className="min-w-0">
                              <Link
                                href={`/staff/reports/${r.id}`}
                                className="font-bold text-slate-900 hover:text-[#008751] block truncate text-xs"
                              >
                                {r.title}
                              </Link>
                              <div className="flex items-center space-x-2 text-[10px] text-slate-400 mt-0.5">
                                <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">
                                  #{r.id.slice(0, 6)}
                                </span>
                                <span>&bull;</span>
                                <span className="truncate">{r.publicArea || 'Nigerian Community'}</span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-slate-700 font-semibold">{r.categoryName || 'General'}</td>
                        <td className="px-6 py-4 text-slate-500">
                          <span className="bg-slate-100 px-2 py-1 rounded text-[11px] font-medium text-slate-700">
                            {r.departmentName || 'LGA Works'}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <Badge status={r.severity} />
                        </td>
                        <td className="px-6 py-4">
                          <Badge status={r.status} />
                        </td>
                        <td className="px-6 py-4 text-slate-400 whitespace-nowrap font-mono text-[11px]">
                          {new Date(r.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <Link href={`/staff/reports/${r.id}`}>
                            <Button
                              size="sm"
                              className="bg-[#008751] hover:bg-[#00663C] text-white text-xs font-bold shadow-sm"
                            >
                              Manage Case →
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
