import React, { useEffect, useRef, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

interface LayoutProps {
  children: React.ReactNode;
  title?: string;
  description?: string;
}

export const Layout: React.FC<LayoutProps> = ({
  children,
  title = 'Fix9ja — Civic Infrastructure Reporting & Tracking',
  description = 'Report potholes, broken streetlights, flooding, and public defects in your community and track agency resolution.'
}) => {
  const { user } = useAuth();
  const [liveToast, setLiveToast] = useState<{ id: string; title: string; message: string; reportId?: string } | null>(null);
  const seededRef = useRef(false);
  const announcedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!user) {
      seededRef.current = false;
      announcedIdsRef.current.clear();
      return;
    }

    let active = true;
    try {
      const stored = JSON.parse(sessionStorage.getItem('fix9ja_announced_notifs') || '[]');
      if (Array.isArray(stored)) {
        stored.forEach((id: string) => announcedIdsRef.current.add(id));
      }
    } catch {}

    const checkNotifications = async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      try {
        const res = await api.notifications.list();
        const list = Array.isArray(res?.notifications) ? res.notifications : [];
        if (!active || list.length === 0) return;

        if (!seededRef.current) {
          list.forEach((n: any) => {
            if (n?.id) announcedIdsRef.current.add(n.id);
          });
          seededRef.current = true;
          try {
            sessionStorage.setItem('fix9ja_announced_notifs', JSON.stringify(Array.from(announcedIdsRef.current).slice(-60)));
          } catch {}
          return;
        }

        const newestUnread = list.find((n: any) => n?.id && !n.isRead && !announcedIdsRef.current.has(n.id));
        if (newestUnread) {
          announcedIdsRef.current.add(newestUnread.id);
          try {
            sessionStorage.setItem('fix9ja_announced_notifs', JSON.stringify(Array.from(announcedIdsRef.current).slice(-60)));
          } catch {}
          setLiveToast({
            id: newestUnread.id,
            title: newestUnread.title || 'Fix9ja Notification',
            message: newestUnread.message || '',
            reportId: newestUnread.reportId
          });
          setTimeout(() => {
            setLiveToast((curr) => (curr?.id === newestUnread.id ? null : curr));
          }, 6000);
        }
      } catch {}
    };

    checkNotifications();
    const timer = setInterval(checkNotifications, 45000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [user?.id]);

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 text-gray-900">
      <Head>
        <title>{title}</title>
        <meta name="description" content={description} />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/png" href="/favicon.png?v=7" />
        <link rel="shortcut icon" href="/favicon.ico?v=7" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=7" />
      </Head>

      <Navbar />

      {liveToast && (
        <div className="fixed top-20 right-4 z-[9998] max-w-sm w-[calc(100%-2rem)] bg-slate-900 text-white border border-emerald-500/40 rounded-2xl shadow-2xl p-4 flex items-start justify-between gap-3 animate-fade-in">
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-emerald-400 truncate">{liveToast.title}</div>
            <p className="text-xs text-slate-200 mt-0.5 line-clamp-2">{liveToast.message}</p>
            {liveToast.reportId && (
              <Link
                href={`/report/${liveToast.reportId}`}
                onClick={() => setLiveToast(null)}
                className="inline-block mt-2 text-[11px] font-bold text-white bg-[#008751] hover:bg-[#006B3F] px-3 py-1 rounded-full"
              >
                View Post
              </Link>
            )}
          </div>
          <button
            type="button"
            onClick={() => setLiveToast(null)}
            className="text-slate-400 hover:text-white text-xs font-bold px-1.5 py-0.5 cursor-pointer"
            aria-label="Dismiss notification"
          >
            ✕
          </button>
        </div>
      )}

      <main className="flex-1 w-full animate-fade-in">
        {children}
      </main>

      <Footer />
    </div>
  );
};
