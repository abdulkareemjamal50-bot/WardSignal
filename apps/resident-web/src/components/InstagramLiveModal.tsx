import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { api, API_BASE_URL } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Icon, ReactionBadge } from './Icon';

interface InstagramLiveModalProps {
  report: any;
  onClose: () => void;
  onDelete?: (reportId: string) => void;
}

function formatAgo(dateStr?: string) {
  if (!dateStr) return 'Just now';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function formatClock(dateStr?: string) {
  if (!dateStr) return 'Live Now';
  try {
    return new Date(dateStr).toLocaleTimeString('en-NG', {
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return 'Live';
  }
}

export const InstagramLiveModal: React.FC<InstagramLiveModalProps> = ({ report, onClose, onDelete }) => {
  const { user } = useAuth();
  const [liveState, setLiveState] = useState<any | null>(null);
  const [viewersCount, setViewersCount] = useState<number>(0);
  const [viewers, setViewers] = useState<any[]>([]);
  const [comments, setComments] = useState<any[]>(report.comments || []);
  const [commentInput, setCommentInput] = useState('');
  const [sendingComment, setSendingComment] = useState(false);
  const [floatingHearts, setFloatingHearts] = useState<{ id: number; right: number; emoji: string }[]>([]);
  const [reactionsCount, setReactionsCount] = useState<number>(report.reactionsCount || 0);
  const [muted, setMuted] = useState<boolean>(false);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [viewMode, setViewMode] = useState<'phone' | 'fullscreen'>('phone');

  const commentsEndRef = useRef<HTMLDivElement | null>(null);
  const liveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const spawnFloatingHeart = (emoji = 'LOVE') => {
    const id = Date.now() + Math.random();
    const right = 14 + Math.floor(Math.random() * 34);
    setFloatingHearts((prev) => [...prev.slice(-12), { id, right, emoji }]);
    setTimeout(() => {
      setFloatingHearts((prev) => prev.filter((h) => h.id !== id));
    }, 2000);
  };

  useEffect(() => {
    let active = true;
    const guestId =
      typeof window !== 'undefined'
        ? localStorage.getItem('wardsignal_guest_id') || 'guest-' + Math.random().toString(36).slice(2, 8)
        : 'guest';

    const viewerName = user?.name || 'Community Resident';

    api.reports
      .joinLive(report.id, {
        viewerName,
        viewerAvatar: user?.avatar,
        guestId
      })
      .then((state) => {
        if (!active || !state) return;
        setLiveState(state);
        if (typeof state.viewersCount === 'number') setViewersCount(state.viewersCount);
        if (Array.isArray(state.viewers)) setViewers(state.viewers);
        if (Array.isArray(state.comments)) setComments(state.comments);
        if (typeof state.reactionsCount === 'number') setReactionsCount(state.reactionsCount);
      })
      .catch(() => {});

    const pollInterval = setInterval(() => {
      api.reports
        .getLiveState(report.id)
        .then((state) => {
          if (!active || !state) return;
          setLiveState(state);
          if (typeof state.viewersCount === 'number') setViewersCount(state.viewersCount);
          if (Array.isArray(state.viewers)) setViewers(state.viewers);
          if (Array.isArray(state.comments)) setComments(state.comments);
          if (typeof state.reactionsCount === 'number') {
            if (state.reactionsCount > reactionsCount) {
              spawnFloatingHeart('LOVE');
            }
            setReactionsCount(state.reactionsCount);
          }
        })
        .catch(() => {});
    }, 2500);

    const timerInterval = setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);

    return () => {
      active = false;
      clearInterval(pollInterval);
      clearInterval(timerInterval);
    };
  }, [report.id]);

  useEffect(() => {
    commentsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [comments.length]);

  const rawVideoUrl = report.videoUrl || liveState?.report?.videoUrl || '';
  const resolvedVideoUrl =
    typeof rawVideoUrl === 'string' && rawVideoUrl.startsWith('/media/')
      ? `${API_BASE_URL}${rawVideoUrl}`
      : rawVideoUrl;

  const rawCover =
    report.coverImage ||
    (Array.isArray(report.imageUrls) && report.imageUrls[0]) ||
    '/images/awolowo-crater.jpg';
  const resolvedCover =
    typeof rawCover === 'string' && rawCover.startsWith('/media/')
      ? `${API_BASE_URL}${rawCover}`
      : rawCover;

  useEffect(() => {
    if (resolvedVideoUrl || liveState?.liveFrame) return;
    const canvas = liveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = resolvedCover;

    let animFrame: number;
    const start = performance.now();

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      const w = canvas.width;
      const h = canvas.height;
      ctx.save();
      ctx.fillStyle = '#090D16';
      ctx.fillRect(0, 0, w, h);

      if (img.complete && img.naturalWidth > 0) {
        const scale = 1.08 + Math.sin(t * 0.7) * 0.025;
        const offsetX = Math.sin(t * 1.1) * 14;
        const offsetY = Math.cos(t * 0.85) * 9;
        const drawW = w * scale;
        const drawH = h * scale;
        ctx.drawImage(img, (w - drawW) / 2 + offsetX, (h - drawH) / 2 + offsetY, drawW, drawH);
      }

      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, 'rgba(0,0,0,0.45)');
      grad.addColorStop(0.25, 'rgba(0,0,0,0.02)');
      grad.addColorStop(0.7, 'rgba(0,0,0,0.08)');
      grad.addColorStop(1, 'rgba(0,0,0,0.75)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.restore();
      animFrame = requestAnimationFrame(draw);
    };

    animFrame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animFrame);
  }, [resolvedVideoUrl, resolvedCover, liveState?.liveFrame]);

  const handleSendLiveComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentInput.trim() || sendingComment) return;
    const text = commentInput.trim();
    setCommentInput('');
    setSendingComment(true);

    const optimistic = {
      id: 'temp-' + Date.now(),
      userId: user?.id,
      userName: user?.name || 'Community Resident',
      userAvatar: user?.avatar,
      content: text,
      createdAt: new Date().toISOString()
    };
    setComments((prev) => [...prev, optimistic]);
    spawnFloatingHeart('LIKE');

    try {
      const res = await api.reports.addComment(report.id, {
        content: text,
        userName: user?.name || 'Community Resident'
      });
      if (Array.isArray(res.comments)) {
        setComments(res.comments);
      }
    } catch {
      // keep optimistic comment
    } finally {
      setSendingComment(false);
    }
  };

  const handleSendHeartReaction = async (reactionKind = 'LOVE') => {
    spawnFloatingHeart(reactionKind);
    setReactionsCount((c) => c + 1);
    try {
      await api.reports.react(report.id, { reactionType: reactionKind });
    } catch {}
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const reporterName = report.reporterName || 'Community Broadcaster';
  const isMyPost = Boolean(
    user &&
      (user.id === report.reporterId ||
        (user.name && reporterName.toLowerCase() === user.name.toLowerCase()))
  );
  const effectiveBroadcasterAvatar = isMyPost
    ? user?.avatar || report.reporterAvatar
    : report.reporterAvatar;
  const areaName = report.publicArea || report.location?.publicArea || 'Nigerian Community';
  const broadcastClock = formatClock(report.createdAt);
  const lastSeenAgo = formatAgo(report.updatedAt || report.createdAt);
  const canDeleteLive = Boolean(
    user &&
      (isMyPost || ['STAFF', 'SUPERVISOR', 'MODERATOR', 'ADMIN', 'SUPERADMIN'].includes(user.role))
  );

  const handleDeleteLive = async () => {
    if (!window.confirm('Are you sure you want to delete this live video post? This cannot be undone.')) {
      return;
    }
    try {
      await api.reports.delete(report.id);
      if (onDelete) onDelete(report.id);
      onClose();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Could not delete live video. Please try again.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/88 backdrop-blur-md p-2 sm:p-4 animate-fade-in">
      {/* Top Mode Switcher Bar (Mobile Phone App Pop-Up vs Fullscreen Cinema View) */}
      <div className="mb-2.5 flex items-center space-x-2 bg-slate-900/90 border border-white/15 px-3 py-1.5 rounded-full text-xs text-white shadow-lg">
        <button
          type="button"
          onClick={() => setViewMode('phone')}
          className={`px-3 py-1 rounded-full font-bold flex items-center space-x-1.5 transition-all cursor-pointer ${
            viewMode === 'phone'
              ? 'bg-[#008751] text-white shadow-xs'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Icon name="phone" className="w-3.5 h-3.5" />
          <span>Mobile App View</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('fullscreen')}
          className={`px-3 py-1 rounded-full font-bold flex items-center space-x-1.5 transition-all cursor-pointer ${
            viewMode === 'fullscreen'
              ? 'bg-[#008751] text-white shadow-xs'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Icon name="layers" className="w-3.5 h-3.5" />
          <span>Full Screen Theater</span>
        </button>
        {canDeleteLive && (
          <button
            type="button"
            onClick={handleDeleteLive}
            className="px-2.5 py-1 rounded-full bg-red-700 hover:bg-red-800 text-white font-bold flex items-center space-x-1 cursor-pointer"
            title="Delete this live video"
          >
            <Icon name="trash" className="w-3.5 h-3.5" />
            <span>Delete Live</span>
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="px-2.5 py-1 rounded-full bg-red-600/90 hover:bg-red-600 text-white font-bold cursor-pointer inline-flex items-center space-x-1"
        >
          <span>Close</span>
          <Icon name="x" className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Main Container: Either Realistic Mobile Phone App Frame or Full-Screen Widescreen Frame */}
      <div
        className={`relative overflow-hidden bg-slate-950 text-white flex flex-col justify-between transition-all duration-300 ${
          viewMode === 'phone'
            ? 'w-full max-w-[410px] h-[85vh] max-h-[790px] rounded-[42px] border-[7px] border-slate-800 shadow-[0_30px_90px_rgba(0,0,0,0.95)] ring-1 ring-white/20'
            : 'w-full max-w-5xl h-[86vh] rounded-3xl border border-white/15 shadow-2xl'
        }`}
      >
        {/* Background Video / Live Frame / Handheld Camera Stream */}
        <div className="absolute inset-0 bg-black flex items-center justify-center overflow-hidden">
          {liveState?.liveFrame ? (
            <img
              src={liveState.liveFrame}
              alt={report.title}
              className="w-full h-full object-cover"
            />
          ) : resolvedVideoUrl ? (
            <video
              src={resolvedVideoUrl}
              poster={resolvedCover}
              autoPlay
              loop
              controls
              muted={muted}
              playsInline
              className={`w-full h-full ${viewMode === 'phone' ? 'object-cover' : 'object-contain'}`}
            />
          ) : (
            <canvas
              ref={liveCanvasRef}
              width={640}
              height={960}
              className="w-full h-full object-cover"
            />
          )}
        </div>

        {/* TOP HEADER BAR (Includes Mobile Phone Status Bar in Phone Mode + Facebook Live Time & Last Seen) */}
        <div className="relative z-20 px-4 pt-2.5 pb-4 bg-gradient-to-b from-black/90 via-black/55 to-transparent pointer-events-none">
          {viewMode === 'phone' && (
            <div className="flex items-center justify-between text-[10px] font-bold text-white/85 px-2 pb-2">
              <span>{broadcastClock}</span>
              <div className="w-20 h-3.5 rounded-full bg-black border border-white/15" />
              <span>Fix9ja 5G • 100%</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pointer-events-auto">
            {/* Broadcaster Profile Pill */}
            <div className="flex items-center space-x-2.5 min-w-0 bg-black/55 backdrop-blur-md pr-3 py-1 pl-1 rounded-full border border-white/15">
              <div className="p-0.5 rounded-full bg-gradient-to-tr from-rose-500 via-red-500 to-amber-500 shrink-0">
                {effectiveBroadcasterAvatar ? (
                  <img
                    src={effectiveBroadcasterAvatar}
                    alt={reporterName}
                    className="w-8 h-8 rounded-full object-cover border border-black"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#008751] text-white font-bold text-xs flex items-center justify-center">
                    {reporterName.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center space-x-1">
                  <span className="text-xs font-extrabold text-white truncate max-w-[125px]">
                    {reporterName}
                  </span>
                  <Icon name="checkCircle" className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                </div>
                <div className="text-[10px] text-emerald-300 truncate max-w-[165px] flex items-center space-x-1">
                  <Icon name="clock" className="w-2.5 h-2.5 shrink-0" />
                  <span className="truncate">{broadcastClock} • Last seen {lastSeenAgo}</span>
                </div>
              </div>
            </div>

            {/* LIVE Badge + Real Viewer Counter + Controls */}
            <div className="flex items-center space-x-1.5 shrink-0">
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-gradient-to-r from-red-600 via-rose-600 to-pink-600 text-white text-[10px] font-black tracking-wider uppercase shadow-lg">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                <span>{Boolean(report.isLive) ? `LIVE • ${formatTimer(elapsedSec)}` : 'VIDEO'}</span>
              </span>

              <span
                className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-md bg-black/60 backdrop-blur-md border border-white/15 text-[11px] font-bold text-white"
                title="Active Live Viewers"
              >
                <Icon name="users" className="w-3.5 h-3.5 text-emerald-400" />
                <span>{viewersCount}</span>
              </span>

              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="p-2 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/15 transition-colors cursor-pointer"
                title={muted ? 'Unmute audio' : 'Mute audio'}
              >
                <Icon name="volume" className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full bg-black/55 hover:bg-red-600 text-white border border-white/15 transition-colors cursor-pointer"
                title="Close Live Viewer"
              >
                <Icon name="x" className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Pinned Incident Topic & Location Banner */}
          <div className="mt-2.5 px-3 py-2 rounded-2xl bg-black/60 backdrop-blur-md border border-white/15 flex items-center justify-between gap-2 pointer-events-auto">
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400 truncate flex items-center space-x-1">
                <Icon name="pin" className="w-3 h-3 shrink-0" />
                <span className="truncate">{areaName} • {report.categoryName || 'Civic Broadcast'}</span>
              </div>
              <div className="text-xs font-bold text-white truncate">{report.title}</div>
            </div>
            <Link
              href={`/report/${report.id}`}
              onClick={onClose}
              className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-[10px] font-bold text-white shrink-0 inline-flex items-center space-x-1"
            >
              <span>Details</span>
              <Icon name="arrowRight" className="w-3 h-3" />
            </Link>
          </div>
        </div>

        {/* FLOATING REACTIONS STREAM ON RIGHT */}
        <div className="absolute right-4 bottom-28 flex flex-col items-center space-y-2 pointer-events-none z-30">
          {floatingHearts.map((h) => (
            <div
              key={h.id}
              style={{ marginRight: `${h.right}px` }}
              className="w-10 h-10 rounded-full bg-black/40 backdrop-blur-xs flex items-center justify-center shadow-lg animate-bounce"
            >
              <ReactionBadge type={h.emoji} size="lg" />
            </div>
          ))}
        </div>

        {/* BOTTOM FACEBOOK LIVE COMMENTS & INTERACTION BAR */}
        <div className="relative z-20 p-4 bg-gradient-to-t from-black/95 via-black/75 to-transparent space-y-2.5">
          {/* Scrolling Real Live Chat Stream (Zero Dummy Comments) */}
          {comments.length > 0 && (
            <div className="max-h-36 overflow-y-auto space-y-1.5 pr-8 scrollbar-thin">
              {comments.slice(-8).map((c: any) => {
                const cName = c.userName || 'Resident';
                const isMe = Boolean(
                  user && (user.id === c.userId || (user.name && cName.toLowerCase() === user.name.toLowerCase()))
                );
                const cAvatar = isMe ? user?.avatar || c.userAvatar : c.userAvatar;
                return (
                  <div
                    key={c.id}
                    className="px-3 py-1.5 rounded-2xl bg-black/60 backdrop-blur-md border border-white/10 text-xs text-white flex items-start space-x-2"
                  >
                    {cAvatar ? (
                      <img
                        src={cAvatar}
                        alt={cName}
                        className="w-5 h-5 rounded-full object-cover shrink-0 mt-0.5"
                      />
                    ) : (
                      <div className="w-5 h-5 rounded-full bg-[#008751] text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {cName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <span className="font-extrabold text-emerald-300 mr-1.5">
                        {cName}:
                      </span>
                      <span className="text-white/95 break-words">{c.content}</span>
                      <span className="ml-2 text-[10px] text-white/50">{formatAgo(c.createdAt)}</span>
                    </div>
                  </div>
                );
              })}
              <div ref={commentsEndRef} />
            </div>
          )}

          {/* Comment Input + Heart / Fire Reactions */}
          <form onSubmit={handleSendLiveComment} className="flex items-center space-x-2 pt-1">
            <div className="relative flex-1">
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="Write a live comment..."
                className="w-full pl-4 pr-16 py-2.5 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-xs text-white placeholder-white/65 focus:outline-none focus:border-emerald-400"
              />
              <button
                type="submit"
                disabled={!commentInput.trim() || sendingComment}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1 rounded-full bg-[#008751] hover:bg-[#006B3F] disabled:opacity-40 text-white text-[11px] font-bold transition-colors cursor-pointer"
              >
                Send
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleSendHeartReaction('LOVE')}
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center shrink-0 transition-transform active:scale-125 cursor-pointer"
              title="Send Support Reaction"
            >
              <ReactionBadge type="LOVE" size="md" />
            </button>

            <button
              type="button"
              onClick={() => handleSendHeartReaction('FIRE')}
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center shrink-0 transition-transform active:scale-125 cursor-pointer"
              title="Urgent Reaction"
            >
              <ReactionBadge type="FIRE" size="md" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
