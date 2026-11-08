import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Layout } from '../components/Layout';
import { Card, Badge, Button } from '@design-system/react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';

export default function NotificationsPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/auth/signin?redirect=/notifications');
      return;
    }

    if (user) {
      api.reports.list({ reporterId: user.id, limit: 20 })
        .then((data) => {
          const items = data.items || [];
          const notifs: any[] = [];

          items.forEach((rep: any) => {
            notifs.push({
              id: `${rep.id}-submitted`,
              reportId: rep.id,
              reportTitle: rep.title,
              type: 'SUBMISSION_CONFIRMED',
              title: 'Report Received by Municipal Desk',
              message: `Your report "${rep.title}" has been registered in the LGA database under reference #${rep.id.slice(0, 8)}.`,
              date: rep.createdAt,
              status: 'SUBMITTED',
              isRead: true
            });

            if (rep.status !== 'SUBMITTED') {
              notifs.push({
                id: `${rep.id}-${rep.status}`,
                reportId: rep.id,
                reportTitle: rep.title,
                type: 'STATUS_UPDATE',
                title: `Status Progression: ${rep.status.replace('_', ' ')}`,
                message: `Agency field inspection units have updated your ticket status to ${rep.status.replace('_', ' ')}.`,
                date: rep.updatedAt,
                status: rep.status,
                isRead: false
              });
            }
          });

          notifs.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
          setNotifications(notifs);
        })
        .catch((err) => console.error('Failed to load notifications', err))
        .finally(() => setLoading(false));
    }
  }, [user, isLoading, router]);

  if (isLoading || !user) {
    return (
      <Layout title="Notifications — WardSignal">
        <div className="py-24 text-center text-xs text-slate-500 font-medium">Verifying credentials...</div>
      </Layout>
    );
  }

  return (
    <Layout title="Civic Alerts & Notifications — WardSignal">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-6 border-b border-slate-200 mb-8 gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="p-1.5 rounded-lg bg-emerald-50 text-[#008751] font-bold text-sm">🔔</span>
              <h1 className="text-2xl font-black text-[#0F172A] tracking-tight">
                Civic Alerts & Dispatch Updates
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Live updates on status changes, inspector assignments, and resolution sign-offs for your reports.
            </p>
          </div>

          <Link href="/my-reports">
            <Button variant="outline" size="sm" className="font-semibold text-xs border-slate-300">
              View All My Reports →
            </Button>
          </Link>
        </div>

        {loading ? (
          <div className="py-20 text-center text-xs text-slate-400">Loading civic alerts...</div>
        ) : notifications.length === 0 ? (
          <Card className="p-12 text-center bg-white border border-slate-200 shadow-sm rounded-2xl">
            <div className="w-14 h-14 bg-emerald-50 text-[#008751] rounded-full flex items-center justify-center mx-auto mb-3 text-2xl border border-emerald-200">
              🔔
            </div>
            <h3 className="text-sm font-bold text-slate-900 mb-1">No Alerts Pending</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4 leading-relaxed">
              When municipal agencies triage, assign, or repair your reported defects, live status alerts will arrive here.
            </p>
            <Link href="/report/new">
              <Button size="sm" className="bg-[#008751] text-white font-bold">Lodge a Report</Button>
            </Link>
          </Card>
        ) : (
          <div className="space-y-3">
            {notifications.map((notif) => (
              <Card
                key={notif.id}
                className={`p-5 transition-all hover:border-[#008751]/40 rounded-2xl border ${
                  !notif.isRead ? 'border-l-4 border-l-[#008751] bg-[#F8FCF9]' : 'bg-white border-slate-200'
                } shadow-xs`}
              >
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-2">
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-bold text-[#0F172A]">
                      {notif.title}
                    </span>
                    <Badge status={notif.status} />
                  </div>
                  <span className="text-[11px] text-slate-400 font-mono">
                    {new Date(notif.date).toLocaleString()}
                  </span>
                </div>

                <p className="text-xs text-slate-600 mb-3 leading-relaxed">
                  {notif.message}
                </p>

                <div className="pt-2 border-t border-slate-100 flex justify-between items-center text-xs">
                  <span className="font-mono text-[10px] text-slate-400">
                    Ref: #{notif.reportId.slice(0, 8)}...
                  </span>
                  <Link
                    href={`/report/${notif.reportId}`}
                    className="font-bold text-[#008751] hover:underline flex items-center space-x-1"
                  >
                    <span>Inspect Ticket File</span>
                    <span>→</span>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
