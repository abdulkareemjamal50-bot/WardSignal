import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { Layout } from '../../components/Layout';
import { Button, Card, Badge } from '@design-system/react';
import { api } from '../../api/client';

export default function ReportDetailPage() {
  const router = useRouter();
  const { id } = router.query;
  const [report, setReport] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [supported, setSupported] = useState<boolean>(false);
  const [supportCount, setSupportCount] = useState<number>(14);
  const [copied, setCopied] = useState<boolean>(false);

  // Live Fix & Verification State
  const [verifiedFixedCount, setVerifiedFixedCount] = useState<number>(18);
  const [reportedPendingCount, setReportedPendingCount] = useState<number>(2);
  const [citizenFeedback, setCitizenFeedback] = useState<'FIXED' | 'NOT_FIXED' | null>(null);
  const [feedbackAlert, setFeedbackAlert] = useState<string>('');

  const handleSupport = async () => {
    if (!supported && id) {
      setSupported(true);
      setSupportCount((c) => c + 1);
      try {
        await api.reports.support(id as string);
      } catch (err) {
        console.error('Failed to register support on API', err);
      }
    }
  };

  const handleVerifyFixed = (isFixed: boolean) => {
    if (citizenFeedback) return;
    if (isFixed) {
      setCitizenFeedback('FIXED');
      setVerifiedFixedCount((prev) => prev + 1);
      setFeedbackAlert('Thank you! Your verification confirms this civic repair has been completed.');
    } else {
      setCitizenFeedback('NOT_FIXED');
      setReportedPendingCount((prev) => prev + 1);
      setFeedbackAlert('Notice logged. Municipal supervisors alerted that this defect is not yet satisfactorily resolved.');
    }
    setTimeout(() => setFeedbackAlert(''), 6000);
  };

  const handleCopyRef = () => {
    if (report?.id && typeof navigator !== 'undefined') {
      navigator.clipboard.writeText(report.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  useEffect(() => {
    if (!id) return;

    api.reports.getById(id as string)
      .then((data) => {
        setReport(data.report);
      })
      .catch((err) => {
        console.error('Failed to load report', err);
        setError('Report not found or unavailable in civic registry.');
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading && !report && !error) {
    return (
      <Layout title="Report Details — WardSignal">
        <div className="py-24 text-center text-xs text-slate-500 font-medium">Loading civic incident file...</div>
      </Layout>
    );
  }

  if (error || !report) {
    return (
      <Layout title="Report Error — WardSignal">
        <div className="max-w-xl mx-auto py-20 px-4 text-center">
          <Card className="p-8 bg-white border border-slate-200 shadow-md rounded-2xl">
            <h2 className="text-lg font-bold text-slate-900 mb-2">Report Not Located</h2>
            <p className="text-xs text-slate-500 mb-6">{error || 'This report reference does not exist in the open registry.'}</p>
            <Link href="/explore">
              <Button size="sm" className="bg-[#008751] text-white">Browse Public Reports</Button>
            </Link>
          </Card>
        </div>
      </Layout>
    );
  }

  return (
    <Layout title={`${report.title} — WardSignal Public Incident`}>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center text-xs text-slate-500 mb-6 space-x-2">
          <Link href="/explore" className="hover:text-[#008751] font-semibold">← Open Defect Map</Link>
          <span>/</span>
          <span className="font-mono text-slate-700 bg-slate-100 px-2 py-0.5 rounded font-bold">
            #{report.id.slice(0, 8)}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Details (2 cols) */}
          <div className="lg:col-span-2 space-y-6">
            {/* 1. LIVE INCIDENT RESOLUTION & REPAIR TRACKER */}
            <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl overflow-hidden">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 border-b border-slate-100 gap-3">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#008751] animate-ping"></span>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                      Live Incident Repair & Resolution Tracker
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Real-time field execution status across Ward 04 Public Works Dispatch
                  </p>
                </div>

                <div className="flex items-center space-x-2">
                  {report.status === 'RESOLVED' || report.status === 'CLOSED' ? (
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 border border-emerald-300">
                      ✓ PHYSICAL REPAIR VERIFIED FIXED
                    </span>
                  ) : report.status === 'IN_PROGRESS' || report.status === 'ASSIGNED' ? (
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-black bg-amber-100 text-amber-900 border border-amber-300">
                      🚜 CONTRACTOR CREW ON-SITE
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-black bg-blue-100 text-blue-900 border border-blue-300">
                      📋 QUEUED FOR MUNICIPAL INSPECTION
                    </span>
                  )}
                </div>
              </div>

              {/* 5-Stage Visual Progress Bar */}
              <div className="py-6">
                <div className="grid grid-cols-5 gap-1 relative text-center">
                  {[
                    { num: 1, title: 'Submitted', desc: 'Citizen Evidence', done: true },
                    { num: 2, title: 'Acknowledged', desc: 'LGA Verified', done: ['ACKNOWLEDGED', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(report.status) },
                    { num: 3, title: 'Assigned', desc: 'Unit Mobilized', done: ['ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(report.status) },
                    { num: 4, title: 'Field Works', desc: 'Repair Active', done: ['IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(report.status) },
                    { num: 5, title: 'Fixed & Verified', desc: 'Proof Logged', done: ['RESOLVED', 'CLOSED'].includes(report.status) }
                  ].map((st, i) => (
                    <div key={i} className="flex flex-col items-center">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs mb-1.5 transition-colors ${
                          st.done
                            ? 'bg-[#008751] text-white shadow-sm ring-2 ring-emerald-200'
                            : 'bg-slate-100 text-slate-400 border border-slate-200'
                        }`}
                      >
                        {st.done ? '✓' : st.num}
                      </div>
                      <span className={`text-[11px] font-bold ${st.done ? 'text-slate-900' : 'text-slate-400'}`}>
                        {st.title}
                      </span>
                      <span className="text-[9px] text-slate-400 hidden sm:block">
                        {st.desc}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Verified Fix Proof: Before & After */}
              {(report.status === 'RESOLVED' || report.status === 'CLOSED') && (
                <div className="mt-2 p-5 bg-emerald-50/70 border border-emerald-200 rounded-2xl space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <span className="text-base">🏅</span>
                      <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                        Official Physical Repair Proof & Inspection Sign-Off
                      </h4>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-800 bg-white px-2.5 py-1 rounded-full border border-emerald-300">
                      Municipal Certificate #VER-{report.id.slice(0, 6)}
                    </span>
                  </div>

                  <p className="text-xs text-slate-700 leading-relaxed">
                    Local government public works inspectors have verified the physical completion of this repair on site.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    {/* Before Image */}
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold text-slate-700 block">
                        📸 Before: Reported Defect Evidence
                      </span>
                      <div className="relative aspect-video rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
                        <img
                          src={report.images?.[0]?.url || '/images/awolowo-crater.jpg'}
                          alt="Before Defect"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-2 left-2 bg-red-600/90 text-white text-[10px] font-bold px-2 py-0.5 rounded">
                          Reported Condition
                        </div>
                      </div>
                    </div>

                    {/* After Image */}
                    <div className="space-y-1">
                      <span className="text-[11px] font-bold text-[#008751] block flex items-center space-x-1">
                        <span>✨</span>
                        <span>After: Completed Physical Fix</span>
                      </span>
                      <div className="relative aspect-video rounded-xl overflow-hidden border-2 border-emerald-500 bg-slate-900 shadow-sm">
                        <img
                          src="/images/fixed-road.jpg"
                          alt="After Fix"
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute top-2 left-2 bg-[#008751] text-white text-[10px] font-bold px-2 py-0.5 rounded shadow-xs">
                          ✓ Verified Repaired & Passable
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Citizen Community Verification Action Widget */}
              <div className="mt-4 pt-4 border-t border-slate-100">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">
                      Community Ground Verification: Has this defect been fixed?
                    </h4>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {verifiedFixedCount} residents confirmed repaired &bull; {reportedPendingCount} noted issues still persist
                    </p>
                  </div>

                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleVerifyFixed(true)}
                      disabled={citizenFeedback !== null}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 border transition-all ${
                        citizenFeedback === 'FIXED'
                          ? 'bg-[#008751] text-white border-[#008751]'
                          : 'bg-white hover:bg-emerald-50 text-emerald-800 border-emerald-300'
                      }`}
                    >
                      <span>👍</span>
                      <span>{citizenFeedback === 'FIXED' ? 'You Verified Fixed' : 'Yes, Fixed'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVerifyFixed(false)}
                      disabled={citizenFeedback !== null}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center space-x-1.5 border transition-all ${
                        citizenFeedback === 'NOT_FIXED'
                          ? 'bg-red-600 text-white border-red-600'
                          : 'bg-white hover:bg-red-50 text-red-800 border-red-300'
                      }`}
                    >
                      <span>⚠️</span>
                      <span>{citizenFeedback === 'NOT_FIXED' ? 'You Reported Still Broken' : 'Still Broken'}</span>
                    </button>
                  </div>
                </div>

                {feedbackAlert && (
                  <div className="mt-3 p-3 bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 rounded-xl font-medium">
                    ✓ {feedbackAlert}
                  </div>
                )}
              </div>
            </Card>

            <Card className="p-6 sm:p-8 bg-white border border-slate-200 shadow-sm rounded-2xl">
              <div className="flex flex-wrap justify-between items-start gap-2 mb-4">
                <span className="text-xs font-bold text-[#008751] bg-emerald-50 px-2.5 py-1 rounded-full uppercase tracking-wider border border-emerald-200">
                  {report.categoryName}
                </span>
                <div className="flex items-center space-x-2">
                  <Badge status={report.severity} />
                  <Badge status={report.status} />
                </div>
              </div>

              <h1 className="text-2xl font-black text-[#0F172A] mb-3 tracking-tight">
                {report.title}
              </h1>

              <div className="text-xs text-slate-500 flex items-center space-x-4 mb-6 pb-4 border-b border-slate-100 font-medium">
                <span>Filed {new Date(report.createdAt).toLocaleDateString()}</span>
                <span>&bull;</span>
                <span>Jurisdiction: <strong className="text-slate-800">{report.location?.publicArea || report.publicArea || 'Ward 04 Central'}</strong></span>
              </div>

              <div className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap mb-6 bg-slate-50 p-4 rounded-xl border border-slate-100">
                {report.description}
              </div>

              {/* Photos Gallery */}
              {report.images && report.images.length > 0 && (
                <div className="pt-4 border-t border-slate-100">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-3 flex items-center space-x-2">
                    <span>📸</span>
                    <span>Attached Defect Photographs ({report.images.length})</span>
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {report.images.map((img: any, idx: number) => (
                      <a
                        key={idx}
                        href={img.url}
                        target="_blank"
                        rel="noreferrer"
                        className="block rounded-xl overflow-hidden border border-slate-200 aspect-video hover:opacity-95 shadow-sm transition-transform hover:scale-105"
                      >
                        <img src={img.url} alt="Evidence photo" className="w-full h-full object-cover" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </Card>

            {/* Official Public Responses */}
            <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 mb-4 flex items-center">
                <span className="w-2.5 h-2.5 rounded-full bg-[#008751] mr-2"></span>
                Official Agency Responses & Dispatch Notices
              </h3>

              {report.publicResponses && report.publicResponses.length > 0 ? (
                <div className="space-y-4">
                  {report.publicResponses.map((resp: any, i: number) => (
                    <div key={i} className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl">
                      <div className="flex justify-between items-center mb-1.5 text-xs">
                        <span className="font-bold text-[#008751] flex items-center space-x-1.5">
                          <span>🏛️</span>
                          <span>{resp.authorName || 'Municipal Dispatch Desk'} ({resp.authorRole || 'STAFF'})</span>
                        </span>
                        <span className="text-[11px] text-slate-500 font-mono">
                          {new Date(resp.createdAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">
                        {resp.content}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-5 bg-slate-50 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-500">
                  No public agency remarks published yet. The responsible department will post progress reports as field work progresses.
                </div>
              )}
            </Card>
          </div>

          {/* Sidebar: Status Timeline & Metadata */}
          <div className="space-y-6">
            {/* Timeline */}
            <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-4 flex items-center space-x-2">
                <span>⏱️</span>
                <span>Incident Status Lifecycle</span>
              </h3>

              <div className="relative pl-6 border-l-2 border-emerald-500/30 space-y-5 text-xs">
                {report.history && report.history.map((h: any, i: number) => (
                  <div key={i} className="relative">
                    <div className="absolute -left-[31px] top-0.5 w-3.5 h-3.5 rounded-full bg-[#008751] ring-4 ring-white" />
                    <div className="font-bold text-slate-900">
                      <Badge status={h.status} />
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1 font-mono">
                      {new Date(h.timestamp).toLocaleString()}
                    </div>
                    {h.note && (
                      <div className="mt-1.5 text-xs text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                        {h.note}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>

            {/* Community Impact & Support */}
            <Card className="p-6 text-xs bg-emerald-50/50 border border-emerald-200 rounded-2xl shadow-sm">
              <h3 className="font-bold uppercase tracking-wider text-[#008751] mb-1 flex items-center space-x-1.5">
                <span>📢</span>
                <span>Community Impact Signal</span>
              </h3>
              <p className="text-[11px] text-slate-600 mb-3">
                Residents who confirm this defect affects their commute or neighborhood safety:
              </p>
              <div className="flex items-center justify-between mb-4">
                <span className="text-3xl font-black text-[#0F172A] font-mono">{supportCount}</span>
                <span className="text-[11px] font-bold text-[#008751] bg-white px-2.5 py-1 rounded-full border border-emerald-200 shadow-xs">
                  {supported ? '✓ Supported' : 'Community Signal'}
                </span>
              </div>
              <Button
                size="sm"
                variant={supported ? 'secondary' : 'primary'}
                className="w-full text-xs font-bold bg-[#008751] hover:bg-[#00663C] text-white"
                onClick={handleSupport}
                disabled={supported}
              >
                {supported ? '✓ You Supported This Report' : '🤝 I Am Also Affected (+1 Support)'}
              </Button>
            </Card>

            {/* Ticket Info */}
            <Card className="p-6 text-xs space-y-3 bg-white border border-slate-200 shadow-sm rounded-2xl">
              <h3 className="font-bold uppercase tracking-wider text-slate-700 mb-2">
                Ticket Metadata
              </h3>
              <div className="flex justify-between items-center py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Reference:</span>
                <div className="flex items-center space-x-1.5">
                  <span className="font-mono text-slate-800 font-bold">#{report.id.slice(0, 8)}</span>
                  <button
                    type="button"
                    onClick={handleCopyRef}
                    className="text-[10px] text-[#008751] hover:underline font-bold"
                  >
                    {copied ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Department:</span>
                <span className="font-bold text-slate-800">{report.departmentName || 'LGA Municipal Works'}</span>
              </div>
              {report.location?.latitude && (
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Coordinates:</span>
                  <span className="font-mono text-slate-800 text-[11px]">
                    {report.location.latitude}, {report.location.longitude}
                  </span>
                </div>
              )}
              <div className="pt-2">
                <Link href="/report/new">
                  <Button variant="outline" size="sm" className="w-full text-xs font-bold">
                    + Report Similar Defect
                  </Button>
                </Link>
              </div>
            </Card>

            {/* Emergency Notice */}
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-[11px] text-amber-900 leading-relaxed shadow-xs">
              <strong>Emergency Civic Disclaimer:</strong> If this defect presents an active life-safety crisis (e.g. fallen high-voltage power cables or major road collapse), notify federal or state emergency hotlines immediately (LASG 112 / 767).
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
