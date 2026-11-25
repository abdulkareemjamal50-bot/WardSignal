import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { AgencyLayout } from '../../../components/AgencyLayout';
import { Button, Card, Badge } from '@design-system/react';
import { api } from '../../../api/client';
import { Icon } from '../../../components/Icon';

export default function StaffReportWorkspacePage() {
  const router = useRouter();
  const { id } = router.query;

  const [report, setReport] = useState<any | null>(null);
  const [departments, setDepartments] = useState<any[]>([]);
  const [internalNotes, setInternalNotes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Action states
  const [newStatus, setNewStatus] = useState<string>('');
  const [newPriority, setNewPriority] = useState<string>('MEDIUM');
  const [statusNote, setStatusNote] = useState<string>('');
  const [updatingStatus, setUpdatingStatus] = useState<boolean>(false);

  const [selectedDept, setSelectedDept] = useState<string>('');
  const [selectedStaff, setSelectedStaff] = useState<string>('');
  const [staffList, setStaffList] = useState<any[]>([]);
  const [updatingDept, setUpdatingDept] = useState<boolean>(false);

  const [internalNoteText, setInternalNoteText] = useState<string>('');
  const [submittingNote, setSubmittingNote] = useState<boolean>(false);

  const [publicResponseText, setPublicResponseText] = useState<string>('');
  const [submittingResponse, setSubmittingResponse] = useState<boolean>(false);

  const [feedbackMsg, setFeedbackMsg] = useState<string>('');
  const [duplicateState, setDuplicateState] = useState<'NOT_DUPLICATE' | 'POSSIBLE_DUPLICATE' | 'DUPLICATE'>('NOT_DUPLICATE');
  const [mainReportId, setMainReportId] = useState<string>('');
  const [savingDuplicate, setSavingDuplicate] = useState<boolean>(false);

  const loadData = async (reportId: string) => {
    try {
      const [repData, deptData, notesData, staffData] = await Promise.all([
        api.reports.getById(reportId),
        api.meta.getDepartments().catch(() => ({ departments: [] })),
        api.reports.getInternalNotes(reportId).catch(() => ({ notes: [] })),
        api.users.listStaff().catch(() => ({ staff: [] }))
      ]);

      setReport(repData.report);
      setNewStatus(repData.report.status);
      setNewPriority(repData.report.severity || 'MEDIUM');
      setSelectedDept(repData.report.departmentId || '');
      setSelectedStaff(repData.report.assignedStaffId || '');
      setDepartments(deptData.departments || []);
      setInternalNotes(notesData.notes || []);
      setStaffList(staffData.staff || []);
    } catch (err) {
      console.error('Failed to load report workspace', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      loadData(id as string);
    }
  }, [id]);

  const handleStatusUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !newStatus) return;
    if ((newStatus === 'REJECTED' || newStatus === 'CLOSED') &&
        !window.confirm(`Are you sure you want to mark this report as ${newStatus}?`)) {
      return;
    }
    setUpdatingStatus(true);
    setFeedbackMsg('');

    try {
      await api.reports.updateStatus(id as string, {
        status: newStatus,
        severity: newPriority,
        note: statusNote.trim() || undefined
      });
      setStatusNote('');
      setFeedbackMsg('Ticket status updated successfully.');
      await loadData(id as string);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to update status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleAssignDept = async () => {
    if (!id) return;
    setUpdatingDept(true);
    try {
      await api.reports.assign(id as string, {
        departmentId: selectedDept || undefined,
        assignedStaffId: selectedStaff || undefined
      });
      setFeedbackMsg('Officer & Department work assignment saved.');
      await loadData(id as string);
    } catch (err: any) {
      alert('Failed to update work assignment');
    } finally {
      setUpdatingDept(false);
    }
  };

  const handleSaveDuplicateMarker = async () => {
    if (!id) return;
    setSavingDuplicate(true);
    try {
      const label =
        duplicateState === 'DUPLICATE'
          ? `Marked as DUPLICATE${mainReportId.trim() ? ` of report #${mainReportId.trim()}` : ''}`
          : duplicateState === 'POSSIBLE_DUPLICATE'
          ? `Marked as POSSIBLE DUPLICATE${mainReportId.trim() ? ` (related to #${mainReportId.trim()})` : ''}`
          : 'Marked as NOT A DUPLICATE';
      await api.reports.addInternalNote(id as string, label);
      setFeedbackMsg('Duplicate status recorded in internal notes (report preserved).');
      const notesData = await api.reports.getInternalNotes(id as string);
      setInternalNotes(notesData.notes || []);
    } catch {
      alert('Could not save duplicate marker');
    } finally {
      setSavingDuplicate(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !internalNoteText.trim()) return;
    setSubmittingNote(true);

    try {
      await api.reports.addInternalNote(id as string, internalNoteText.trim());
      setInternalNoteText('');
      const notesData = await api.reports.getInternalNotes(id as string);
      setInternalNotes(notesData.notes || []);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to add internal note');
    } finally {
      setSubmittingNote(false);
    }
  };

  const handlePublishResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id || !publicResponseText.trim()) return;
    setSubmittingResponse(true);

    try {
      await api.reports.addPublicResponse(id as string, publicResponseText.trim());
      setPublicResponseText('');
      setFeedbackMsg('Official public response broadcasted.');
      await loadData(id as string);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to publish response');
    } finally {
      setSubmittingResponse(false);
    }
  };

  if (loading || !report) {
    return (
      <AgencyLayout title="Loading Case Workspace...">
        <div className="py-24 text-center text-xs text-slate-400">Loading agency case workspace...</div>
      </AgencyLayout>
    );
  }

  return (
    <AgencyLayout title={`Case ${report.id.slice(0, 8)} — Fix9ja Operations Desk`}>
      <div className="space-y-6 max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">
        {/* Navigation Breadcrumb */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex items-center space-x-2 text-xs text-slate-500">
            <Link href="/staff/reports" className="hover:text-[#008751] font-bold flex items-center space-x-1">
              <span>← Back to Defect Queue</span>
            </Link>
            <span>/</span>
            <span className="font-mono text-slate-800 bg-slate-100 px-2 py-0.5 rounded font-bold">
              CASE-#{report.id.slice(0, 8)}
            </span>
            <span>&bull;</span>
            <Link
              href={`/report/${report.id}`}
              className="text-[#008751] hover:underline font-semibold"
            >
              Public Community View ↗
            </Link>
          </div>

          {feedbackMsg && (
            <div className="text-xs bg-emerald-50 text-[#008751] border border-emerald-200 px-3.5 py-1.5 rounded-xl font-bold flex items-center space-x-2 shadow-sm">
              <span>✓</span>
              <span>{feedbackMsg}</span>
            </div>
          )}
        </div>

        {/* Case File Header Card */}
        <Card className="p-6 bg-white border border-slate-200/80 shadow-sm rounded-2xl">
          <div className="flex flex-wrap justify-between items-start gap-3 mb-3">
            <div className="flex items-center space-x-2">
              <span className="text-xs font-bold text-[#008751] bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full uppercase tracking-wider">
                {report.categoryName}
              </span>
              <span className="text-xs text-slate-400 font-mono">
                Logged: {new Date(report.createdAt).toLocaleString()}
              </span>
            </div>
            <div className="flex items-center space-x-2">
              <Badge status={report.severity} />
              <Badge status={report.status} />
            </div>
          </div>

          <h1 className="text-2xl font-black text-slate-900 mb-3 tracking-tight">
            {report.title}
          </h1>

          <p className="text-xs text-slate-700 mb-5 whitespace-pre-wrap leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
            {report.description}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-slate-100 text-xs">
            <div className="bg-white p-3 rounded-xl border border-slate-100">
              <span className="text-slate-400 block text-[11px]">Area & Community:</span>
              <strong className="text-slate-800 font-bold">{report.location?.publicArea || report.publicArea || 'Nigerian Community'}</strong>
            </div>
            <div className="bg-white p-3 rounded-xl border border-slate-100">
              <span className="text-slate-400 block text-[11px]">Reporting Resident:</span>
              <strong className="text-slate-800 font-bold">{report.reporterName || report.reporterEmail || 'Verified Resident'}</strong>
            </div>
            <div className="bg-white p-3 rounded-xl border border-slate-100">
              <span className="text-slate-400 block text-[11px]">GPS Coordinate Lock:</span>
              <strong className="font-mono text-slate-700">
                {report.location?.latitude ? `${report.location.latitude}, ${report.location.longitude}` : 'Manual Geocode'}
              </strong>
            </div>
          </div>

          {/* Live Video / 5-Minute Video & Voice Note Evidence */}
          {(report.videoUrl || report.audioUrl) && (
            <div className="mt-5 pt-5 border-t border-slate-100 space-y-4">
              {report.videoUrl && (
                <div>
                  <div className="text-xs font-bold text-slate-800 mb-2 flex items-center space-x-2">
                    <Icon name="video" className="w-4 h-4 text-[#008751]" />
                    <span>
                      {report.isLive ? 'Live Video Stream Recorded by Resident' : 'Resident Video Report'}
                    </span>
                  </div>
                  <video
                    src={report.videoUrl}
                    controls
                    playsInline
                    className="w-full max-h-96 rounded-xl bg-black border border-slate-200"
                  />
                </div>
              )}

              {report.audioUrl && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#008751] flex items-center space-x-2">
                    <Icon name="mic" className="w-4 h-4" />
                    <span>Listen to Resident Voice Note:</span>
                  </div>
                  <audio src={report.audioUrl} controls className="h-9 w-full sm:w-72" />
                </div>
              )}
            </div>
          )}

          {/* Attached evidence photos */}
          {report.images && report.images.length > 0 && (
            <div className="mt-5 pt-5 border-t border-slate-100">
              <div className="text-xs font-bold text-slate-800 mb-3 flex items-center space-x-2">
                <Icon name="camera" className="w-4 h-4 text-[#008751]" />
                <span>Resident Photos ({report.images.length})</span>
              </div>
              <div className="flex flex-wrap gap-3">
                {report.images.map((img: any, i: number) => {
                  const srcUrl = typeof img === 'string' ? img : img.url;
                  return (
                    <a
                      key={i}
                      href={srcUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block w-36 h-28 rounded-xl border border-slate-200 overflow-hidden hover:opacity-90 shadow-xs"
                    >
                      <img src={srcUrl} alt="Report photo" className="w-full h-full object-cover" />
                    </a>
                  );
                })}
              </div>
            </div>
          )}
        </Card>

        {/* 2-Column Operational Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Column 1: Triage Controls & Assignment */}
          <div className="space-y-6">
            {/* Status Transition Control */}
            <Card className="p-6 bg-white border border-slate-200/80 shadow-sm rounded-2xl">
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-4 flex items-center">
                <span className="w-2.5 h-2.5 rounded-full bg-[#008751] mr-2"></span>
                Official Status & Dispatch Lifecycle
              </h2>

              <form onSubmit={handleStatusUpdate} className="space-y-4 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Transition Ticket Status
                  </label>
                  <select
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#008751] font-bold text-slate-800"
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value)}
                  >
                    <option value="SUBMITTED">Submitted (New)</option>
                    <option value="UNDER_REVIEW">Under Review</option>
                    <option value="ACKNOWLEDGED">Acknowledged</option>
                    <option value="INFO_REQUESTED">Needs Information</option>
                    <option value="ASSIGNED">Assigned</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="RESOLVED">Resolved</option>
                    <option value="CLOSED">Closed</option>
                    <option value="REOPENED">Reopened</option>
                    <option value="REJECTED">Rejected (Invalid / Spam)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Report Priority
                  </label>
                  <select
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#147A52] font-bold text-slate-800"
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value)}
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Status Update Note (Recorded in Public Timeline)
                  </label>
                  <textarea
                    rows={2}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#008751]"
                    placeholder="e.g. LGA Public Works road crew assigned. Asphalt patching scheduled for 10am tomorrow..."
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                  />
                </div>

                <Button
                  type="submit"
                  size="sm"
                  className="bg-[#008751] hover:bg-[#006B3F] text-white font-semibold"
                  loading={updatingStatus}
                >
                  Save Status
                </Button>
              </form>
            </Card>

            {/* Department Assignment */}
            <Card className="p-6 bg-white border border-slate-200/80 shadow-sm rounded-2xl">
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-600 mr-2"></span>
                Assign Staff & Department
              </h2>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Assigned Field Staff Officer
                  </label>
                  <select
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#008751] font-semibold"
                    value={selectedStaff}
                    onChange={(e) => setSelectedStaff(e.target.value)}
                  >
                    <option value="">-- Select Staff Officer --</option>
                    {staffList.map((s) => (
                      <option key={s.id} value={s.staffProfileId || s.id}>
                        {s.name || s.email} ({s.departmentName || s.role})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Department
                  </label>
                  <select
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#008751]"
                    value={selectedDept}
                    onChange={(e) => setSelectedDept(e.target.value)}
                  >
                    <option value="">Unassigned</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>

                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleAssignDept}
                  loading={updatingDept}
                  className="font-semibold"
                >
                  Save Assignment
                </Button>
              </div>
            </Card>

            {/* Duplicate Report Marker (Never deletes duplicate reports) */}
            <Card className="p-6 bg-white border border-slate-200/80 shadow-sm rounded-2xl space-y-3">
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Duplicate Report Check
              </h2>
              <p className="text-[11px] text-slate-500">
                Link duplicate submissions to the main report without deleting them.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <select
                  value={duplicateState}
                  onChange={(e) => setDuplicateState(e.target.value as any)}
                  className="px-3 py-2 bg-white border border-slate-300 rounded-xl font-semibold"
                >
                  <option value="NOT_DUPLICATE">Not a duplicate</option>
                  <option value="POSSIBLE_DUPLICATE">Possible duplicate</option>
                  <option value="DUPLICATE">Duplicate (link to main report)</option>
                </select>
                <input
                  type="text"
                  placeholder="Main Report ID (optional)"
                  value={mainReportId}
                  onChange={(e) => setMainReportId(e.target.value)}
                  className="px-3 py-2 bg-white border border-slate-300 rounded-xl"
                />
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                loading={savingDuplicate}
                onClick={handleSaveDuplicateMarker}
                className="text-xs font-bold"
              >
                Save Duplicate Status
              </Button>
            </Card>

            {/* Public Broadcast Statement */}
            <Card className="p-6 bg-white border-l-4 border-l-[#008751] border border-slate-200/80 shadow-sm rounded-2xl">
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-1 flex items-center">
                <span className="w-2.5 h-2.5 rounded-full bg-[#008751] mr-2"></span>
                Public Response (Visible to Residents)
              </h2>
              <p className="text-[11px] text-slate-500 mb-4">
                This message will show on the report card in the Community Feed.
              </p>

              <form onSubmit={handlePublishResponse} className="space-y-3 text-xs">
                <textarea
                  rows={3}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#008751]"
                  placeholder="e.g. Our team has arrived at the location and repair work has started..."
                  value={publicResponseText}
                  onChange={(e) => setPublicResponseText(e.target.value)}
                  required
                />
                <Button
                  type="submit"
                  size="sm"
                  className="bg-[#008751] hover:bg-[#006B3F] text-white font-semibold"
                  loading={submittingResponse}
                >
                  Post Update
                </Button>
              </form>
            </Card>
          </div>

          {/* Column 2: Internal Staff Notes & Timeline */}
          <div className="space-y-6">
            {/* Internal Staff Notes (Confidential) */}
            <Card className="p-6 bg-amber-50/40 border border-amber-200/80 shadow-sm rounded-2xl">
              <div className="flex justify-between items-center mb-2">
                <h2 className="text-xs font-bold text-amber-900 uppercase tracking-wider flex items-center">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 mr-2"></span>
                  Internal Staff Notes (Staff Only — Residents Cannot See)
                </h2>
                <span className="text-[10px] uppercase font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                  Staff Only
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mb-4">
                Private notes for staff and field workers.
              </p>

              {/* Existing notes */}
              <div className="space-y-3 mb-4 max-h-56 overflow-y-auto">
                {internalNotes.length === 0 ? (
                  <div className="text-center py-6 text-xs text-slate-400 bg-white/60 rounded-xl border border-amber-100">
                    No internal notes yet.
                  </div>
                ) : (
                  internalNotes.map((n: any, idx: number) => (
                    <div key={idx} className="bg-white p-3.5 rounded-xl border border-amber-100 text-xs shadow-xs">
                      <div className="flex justify-between text-[11px] text-slate-400 mb-1">
                        <span className="font-bold text-slate-800">{n.authorName || 'Staff'} ({n.authorRole})</span>
                        <span className="font-mono text-[10px]">{new Date(n.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="text-slate-700 whitespace-pre-wrap">{n.content}</p>
                    </div>
                  ))
                )}
              </div>

              {/* Add note */}
              <form onSubmit={handleAddNote} className="space-y-2 text-xs">
                <textarea
                  rows={2}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-amber-500"
                  placeholder="Write a note for staff..."
                  value={internalNoteText}
                  onChange={(e) => setInternalNoteText(e.target.value)}
                  required
                />
                <Button type="submit" variant="secondary" size="sm" loading={submittingNote} className="font-semibold">
                  Add Note
                </Button>
              </form>
            </Card>

            {/* Lifecycle Status History Trail */}
            <Card className="p-6 bg-white border border-slate-200/80 shadow-sm rounded-2xl">
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-4 flex items-center">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-700 mr-2"></span>
                Official Audit & Lifecycle Trail
              </h2>

              <div className="relative pl-6 border-l-2 border-emerald-500/30 space-y-5 text-xs">
                {report.history && report.history.map((h: any, idx: number) => (
                  <div key={idx} className="relative">
                    <div className="absolute -left-[31px] top-0.5 w-3.5 h-3.5 rounded-full bg-[#008751] ring-4 ring-white" />
                    <div className="flex items-center space-x-2">
                      <Badge status={h.status} />
                      <span className="text-[11px] text-slate-500 font-medium">by {h.changedByName || 'System Dispatch'}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5 font-mono">
                      {new Date(h.timestamp).toLocaleString()}
                    </div>
                    {h.note && (
                      <div className="mt-1.5 text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-100 text-[11px]">
                        {h.note}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </AgencyLayout>
  );
}
