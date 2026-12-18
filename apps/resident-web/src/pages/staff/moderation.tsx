import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AgencyLayout } from '../../components/AgencyLayout';
import { Button, Card, Badge } from '@design-system/react';
import { api } from '../../api/client';
import { Icon } from '../../components/Icon';

export default function StaffModerationPage() {
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedReport, setSelectedReport] = useState<any | null>(null);
  const [sameAreaReports, setSameAreaReports] = useState<any[]>([]);
  const [actionSuccess, setActionSuccess] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [flags, setFlags] = useState<any[]>([]);
  const [loadingFlags, setLoadingFlags] = useState(true);

  const loadFlags = async () => {
    try {
      setLoadingFlags(true);
      const data = await api.reports.getModerationFlags('OPEN');
      setFlags(data.flags || []);
    } catch {
      setFlags([]);
    } finally {
      setLoadingFlags(false);
    }
  };

  const loadReports = async () => {
    try {
      setLoading(true);
      const data = await api.reports.list({ limit: 60 });
      const items = data.items || [];
      setReports(items);
      if (items.length > 0) {
        const current = selectedReport
          ? items.find((i: any) => i.id === selectedReport.id) || items[0]
          : items[0];
        setSelectedReport(current);
      }
    } catch (err) {
      console.error('Failed to load area incident reports', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
    loadFlags();
  }, []);

  const handleWarnFlaggedUser = async (flag: any) => {
    if (!flag.targetUserId) {
      alert('No registered user account is linked to this item.');
      return;
    }
    const reason = window.prompt(
      `Send an official warning & email to ${flag.targetUserName || flag.targetUserEmail || 'this user'}:`,
      `Official Moderation Caution (${flag.category.replace('_', ' ')}): ${flag.reason}`
    );
    if (reason === null) return;
    try {
      const res = await api.users.warnUser(flag.targetUserId, {
        category: flag.category,
        reason: reason.trim() || undefined,
        reportId: flag.reportId,
        commentId: flag.commentId || undefined,
      });
      await api.reports.resolveModerationFlag(flag.id, {
        status: 'RESOLVED',
        reviewNote: 'Admin sent official warning & email',
      });
      setActionSuccess(res?.message || 'Official warning sent to user (in-app & email).');
      await loadFlags();
      setTimeout(() => setActionSuccess(''), 5000);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to send warning');
    }
  };

  const handleDeleteFlaggedContent = async (flag: any) => {
    const label = flag.commentId ? 'comment' : 'post';
    if (!window.confirm(`Permanently delete this flagged ${label}?`)) return;
    try {
      if (flag.commentId) {
        await api.reports.deleteComment(flag.reportId, flag.commentId);
      } else {
        await api.reports.delete(flag.reportId);
      }
      await api.reports.resolveModerationFlag(flag.id, {
        status: 'RESOLVED',
        reviewNote: `Admin deleted flagged ${label}`,
      });
      setActionSuccess(`Flagged ${label} deleted and case resolved.`);
      await Promise.all([loadFlags(), loadReports()]);
      setTimeout(() => setActionSuccess(''), 5000);
    } catch (err: any) {
      alert(err.response?.data?.error || `Failed to delete ${label}`);
    }
  };

  const handleDismissFlag = async (flagId: string) => {
    try {
      await api.reports.resolveModerationFlag(flagId, { status: 'DISMISSED' });
      setActionSuccess('Moderation flag dismissed.');
      await loadFlags();
      setTimeout(() => setActionSuccess(''), 4000);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to dismiss flag');
    }
  };

  useEffect(() => {
    if (!selectedReport) {
      setSameAreaReports([]);
      return;
    }
    api.reports
      .checkArea({
        categoryId: selectedReport.categoryId,
        publicArea: selectedReport.publicArea,
        title: selectedReport.title,
        latitude: selectedReport.latitude,
        longitude: selectedReport.longitude
      })
      .then((res) => {
        const others = (res.matches || []).filter((m: any) => m.id !== selectedReport.id);
        setSameAreaReports(others);
      })
      .catch(() => setSameAreaReports([]));
  }, [selectedReport]);

  const handleUpdateWorkStatus = async (status: string, note: string) => {
    if (!selectedReport) return;
    setUpdatingStatus(true);
    try {
      await api.reports.updateStatus(selectedReport.id, { status, note });
      setActionSuccess(
        `Area incident status updated to ${status}. Residents reporting in ${
          selectedReport.publicArea || 'this area'
        } will now see this live work status.`
      );
      await loadReports();
      setTimeout(() => setActionSuccess(''), 5000);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to update status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const isWorkBegun = selectedReport && ['ASSIGNED', 'IN_PROGRESS'].includes(selectedReport.status);
  const isResolved = selectedReport && ['RESOLVED', 'CLOSED'].includes(selectedReport.status);

  return (
    <AgencyLayout title="Moderation & Same-Area Incidents — Fix9ja Admin" adminOnly={true}>
      <div className="space-y-6 max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
          <div>
            <div className="flex items-center space-x-2">
              <div className="p-2 rounded-xl bg-emerald-50 text-[#008751]">
                <Icon name="layers" className="w-5 h-5" />
              </div>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                Same-Area Incident Detection &amp; Work Status Broadcast
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              When residents attempt to report an incident in the same area, Fix9ja automatically notifies them that it has already been reported and displays whether field work has begun.
            </p>
          </div>

          {actionSuccess && (
            <div className="text-xs bg-emerald-50 text-[#008751] border border-emerald-200 px-3.5 py-2 rounded-xl font-bold flex items-center space-x-1.5 shadow-sm">
              <Icon name="checkCircle" className="w-4 h-4 shrink-0" />
              <span>{actionSuccess}</span>
            </div>
          )}
        </div>

        {/* Admin-Only Reported Hate Speech, Fraud & Abuse Queue */}
        <Card className="p-5 bg-white border border-amber-200/80 shadow-sm rounded-2xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-black text-slate-900">
                Reported Hate Speech, Fraud &amp; Abuse ({flags.length} Open)
              </h2>
              <p className="text-xs text-slate-500">
                Admin-only moderation queue for user-flagged posts and comments. Warnings send both an in-app notification and an email to the user&apos;s registered address.
              </p>
            </div>
            <button
              type="button"
              onClick={loadFlags}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Refresh Queue
            </button>
          </div>

          {loadingFlags ? (
            <div className="py-6 text-center text-xs text-slate-400">Loading flagged content...</div>
          ) : flags.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              No open moderation flags right now.
            </div>
          ) : (
            <div className="space-y-3">
              {flags.map((f) => (
                <div
                  key={f.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                        {String(f.category || 'OTHER').replace('_', ' ')}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 font-bold text-[10px]">
                        {f.commentId ? 'COMMENT' : 'POST'}
                      </span>
                      <span className="font-bold text-slate-900 truncate">
                        {f.reportTitle || `Report #${String(f.reportId).slice(0, 8)}`}
                      </span>
                    </div>
                    {f.commentContent && (
                      <p className="text-slate-800 bg-white p-2 rounded-lg border border-slate-200 italic">
                        &ldquo;{f.commentContent}&rdquo;
                      </p>
                    )}
                    <p className="text-slate-600">
                      <strong>Reason:</strong> {f.reason}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Reported by <strong>{f.reportedByName}</strong>
                      {f.targetUserName ? (
                        <>
                          {' '}• Target user: <strong>{f.targetUserName}</strong> ({f.targetUserEmail || 'no email'})
                        </>
                      ) : null}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {f.targetUserId && (
                      <button
                        type="button"
                        onClick={() => handleWarnFlaggedUser(f)}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] cursor-pointer"
                      >
                        Warn &amp; Email User
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteFlaggedContent(f)}
                      className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-[11px] cursor-pointer"
                    >
                      Delete {f.commentId ? 'Comment' : 'Post'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDismissFlag(f.id)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-[11px] cursor-pointer"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* 2-Column Console */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Area Incident Queue */}
          <Card className="lg:col-span-1 p-4 bg-white border border-slate-200 shadow-sm rounded-2xl flex flex-col h-[680px]">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Reported Locations ({reports.length})
              </span>
              <span className="text-[10px] text-slate-400 font-mono">Select to inspect</span>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 mt-2 space-y-1">
              {loading ? (
                <div className="py-12 text-center text-xs text-slate-400">Loading area incidents...</div>
              ) : (
                reports.map((r) => {
                  const isSelected = selectedReport?.id === r.id;
                  const workStarted = ['ASSIGNED', 'IN_PROGRESS'].includes(r.status);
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
                        <span className="font-bold text-slate-900 text-xs truncate max-w-[165px]">
                          {r.title}
                        </span>
                        <Badge status={r.status} />
                      </div>
                      <div className="flex items-center justify-between text-[10px] text-slate-500">
                        <span className="truncate max-w-[140px] inline-flex items-center space-x-1">
                          <Icon name="pin" className="w-2.5 h-2.5 text-[#008751] shrink-0" />
                          <span className="truncate">{r.publicArea || 'Nigerian Community'}</span>
                        </span>
                        <span className={workStarted ? 'text-[#008751] font-bold inline-flex items-center space-x-1' : 'text-slate-400'}>
                          {workStarted ? (
                            <>
                              <Icon name="wrench" className="w-2.5 h-2.5" />
                              <span>Work Begun</span>
                            </>
                          ) : (
                            'Logged'
                          )}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </Card>

          {/* Right: Live Citizen Notification Preview & Work Status Control */}
          <div className="lg:col-span-2 space-y-6">
            {selectedReport ? (
              <>
                <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl">
                  <div className="flex flex-wrap justify-between items-center gap-2 pb-4 border-b border-slate-100 mb-4">
                    <div>
                      <span className="text-[10px] font-mono text-slate-400 uppercase">INCIDENT ID:</span>
                      <span className="font-mono font-bold text-xs text-slate-800 ml-1">
                        #{selectedReport.id.slice(0, 8)}
                      </span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Badge status={selectedReport.severity} />
                      <Badge status={selectedReport.status} />
                    </div>
                  </div>

                  <h2 className="text-xl font-black text-slate-900 mb-2">
                    {selectedReport.title}
                  </h2>

                  <p className="text-xs text-slate-700 bg-slate-50 p-3.5 rounded-xl border border-slate-100 leading-relaxed mb-4">
                    {selectedReport.description}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs mb-4">
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <span className="text-slate-400 text-[10px] block">Category:</span>
                      <strong className="text-slate-800">{selectedReport.categoryName}</strong>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <span className="text-slate-400 text-[10px] block">Pinpoint Area:</span>
                      <strong className="text-slate-800">{selectedReport.publicArea || 'Nigerian Community'}</strong>
                    </div>
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                      <span className="text-slate-400 text-[10px] block">Assigned Officer:</span>
                      <strong className="text-[#008751]">{selectedReport.assignedStaffName || 'Awaiting Assignment'}</strong>
                    </div>
                  </div>

                  {/* Live Preview of What Residents See When Reporting Same Area */}
                  <div className="p-4 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/50 space-y-2 mb-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#008751] inline-flex items-center space-x-1">
                        <Icon name="bell" className="w-3 h-3" />
                        <span>Live Resident Same-Area Alert Preview</span>
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-emerald-200 text-slate-700">
                        Automatic Duplicate Prevention
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">
                      When any resident selects <strong>{selectedReport.categoryName}</strong> in or near{' '}
                      <strong>{selectedReport.publicArea || 'this area'}</strong>, Fix9ja automatically displays:
                    </p>
                    <div
                      className={`p-3 rounded-xl border text-xs font-bold flex items-center space-x-2 ${
                        isWorkBegun || isResolved
                          ? 'bg-[#008751] text-white border-emerald-700'
                          : 'bg-white text-[#008751] border-emerald-300'
                      }`}
                    >
                      <Icon name={isWorkBegun ? 'wrench' : isResolved ? 'checkCircle' : 'clock'} className="w-4 h-4 shrink-0" />
                      <span>
                        {isWorkBegun
                          ? `Already Reported in ${selectedReport.publicArea || 'This Area'} — Engineering Field Work Has Begun!`
                          : isResolved
                          ? `Already Reported in ${selectedReport.publicArea || 'This Area'} — Repair Work Completed & Verified!`
                          : `Already Reported in ${selectedReport.publicArea || 'This Area'} — Waiting for Staff Check (Work Not Yet Started)`}
                      </span>
                    </div>
                  </div>

                  {/* Work Progress Controls */}
                  <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-2.5 items-center justify-between">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        loading={updatingStatus}
                        onClick={() =>
                          handleUpdateWorkStatus(
                            'IN_PROGRESS',
                            'Engineering crew dispatched to site; physical repair work has begun.'
                          )
                        }
                        className="bg-white hover:bg-emerald-50 text-[#008751] border border-[#008751] font-bold text-xs inline-flex items-center space-x-1.5"
                      >
                        <Icon name="wrench" className="w-3.5 h-3.5" />
                        <span>Set &ldquo;Work Has Begun&rdquo; (IN_PROGRESS)</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        loading={updatingStatus}
                        onClick={() =>
                          handleUpdateWorkStatus(
                            'ACKNOWLEDGED',
                            'Incident acknowledged; awaiting field team deployment.'
                          )
                        }
                        className="text-xs font-bold inline-flex items-center space-x-1.5"
                      >
                        <Icon name="clock" className="w-3.5 h-3.5" />
                        <span>Set &ldquo;Work Not Yet Started&rdquo;</span>
                      </Button>
                      <Button
                        size="sm"
                        loading={updatingStatus}
                        onClick={() =>
                          handleUpdateWorkStatus(
                            'RESOLVED',
                            'Field repair work completed and inspected.'
                          )
                        }
                        className="bg-[#008751] hover:bg-[#00663C] text-white font-bold text-xs inline-flex items-center space-x-1.5"
                      >
                        <Icon name="checkCircle" className="w-3.5 h-3.5" />
                        <span>Mark Work Completed</span>
                      </Button>
                    </div>

                    <Link href={`/staff/reports/${selectedReport.id}`}>
                      <Button size="sm" variant="outline" className="text-xs font-bold">
                        Open Case File ↗
                      </Button>
                    </Link>
                  </div>
                </Card>

                {/* Related Incidents in the Same Area */}
                <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl">
                  <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider mb-2">
                    Other Reports Detected in Same Area / Vicinity ({sameAreaReports.length})
                  </h3>
                  {sameAreaReports.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No other reports currently overlap with <strong>{selectedReport.publicArea || 'this location'}</strong>.
                    </p>
                  ) : (
                    <div className="space-y-2.5 mt-3">
                      {sameAreaReports.map((sim) => (
                        <div
                          key={sim.id}
                          className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <div className="font-bold text-slate-900">{sim.title}</div>
                            <div className="text-[11px] text-slate-500 flex items-center space-x-1">
                              <Icon name="pin" className="w-3 h-3 text-[#008751]" />
                              <span>{sim.publicArea} &bull; {sim.workStatusSummary}</span>
                            </div>
                          </div>
                          <div className="flex items-center space-x-2">
                            <Badge status={sim.status} />
                            <Link href={`/staff/reports/${sim.id}`}>
                              <Button size="sm" variant="outline" className="text-xs font-bold">
                                Inspect
                              </Button>
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </>
            ) : (
              <div className="py-24 text-center text-xs text-slate-400">
                Select an area incident from the left panel to inspect and update its work progress status.
              </div>
            )}
          </div>
        </div>
      </div>
    </AgencyLayout>
  );
}
