import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Layout } from '../components/Layout';
import { Button, Input, Card, Badge } from '@design-system/react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { Icon } from '../components/Icon';

export default function MyReportsPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const getCategoryPhoto = (name: string) => {
    const n = (name || '').toLowerCase();
    if (n.includes('road') || n.includes('pothole') || n.includes('traffic')) return '/images/awolowo-crater.jpg';
    if (n.includes('drain') || n.includes('flood') || n.includes('water')) return '/images/drainage.jpg';
    if (n.includes('waste') || n.includes('refuse') || n.includes('sanitation')) return '/images/waste-sanitation.jpg';
    if (n.includes('light') || n.includes('power') || n.includes('electric')) return '/images/streetlight.jpg';
    return '/images/fixed-road.jpg';
  };

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/auth/signin?redirect=/my-reports');
      return;
    }

    if (user) {
      setLoading(true);
      api.reports.list({
        reporterId: user.id,
        search: search || undefined,
        status: statusFilter || undefined,
        limit: 100
      })
        .then((data) => setReports(data.items || []))
        .catch((err) => console.error('Failed to load user reports', err))
        .finally(() => setLoading(false));
    }
  }, [user, isLoading, search, statusFilter, router]);

  const handleDeleteReport = async (reportId: string, title: string) => {
    if (!window.confirm(`Are you sure you want to delete "${title}"? This cannot be undone.`)) {
      return;
    }
    setDeletingId(reportId);
    try {
      await api.reports.delete(reportId);
      setReports((prev) => prev.filter((r) => r.id !== reportId));
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to delete report.');
    } finally {
      setDeletingId(null);
    }
  };

  if (isLoading || !user) {
    return (
      <Layout title="My Reports — Fix9ja">
        <div className="py-24 text-center text-xs text-slate-500 font-medium">Verifying credentials...</div>
      </Layout>
    );
  }

  return (
    <Layout title="My Infrastructure Reports — Fix9ja">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-6 border-b border-slate-200 mb-8 gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="p-2 rounded-xl bg-emerald-50 text-[#008751]"><Icon name="folder" className="w-4 h-4" /></span>
              <h1 className="text-2xl font-black text-[#0F172A] tracking-tight">
                My Infrastructure Reports
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Historical ledger of civic defect submissions lodged under your citizen account.
            </p>
          </div>

          <Link href="/report/new">
            <Button size="md" className="bg-[#008751] hover:bg-[#00663C] text-white font-bold shadow-sm">
              + File a Report
            </Button>
          </Link>
        </div>

        {/* Filter bar */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm mb-6 flex flex-col sm:flex-row gap-3">
          <div className="flex-1 flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200/90 focus-within:bg-white focus-within:border-[#008751] focus-within:ring-2 focus-within:ring-[#008751]/15 transition-all">
            <Icon name="search" className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              placeholder="Search your reports by title, area, or landmark..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-transparent border-0 p-0 text-xs sm:text-[13px] font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-0"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="text-slate-400 hover:text-slate-600 p-0.5 rounded-full cursor-pointer shrink-0"
                title="Clear search"
              >
                <Icon name="x" className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <div className="sm:w-56">
            <select
              className="w-full px-3 py-2 text-xs text-slate-900 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#008751] font-semibold"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="SUBMITTED">Submitted (New)</option>
              <option value="ACKNOWLEDGED">Acknowledged</option>
              <option value="ASSIGNED">Assigned</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="RESOLVED">Resolved</option>
            </select>
          </div>
        </div>

        {/* List Table */}
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-sm">
          {loading ? (
            <div className="py-20 text-center text-xs text-slate-400">Loading your reports...</div>
          ) : reports.length === 0 ? (
            <div className="py-20 text-center px-4">
              <h3 className="text-sm font-bold text-slate-800 mb-1">No reports located</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
                You haven't filed any reports matching this filter query.
              </p>
              <Link href="/report/new">
                <Button size="sm" className="bg-[#008751] text-white font-bold">File a Defect Report</Button>
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-left">
                <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-4">Reference & Title</th>
                    <th className="px-6 py-4">Category</th>
                    <th className="px-6 py-4">Community Landmark</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4">Date Filed</th>
                    <th className="px-6 py-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {reports.map((r) => (
                    <tr key={r.id} className="hover:bg-emerald-50/30 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center space-x-3">
                          <img
                            src={r.coverImage || getCategoryPhoto(r.categoryName)}
                            alt={r.title}
                            className="w-10 h-10 rounded-xl object-cover border border-slate-200 shrink-0"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = getCategoryPhoto(r.categoryName);
                            }}
                          />
                          <div className="min-w-0 max-w-xs">
                            <Link href={`/report/${r.id}`} className="font-bold text-slate-900 hover:text-[#008751] block truncate">
                              {r.title}
                            </Link>
                            <span className="text-[11px] text-slate-400 block truncate">
                              {r.description || r.publicArea || 'Community report'}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-600 font-semibold">{r.categoryName || 'General'}</td>
                      <td className="px-6 py-4 text-slate-500">{r.publicArea || 'Nigerian Community'}</td>
                      <td className="px-6 py-4">
                        <Badge status={r.status} />
                      </td>
                      <td className="px-6 py-4 text-slate-400 whitespace-nowrap font-mono text-[11px]">
                        {new Date(r.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <Link
                            href={`/report/${r.id}`}
                            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-slate-200 hover:border-[#008751] bg-white hover:bg-emerald-50/60 text-slate-700 hover:text-[#008751] text-xs font-bold transition-all shadow-2xs"
                          >
                            <span>Live Tracking</span>
                            <Icon name="arrowRight" className="w-3.5 h-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDeleteReport(r.id, r.title)}
                            disabled={deletingId === r.id}
                            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-red-200 hover:border-red-600 bg-red-50/70 hover:bg-red-600 text-red-600 hover:text-white text-xs font-bold transition-all shadow-2xs cursor-pointer disabled:opacity-50"
                            title="Delete report"
                          >
                            <Icon name="trash" className="w-3.5 h-3.5" />
                            <span>{deletingId === r.id ? 'Deleting...' : 'Delete'}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
