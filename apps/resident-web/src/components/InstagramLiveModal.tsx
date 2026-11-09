import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Icon } from './Icon';

interface InstagramLiveModalProps {
  report: any;
  onClose: () => void;
}

export const InstagramLiveModal: React.FC<InstagramLiveModalProps> = ({ report, onClose }) => {
  const { user } = useAuth();
  const [liveState, setLiveState] = useState<any | null>(null);
  const [viewersCount, setViewersCount] = useState<number>(18);
  const [viewers, setViewers] = useState<any[]>([]);
  const [comments, setComments] = useState<any[]>(report.comments || []);
  const [commentInput, setCommentInput] = useState('');
  const [sendingComment, setSendingComment] = useState(false);
  const [floatingHearts, setFloatingHearts] = useState<{ id: number; right: number; emoji: string }[]>([]);
  const [reactionsCount, setReactionsCount] = useState<number>(report.reactionsCount || 12);
  const [joinedBanner, setJoinedBanner] = useState<string>('');
  const [muted, setMuted] = useState<boolean>(false);
  const [elapsedSec, setElapsedSec] = useState<number>(42);

  const commentsEndRef = useRef<HTMLDivElement | null>(null);
  const liveCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const spawnFloatingHeart = (emoji = '❤️') => {
    const id = Date.now() + Math.random();
    const right = 14 + Math.floor(Math.random() * 34);
    setFloatingHearts((prev) => [...prev.slice(-12), { id, right, emoji }]);
    setTimeout(() => {
      setFloatingHearts((prev) => prev.filter((h) => h.id !== id));
    }, 2000);
  };

  // Join the Live Broadcast Room on mount and poll every 2.5s
  useEffect(() => {
    let active = true;
    const guestId =
      typeof window !== 'undefined'
        ? localStorage.getItem('wardsignal_guest_id') || 'guest-' + Math.random().toString(36).slice(2, 8)
        : 'guest';

    const viewerName = user?.name || 'Community Resident';
    setJoinedBanner(`You joined ${report.reporterName || 'Community'}'s live video`);
    setTimeout(() => {
      if (active) setJoinedBanner('');
    }, 4500);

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
        spawnFloatingHeart('❤️');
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
              spawnFloatingHeart('❤️');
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

  // Auto-scroll comments to bottom
  useEffect(() => {
    commentsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [comments.length]);

  // If the report doesn't have a recorded video blob or live webcam frame yet, render a smooth, realistic live camera feed canvas
  useEffect(() => {
    if (report.videoUrl || liveState?.liveFrame) return;
    const canvas = liveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    const fallbackSrc =
      report.coverImage ||
      (Array.isArray(report.imageUrls) && report.imageUrls[0]) ||
      '/images/awolowo-crater.jpg';
    img.src = fallbackSrc;

    let animFrame: number;
    let start = performance.now();

    const draw = (now: number) => {
      const t = (now - start) / 1000;
      const w = canvas.width;
      const h = canvas.height;
      ctx.save();
      ctx.fillStyle = '#090D16';
      ctx.fillRect(0, 0, w, h);

      if (img.complete && img.naturalWidth > 0) {
        // Subtle natural handheld camera pan & zoom
        const scale = 1.08 + Math.sin(t * 0.7) * 0.025;
        const offsetX = Math.sin(t * 1.1) * 14;
        const offsetY = Math.cos(t * 0.85) * 9;
        const drawW = w * scale;
        const drawH = h * scale;
        ctx.drawImage(img, (w - drawW) / 2 + offsetX, (h - drawH) / 2 + offsetY, drawW, drawH);
      }

      // Subtle live camera vignette & scanline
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
  }, [report.videoUrl, report.coverImage, liveState?.liveFrame]);

  const handleSendLiveComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentInput.trim() || sendingComment) return;
    const text = commentInput.trim();
    setCommentInput('');
    setSendingComment(true);

    const optimistic = {
      id: 'temp-' + Date.now(),
      userName: user?.name || 'Community Resident',
      userAvatar: user?.avatar,
      content: text,
      createdAt: new Date().toISOString()
    };
    setComments((prev) => [...prev, optimistic]);
    spawnFloatingHeart('💬');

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

  const handleSendHeartReaction = async (emoji = '❤️') => {
    spawnFloatingHeart(emoji);
    setReactionsCount((c) => c + 1);
    try {
      await api.reports.react(report.id, { reactionType: 'LIKE' });
    } catch {}
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const reporterName = report.reporterName || 'Community Broadcaster';
  const areaName = report.publicArea || report.location?.publicArea || 'Lagos Community';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-2 sm:p-4 animate-fade-in">
      <div className="relative w-full max-w-md h-[88vh] max-h-[760px] rounded-3xl overflow-hidden bg-slate-950 border border-white/15 shadow-[0_25px_80px_rgba(0,0,0,0.85)] flex flex-col justify-between text-white">
        {/* Background Video / Live Frame / Handheld Camera Stream */}
        <div className="absolute inset-0 bg-black flex items-center justify-center overflow-hidden">
          {liveState?.liveFrame ? (
            <img
              src={liveState.liveFrame}
              alt={report.title}
              className="w-full h-full object-cover"
            />
          ) : report.videoUrl ? (
            <video
              src={report.videoUrl}
              poster={report.coverImage}
              autoPlay
              loop
              muted={muted}
              playsInline
              className="w-full h-full object-cover"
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

        {/* TOP INSTAGRAM LIVE HEADER BAR */}
        <div className="relative z-20 p-4 bg-gradient-to-b from-black/85 via-black/45 to-transparent">
          <div className="flex items-center justify-between gap-2">
            {/* Broadcaster Profile Pill */}
            <div className="flex items-center space-x-2.5 min-w-0 bg-black/45 backdrop-blur-md pr-3 py-1 pl-1 rounded-full border border-white/15">
              <div className="p-0.5 rounded-full bg-gradient-to-tr from-rose-500 via-red-500 to-amber-500 shrink-0">
                {report.reporterAvatar ? (
                  <img
                    src={report.reporterAvatar}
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
                  <span className="text-xs font-extrabold text-white truncate max-w-[120px]">
                    {reporterName}
                  </span>
                  <Icon name="checkCircle" className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                </div>
                <div className="text-[10px] text-emerald-300 truncate max-w-[135px]">
                  📍 {areaName}
                </div>
              </div>
            </div>

            {/* LIVE Badge + Viewer Counter + Close */}
            <div className="flex items-center space-x-1.5 shrink-0">
              <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-gradient-to-r from-red-600 via-rose-600 to-pink-600 text-white text-[10px] font-black tracking-wider uppercase shadow-lg">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                <span>LIVE &bull; {formatTimer(elapsedSec)}</span>
              </span>

              <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-md bg-black/60 backdrop-blur-md border border-white/15 text-[11px] font-bold text-white">
                <Icon name="users" className="w-3.5 h-3.5 text-emerald-400" />
                <span>{viewersCount}</span>
              </span>

              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="p-2 rounded-full bg-black/50 hover:bg-black/75 text-white border border-white/15 transition-colors"
                title={muted ? 'Unmute audio' : 'Mute audio'}
              >
                <Icon name="volume" className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full bg-black/50 hover:bg-red-600 text-white border border-white/15 transition-colors"
                title="Leave Live Room"
              >
                <Icon name="x" className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Pinned Incident Topic Banner */}
          <div className="mt-2.5 px-3 py-2 rounded-2xl bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
                {report.categoryName || 'Live Incident Report'}
              </div>
              <div className="text-xs font-bold text-white truncate">{report.title}</div>
            </div>
            <Link
              href={`/report/${report.id}`}
              onClick={onClose}
              className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-[10px] font-bold text-white shrink-0"
            >
              Details →
            </Link>
          </div>

          {/* Active Viewer Avatars Strip */}
          {viewers.length > 0 && (
            <div className="mt-2 flex items-center space-x-1.5 overflow-x-auto pb-1">
              <span className="text-[10px] text-white/75 font-semibold mr-1">Watching now:</span>
              {viewers.slice(-5).map((v: any) => (
                <span
                  key={v.id}
                  className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-black/45 border border-white/15 text-[10px] text-emerald-200 font-semibold shrink-0"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span>{v.name}</span>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* FLOATING HEARTS STREAM ON RIGHT */}
        <div className="absolute right-4 bottom-28 flex flex-col items-center space-y-2 pointer-events-none z-30">
          {floatingHearts.map((h) => (
            <div
              key={h.id}
              style={{ marginRight: `${h.right}px` }}
              className="w-10 h-10 rounded-full bg-rose-600/85 text-white flex items-center justify-center text-base shadow-lg animate-bounce"
            >
              {h.emoji}
            </div>
          ))}
        </div>

        {/* BOTTOM INSTAGRAM LIVE COMMENTS & INTERACTION BAR */}
        <div className="relative z-20 p-4 bg-gradient-to-t from-black/95 via-black/75 to-transparent space-y-3">
          {joinedBanner && (
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-bold">
              <span>👋</span>
              <span>{joinedBanner}</span>
            </div>
          )}

          {/* Scrolling Live Chat Stream */}
          <div className="max-h-44 overflow-y-auto space-y-1.5 pr-12 scrollbar-thin">
            <div className="px-3 py-1.5 rounded-2xl bg-emerald-950/75 border border-emerald-500/30 text-[11px] text-emerald-200 font-medium">
              <strong className="text-emerald-400">Fix9ja Live Room:</strong> Welcome! Residents and field officers can watch and comment together in real time.
            </div>

            {comments.slice(-10).map((c: any) => (
              <div
                key={c.id}
                className="px-3 py-1.5 rounded-2xl bg-black/55 backdrop-blur-md border border-white/10 text-xs text-white flex items-start space-x-2"
              >
                {c.userAvatar ? (
                  <img
                    src={c.userAvatar}
                    alt={c.userName}
                    className="w-5 h-5 rounded-full object-cover shrink-0 mt-0.5"
                  />
                ) : (
                  <div className="w-5 h-5 rounded-full bg-[#008751] text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {(c.userName || 'R').charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <span className="font-extrabold text-emerald-300 mr-1.5">
                    {c.userName || 'Resident'}:
                  </span>
                  <span className="text-white/95 break-words">{c.content}</span>
                </div>
              </div>
            ))}
            <div ref={commentsEndRef} />
          </div>

          {/* Comment Input + Heart / Fire Reactions */}
          <form onSubmit={handleSendLiveComment} className="flex items-center space-x-2 pt-1">
            <div className="relative flex-1">
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="Comment on this live stream..."
                className="w-full pl-4 pr-16 py-2.5 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-xs text-white placeholder-white/65 focus:outline-none focus:border-emerald-400"
              />
              <button
                type="submit"
                disabled={!commentInput.trim() || sendingComment}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1 rounded-full bg-[#008751] hover:bg-[#006B3F] disabled:opacity-40 text-white text-[11px] font-bold transition-colors"
              >
                Send
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleSendHeartReaction('❤️')}
              className="w-10 h-10 rounded-full bg-rose-500/30 hover:bg-rose-500/50 border border-rose-400/50 flex items-center justify-center text-rose-400 shrink-0 transition-transform active:scale-125"
              title="Send Heart"
            >
              <Icon name="heart" fill="currentColor" className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => handleSendHeartReaction('🔥')}
              className="w-10 h-10 rounded-full bg-amber-500/30 hover:bg-amber-500/50 border border-amber-400/50 flex items-center justify-center text-sm shrink-0 transition-transform active:scale-125"
              title="Urgent Fire Reaction"
            >
              🔥
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
