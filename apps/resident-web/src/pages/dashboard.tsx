import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Layout } from '../components/Layout';
import { Button, Card, Badge } from '@design-system/react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { Icon } from '../components/Icon';

export default function ResidentDashboard() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const [reports, setReports] = useState<any[]>([]);
  const [loadingReports, setLoadingReports] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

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

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/auth/signin?redirect=/dashboard');
      return;
    }

    if (user) {
      api.reports.list({ reporterId: user.id, limit: 12 })
        .then((data) => {
          setReports(data.items || []);
        })
        .catch((err) => {
          console.error('Failed to load user reports', err);
        })
        .finally(() => {
          setLoadingReports(false);
        });
    }
  }, [user, isLoading, router]);

  if (isLoading || !user) {
    return (
      <Layout title="Dashboard — Fix9ja">
        <div className="py-24 text-center text-xs text-slate-500 font-medium">Verifying citizen credentials...</div>
      </Layout>
    );
  }

  const counts = {
    total: reports.length,
    inProgress: reports.filter((r) => ['SUBMITTED', 'ACKNOWLEDGED', 'ASSIGNED', 'IN_PROGRESS'].includes(r.status)).length,
    resolved: reports.filter((r) => r.status === 'RESOLVED' || r.status === 'CLOSED').length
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
    <Layout title="Resident Civic Dashboard — Fix9ja">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {(router.query.error === 'unauthorized_agency_route' || router.query.error === 'unauthorized_staff_route') && (
          <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center justify-between shadow-xs">
            <div className="flex items-center space-x-3">
              <span className="p-2 rounded-xl bg-amber-100 text-amber-800"><Icon name="lock" className="w-4 h-4" /></span>
              <div>
                <strong className="block text-amber-950">Restricted Government Agency Area</strong>
                Your account has citizen clearance. Access to the Local Agency Operations &amp; Admin Dashboard is restricted to commissioned officers and administrators.
              </div>
            </div>
            <button
              onClick={() => router.replace('/dashboard', undefined, { shallow: true })}
              className="text-amber-700 hover:text-amber-950 font-bold px-2 py-1"
            >
              <Icon name="x" className="w-4 h-4" />
            </button>
          </div>
        )}

        {['STAFF', 'SUPERVISOR', 'MODERATOR'].includes(user.role) && (
          <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-[#008751] text-xs font-bold flex items-center justify-between shadow-xs">
            <div className="flex items-center space-x-3">
              <span className="p-2 rounded-xl bg-emerald-100 text-[#008751]"><Icon name="landmark" className="w-4 h-4" /></span>
              <div>
                <strong className="block text-emerald-950 font-black">Staff Account Signed In ({user.role})</strong>
                You are commissioned for field inspection and council operations.
              </div>
            </div>
            <Link href="/staff/dashboard">
              <Button size="sm" className="bg-[#008751] hover:bg-[#00663C] text-white font-bold">
                Open Staff Workspace →
              </Button>
            </Link>
          </div>
        )}
        {/* Welcome bar with Nigerian flag accent */}
        <div className="bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#008751] rounded-2xl p-6 sm:p-8 text-white shadow-xl mb-8 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-sm text-[11px] font-bold tracking-wider text-emerald-300 border border-white/20">
              <span className="w-2 h-2 rounded-full bg-[#00C853]"></span>
              <span>VERIFIED NIGERIAN CITIZEN &bull; FIX9JA CIVIC NETWORK</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Community Civic Command
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm">
              Logged in as <strong className="text-white">{user.name || user.email}</strong>. Track your submitted community infrastructure cases and agency dispatches.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link href="/report/new">
              <Button size="md" className="bg-[#008751] hover:bg-[#00663C] text-white font-bold shadow-lg border border-emerald-400/30">
                + Report New Issue
              </Button>
            </Link>
            <Link href="/explore">
              <Button size="md" variant="outline" className="bg-white/10 hover:bg-white/20 text-white border-white/30 backdrop-blur-sm font-semibold inline-flex items-center space-x-1.5">
                <Icon name="map" className="w-4 h-4" />
                <span>Explore Community Map</span>
              </Button>
            </Link>
          </div>
        </div>

        {/* Metrics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 mb-10">
          <Card className="p-5 bg-white border border-slate-200/80 shadow-sm rounded-2xl">
            <div className="flex justify-between items-start">
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Total Cases Filed
                </div>
                <div className="text-3xl font-black text-slate-900 mt-2 font-mono">
                  {counts.total}
                </div>
              </div>
              <span className="p-2.5 rounded-xl bg-slate-100 text-slate-600"><Icon name="fileText" className="w-5 h-5" /></span>
            </div>
            <div className="text-[11px] text-slate-400 mt-2 pt-2 border-t border-slate-100">
              Submitted to local LGA desk
            </div>
          </Card>

          <Card className="p-5 bg-white border border-slate-200/80 shadow-sm rounded-2xl">
            <div className="flex justify-between items-start">
              <div>
                <div className="text-[11px] font-bold text-amber-600 uppercase tracking-wider">
                  Active / Under Review
                </div>
                <div className="text-3xl font-black text-amber-600 mt-2 font-mono">
                  {counts.inProgress}
                </div>
              </div>
              <span className="p-2.5 rounded-xl bg-amber-50 text-amber-600"><Icon name="clock" className="w-5 h-5" /></span>
            </div>
            <div className="text-[11px] text-slate-400 mt-2 pt-2 border-t border-slate-100">
              Inspection crew dispatched
            </div>
          </Card>

          <Card className="p-5 bg-white border border-slate-200/80 shadow-sm rounded-2xl">
            <div className="flex justify-between items-start">
              <div>
                <div className="text-[11px] font-bold text-[#008751] uppercase tracking-wider">
                  Repaired & Resolved
                </div>
                <div className="text-3xl font-black text-[#008751] mt-2 font-mono">
                  {counts.resolved}
                </div>
              </div>
              <span className="p-2.5 rounded-xl bg-emerald-50 text-[#008751]"><Icon name="checkCircle" className="w-5 h-5" /></span>
            </div>
            <div className="text-[11px] text-slate-400 mt-2 pt-2 border-t border-slate-100">
              Community verified repairs
            </div>
          </Card>
        </div>

        {/* Reports Table */}
        <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-sm">
          <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/70">
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#008751]"></span>
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Your Submitted Cases ({counts.total})
              </h2>
            </div>
            <Link href="/my-reports" className="text-xs font-bold text-[#008751] hover:underline flex items-center space-x-1">
              <span>View Full History</span>
              <span>→</span>
            </Link>
          </div>

          {loadingReports ? (
            <div className="py-16 text-center text-xs text-slate-400">Loading cases...</div>
          ) : reports.length === 0 ? (
            <div className="py-20 text-center px-4">
              <div className="w-14 h-14 rounded-full bg-emerald-50 text-[#008751] flex items-center justify-center mx-auto mb-3 border border-emerald-200">
                <Icon name="sparkle" className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-900 mb-1">No infrastructure reports filed yet</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mb-5 leading-relaxed">
                Notice a hazardous pothole, flooded drainage culvert, collapsed power line, or broken streetlight? Lodge it now to trigger rapid agency dispatch.
              </p>
              <Link href="/report/new">
                <Button size="md" className="bg-[#008751] hover:bg-[#00663C] text-white font-bold">
                  File Your First Report →
                </Button>
              </Link>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-100 text-left">
                <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-3.5">Defect Title & Location</th>
                    <th className="px-6 py-3.5">Category</th>
                    <th className="px-6 py-3.5">Severity</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5">Date Filed</th>
                    <th className="px-6 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {reports.map((r) => (
                    <tr key={r.id} className="hover:bg-emerald-50/30 transition-colors">
                      <td className="px-6 py-4 font-bold text-slate-900 max-w-xs">
                        <div className="flex items-center space-x-3">
                          <img
                            src={r.coverImage || getCategoryPhoto(r.categoryName)}
                            alt={r.title}
                            className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = getCategoryPhoto(r.categoryName);
                            }}
                          />
                          <div className="min-w-0">
                            <Link href={`/report/${r.id}`} className="hover:text-[#008751] block truncate">
                              {r.title}
                            </Link>
                            <span className="text-[11px] text-slate-400 flex items-center space-x-1 truncate font-normal">
                              <Icon name="pin" className="w-3 h-3 text-[#008751] shrink-0" />
                              <span className="truncate">{r.publicArea || 'Nigerian Community'}</span>
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-600 font-semibold">{r.categoryName || 'General Defect'}</td>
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
