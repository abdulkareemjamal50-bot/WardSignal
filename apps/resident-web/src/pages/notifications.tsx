import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Layout } from '../components/Layout';
import { Card, Badge, Button } from '@design-system/react';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { Icon } from '../components/Icon';

export default function NotificationsPage() {
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const data = await api.notifications.list();
      const items = Array.isArray(data.notifications) ? data.notifications : [];
      setNotifications(items);
      setUnreadCount(typeof data.unreadCount === 'number' ? data.unreadCount : items.filter((n: any) => !n.isRead).length);
    } catch (err) {
      console.error('Failed to load notifications', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/auth/signin?redirect=/notifications');
      return;
    }
    if (user) {
      loadNotifications();
    }
  }, [user, isLoading, router]);

  const handleMarkRead = async (notifId: string, isAlreadyRead: boolean) => {
    if (isAlreadyRead) return;
    try {
      await api.notifications.markRead(notifId);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notifId ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err) {
      console.error('Failed to mark notification as read', err);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.notifications.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (err) {
      console.error('Failed to mark all notifications as read', err);
    }
  };

  if (isLoading || !user) {
    return (
      <Layout title="Notifications — Fix9ja">
        <div className="py-24 text-center text-xs text-slate-500 font-medium">Verifying credentials...</div>
      </Layout>
    );
  }

  return (
    <Layout title="Civic Alerts & Notifications — Fix9ja">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-6 border-b border-slate-200 mb-8 gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="p-2 rounded-xl bg-emerald-50 text-[#008751]"><Icon name="bell" className="w-4 h-4" /></span>
              <h1 className="text-2xl font-black text-[#0F172A] tracking-tight">
                Civic Alerts &amp; Updates
              </h1>
              {unreadCount > 0 && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#008751] text-white text-xs font-bold">
                  {unreadCount} unread
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Persistent notifications for status changes, staff responses, assignments, and comments.
            </p>
          </div>

          <div className="flex items-center space-x-2">
            {unreadCount > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleMarkAllRead}
                className="font-semibold text-xs border-slate-300"
              >
                Mark All as Read
              </Button>
            )}
            <Link href="/my-reports">
              <Button variant="outline" size="sm" className="font-semibold text-xs border-slate-300">
                View All My Reports →
              </Button>
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="py-20 text-center text-xs text-slate-400">Loading civic alerts...</div>
        ) : notifications.length === 0 ? (
          <Card className="p-12 text-center bg-white border border-slate-200 shadow-sm rounded-2xl">
            <div className="w-14 h-14 bg-emerald-50 text-[#008751] rounded-full flex items-center justify-center mx-auto mb-3 border border-emerald-200">
              <Icon name="bell" className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 mb-1">No Alerts Yet</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4 leading-relaxed">
              When local teams check, assign, respond to, or fix your reported issues, persistent notifications will appear here.
            </p>
            <Link href="/report/new">
              <Button size="sm" className="bg-[#008751] text-white font-bold">Lodge a Report</Button>
            </Link>
          </Card>
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => {
              const senderName = (n.actorName || '').trim() || 'Fix9ja Municipal Desk';
              const senderInitial = senderName.charAt(0).toUpperCase();
              return (
                <Card
                  key={n.id}
                  onClick={() => handleMarkRead(n.id, Boolean(n.isRead))}
                  className={`p-4 sm:p-5 bg-white border transition-all rounded-2xl cursor-pointer ${
                    n.isRead
                      ? 'border-slate-200'
                      : 'border-[#008751] ring-1 ring-[#008751]/20 shadow-sm'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                    <div className="flex items-start space-x-3 min-w-0 flex-1">
                      <div className="w-10 h-10 rounded-full overflow-hidden bg-[#147A52] text-white font-bold text-sm flex items-center justify-center shrink-0 border border-slate-200 mt-0.5">
                        {n.actorAvatar ? (
                          <img
                            src={n.actorAvatar}
                            alt={senderName}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span>{senderInitial}</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center flex-wrap gap-x-2 gap-y-1">
                          {!n.isRead && (
                            <span className="w-2 h-2 rounded-full bg-[#008751] shrink-0" />
                          )}
                          <span className="text-xs sm:text-sm font-extrabold text-slate-900 break-words">
                            {senderName}
                          </span>
                          <Badge status={n.type || 'STATUS_UPDATE'} />
                        </div>
                        <h3 className="text-xs sm:text-sm font-bold text-slate-800 break-words">{n.title}</h3>
                        {n.message && (
                          <p className="text-xs text-slate-600 leading-relaxed break-words">{n.message}</p>
                        )}
                        <div className="text-[11px] text-slate-400">
                          {n.createdAt ? new Date(n.createdAt).toLocaleString() : 'Just now'}
                        </div>
                      </div>
                    </div>

                    {n.reportId && (
                      <Link
                        href={`/report/${n.reportId}`}
                        onClick={() => handleMarkRead(n.id, Boolean(n.isRead))}
                        className="shrink-0 self-end sm:self-center"
                      >
                        <Button variant="outline" size="sm" className="text-xs font-semibold">
                          Open Report →
                        </Button>
                      </Link>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </Layout>
  );
}
