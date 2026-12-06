import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { Layout } from '../../components/Layout';
import { Button, Card } from '@design-system/react';
import { api } from '../../api/client';
import { SocialReportCard } from '../../components/SocialReportCard';
import { Icon } from '../../components/Icon';

export default function ReportDetailPage() {
  const router = useRouter();
  const { id } = router.query;
  const [report, setReport] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [verifyComment, setVerifyComment] = useState('');
  const [submittingVerify, setSubmittingVerify] = useState(false);
  const [verifyDoneMsg, setVerifyDoneMsg] = useState('');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (!id) return;
    api.reports
      .getById(id as string)
      .then((data) => {
        setReport(data.report);
      })
      .catch(() => {
        setError('Could not find this report.');
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleVerifyFix = async (choice: 'YES' | 'NO') => {
    if (!report) return;
    setSubmittingVerify(true);
    try {
      const res = await api.reports.verifyFix(report.id, {
        fixed: choice === 'YES',
        note: verifyComment.trim() || undefined,
      });
      if (res?.report) setReport(res.report);
      setVerifyDoneMsg(
        choice === 'YES'
          ? 'Thank you for confirming! Your verification has been recorded.'
          : 'Thank you for letting us know. Staff have been notified to review this report again.'
      );
      setVerifyComment('');
    } catch {
      alert('Please sign in to submit verification feedback.');
    } finally {
      setSubmittingVerify(false);
    }
  };

  if (loading && !report && !error) {
    return (
      <Layout title="Report Details — Fix9ja Nigeria">
        <div className="py-20 text-center text-sm text-slate-500">Loading post...</div>
      </Layout>
    );
  }

  if (error || !report) {
    return (
      <Layout title="Report Not Found — Fix9ja Nigeria">
        <div className="max-w-md mx-auto py-20 px-4 text-center">
          <Card className="p-8 bg-white border border-slate-200 rounded-3xl space-y-4">
            <h2 className="text-lg font-bold text-slate-900">Report Not Found</h2>
            <p className="text-xs text-slate-500">{error || 'This post is not available.'}</p>
            <Link href="/">
              <Button size="sm" className="bg-[#008751] text-white rounded-full">
                Back to Feed
              </Button>
            </Link>
          </Card>
        </div>
      </Layout>
    );
  }

  const isWorking =
    report.status === 'IN_PROGRESS' || report.status === 'ASSIGNED' || report.status === 'RESOLVED';
  const isFixed = report.status === 'RESOLVED' || report.status === 'CLOSED';

  return (
    <Layout title={`${report.title} — Fix9ja Nigeria`}>
      <div className="bg-[#F4F6F8] min-h-screen py-8">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="flex items-center justify-between">
            <Link href="/" className="text-sm font-semibold text-[#008751] hover:underline">
              ← Back to Community Feed
            </Link>
            <span className="text-xs font-semibold text-slate-500">
              {report.categoryName || 'Civic Report'}
              {report.createdAt
                ? ` · ${new Date(report.createdAt).toLocaleDateString('en-NG', {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                  })}`
                : ''}
            </span>
          </div>

          {/* 3-Step Work Progress Bar with Vector Icons */}
          <Card className="p-5 bg-white border border-slate-200/90 rounded-3xl shadow-2xs">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-4">
              Resolution Progress in {report.publicArea || report.location?.publicArea || 'Community'}
            </h3>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200 flex flex-col items-center">
                <div className="w-8 h-8 rounded-full bg-[#008751] text-white flex items-center justify-center mb-1.5">
                  <Icon name="check" className="w-4 h-4" strokeWidth={2.5} />
                </div>
                <div className="text-xs font-bold text-slate-900">1. Logged</div>
                <div className="text-[11px] text-slate-500">Published to feed</div>
              </div>

              <div
                className={`p-3.5 rounded-2xl border flex flex-col items-center ${
                  isWorking
                    ? 'bg-blue-50/80 border-blue-200 text-blue-900'
                    : 'bg-slate-50 border-slate-200 text-slate-400'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center mb-1.5 ${
                    isWorking ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  <Icon name="truck" className="w-4 h-4" />
                </div>
                <div className="text-xs font-bold">2. Field Dispatch</div>
                <div className="text-[11px]">
                  {isWorking ? 'Work underway' : 'Awaiting assignment'}
                </div>
              </div>

              <div
                className={`p-3.5 rounded-2xl border flex flex-col items-center ${
                  isFixed
                    ? 'bg-emerald-50/80 border-emerald-300 text-[#008751]'
                    : 'bg-slate-50 border-slate-200 text-slate-400'
                }`}
              >
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center mb-1.5 ${
                    isFixed ? 'bg-[#008751] text-white' : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  <Icon name="checkCircle" className="w-4 h-4" />
                </div>
                <div className="text-xs font-bold">3. Resolved</div>
                <div className="text-[11px]">{isFixed ? 'Verified fixed' : 'In queue'}</div>
              </div>
            </div>
          </Card>

          {/* Full Social Report Card (Video, Photos, Multi-Lang Audio, Comments, Share) */}
          <SocialReportCard report={report} onDelete={() => router.push('/')} />

          {/* Verify the Fix (Shown when report is Resolved or Closed) */}
          {isFixed && (
            <Card className="p-5 bg-white border border-[#147A52]/30 rounded-3xl shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#24352D]">Is this issue fixed?</h3>
                <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#EAF4EE] text-[#147A52]">
                  Resident Verification
                </span>
              </div>
              <p className="text-xs text-[#66736D]">
                Let Fix9ja staff know if the reported problem has actually been resolved in your community.
              </p>
              {verifyDoneMsg ? (
                <div className="p-3 rounded-xl bg-[#EAF4EE] border border-[#147A52]/25 text-xs font-semibold text-[#147A52]">
                  {verifyDoneMsg}
                </div>
              ) : (
                <div className="space-y-3">
                  <textarea
                    rows={2}
                    placeholder="Optional comment or details..."
                    value={verifyComment}
                    onChange={(e) => setVerifyComment(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#147A52]"
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={submittingVerify}
                      onClick={() => handleVerifyFix('YES')}
                      className="px-4 py-2 rounded-xl bg-[#147A52] hover:bg-[#0f6141] text-white text-xs font-bold transition-colors"
                    >
                      YES — Issue is Fixed
                    </button>
                    <button
                      type="button"
                      disabled={submittingVerify}
                      onClick={() => handleVerifyFix('NO')}
                      className="px-4 py-2 rounded-xl bg-white hover:bg-[#EAF4EE] text-[#24352D] border border-slate-300 text-xs font-bold transition-colors"
                    >
                      NO — Still Needs Attention
                    </button>
                  </div>
                </div>
              )}
            </Card>
          )}

          {/* Official Responses from Staff if any */}
          {Array.isArray(report.publicResponses) && report.publicResponses.length > 0 && (
            <Card className="p-5 bg-white border border-slate-200/90 rounded-3xl shadow-2xs space-y-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
                <Icon name="shield" className="w-4 h-4 text-[#008751]" />
                <span>Official Field Updates</span>
              </h3>
              <div className="space-y-2.5">
                {report.publicResponses.map((resp: any) => (
                  <div
                    key={resp.id}
                    className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#008751]">
                        {resp.authorName || 'Field Staff Officer'}
                      </span>
                      <span className="text-slate-400">
                        {new Date(resp.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-slate-800 leading-relaxed">{resp.content}</p>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      </div>
    </Layout>
  );
}
