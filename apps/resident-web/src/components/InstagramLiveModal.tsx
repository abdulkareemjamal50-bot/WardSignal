import React, { useState, useEffect, useRef } from 'react';
// @ts-ignore
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { api, API_BASE_URL, LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED } from '../api/client';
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
  const [viewersCount, setViewersCount] = useState<number>(1);
  const [comments, setComments] = useState<any[]>(report.comments || []);
  const [commentInput, setCommentInput] = useState('');
  const [sendingComment, setSendingComment] = useState(false);
  const [floatingHearts, setFloatingHearts] = useState<{ id: number; right: number; emoji: string }[]>([]);
  const [reactionsCount, setReactionsCount] = useState<number>(report.reactionsCount || report.supportCount || 0);
  const [muted, setMuted] = useState<boolean>(false);
  const [isPlayingVideo, setIsPlayingVideo] = useState<boolean>(true);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [streamReconnectKey, setStreamReconnectKey] = useState<number>(0);
  const [useMjpegFallback, setUseMjpegFallback] = useState<boolean>(false);

  const commentsEndRef = useRef<HTMLDivElement | null>(null);
  const videoPlayerRef = useRef<HTMLVideoElement | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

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

    const viewerName = user?.name || (user?.email ? user.email.split('@')[0] : 'Resident');
    const shouldPollLive =
      Boolean(report.isLive) ||
      (LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED &&
        String(report.replayStatus || '').toUpperCase() === 'PROCESSING');

    let joinedLive = false;
    let pollInterval: ReturnType<typeof setInterval> | null = null;
    let timerInterval: ReturnType<typeof setInterval> | null = null;

    if (shouldPollLive) {
      joinedLive = Boolean(report.isLive);
      api.reports
        .joinLive(report.id, {
          viewerName,
          viewerAvatar: user?.avatar,
          guestId
        })
        .then((state) => {
          if (!active || !state) return;
          setLiveState(state);
          if (typeof state.viewersCount === 'number') setViewersCount(Math.max(0, state.viewersCount));
          if (Array.isArray(state.comments)) setComments(state.comments);
          if (typeof state.reactionsCount === 'number') setReactionsCount(state.reactionsCount);
        })
        .catch(() => {});

      let pollingInFlight = false;
      pollInterval = setInterval(() => {
        if (pollingInFlight) return;
        if (typeof document !== 'undefined' && document.hidden) return;
        pollingInFlight = true;
        api.reports
          .getLiveState(report.id, guestId, true)
          .then((state) => {
            if (!active || !state) return;
            setLiveState(state);
            if (typeof state.viewersCount === 'number') setViewersCount(Math.max(0, state.viewersCount));
            if (Array.isArray(state.comments)) setComments(state.comments);
            if (typeof state.reactionsCount === 'number') {
              setReactionsCount((prev) => {
                if (state.reactionsCount > prev) {
                  spawnFloatingHeart('LOVE');
                }
                return state.reactionsCount;
              });
            }
            // Stop polling immediately once the broadcast has finished (and is no longer PROCESSING when replay is enabled)
            const statusUpper = String(state.replayStatus || state.report?.replayStatus || '').toUpperCase();
            if (
              !state.isLive &&
              (!LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED || statusUpper !== 'PROCESSING') &&
              pollInterval
            ) {
              clearInterval(pollInterval);
              pollInterval = null;
            }
          })
          .catch(() => {})
          .finally(() => {
            pollingInFlight = false;
          });
      }, 2500);

      timerInterval = setInterval(() => {
        setElapsedSec((s) => s + 1);
      }, 1000);
    }

    return () => {
      active = false;
      if (pollInterval) clearInterval(pollInterval);
      if (timerInterval) clearInterval(timerInterval);
      if (joinedLive) {
        api.reports.leaveLive(report.id, { viewerId: guestId, guestId });
      }
    };
  }, [report.id]);

  useEffect(() => {
    commentsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [comments.length]);

  const rawVideoUrl = LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED
    ? liveState?.report?.videoUrl || report.videoUrl || ''
    : '';
  const resolvedVideoUrl =
    typeof rawVideoUrl === 'string' && rawVideoUrl.startsWith('/')
      ? `${API_BASE_URL}${rawVideoUrl}`
      : rawVideoUrl;

  const rawCover =
    liveState?.report?.coverImage ||
    report.coverImage ||
    (Array.isArray(report.imageUrls) && report.imageUrls[0]) ||
    undefined;
  const resolvedCover =
    typeof rawCover === 'string' && rawCover.startsWith('/')
      ? `${API_BASE_URL}${rawCover}`
      : rawCover;

  const isCurrentlyLive = Boolean(
    liveState?.isLive !== undefined ? liveState.isLive : report.isLive
  );

  const mjpegStreamUrl = `${API_BASE_URL}/api/reports/${report.id}/live-stream/?r=${streamReconnectKey}`;
  const binaryFrameUrl =
    liveState?.liveSeq && liveState.liveSeq > 0
      ? `${API_BASE_URL}/api/reports/${report.id}/live-frame/?seq=${liveState.liveSeq}`
      : null;

  useEffect(() => {
    const vid = videoPlayerRef.current;
    if (vid && resolvedVideoUrl) {
      vid.muted = muted;
      vid.play().then(() => setIsPlayingVideo(true)).catch(() => {
        // Browsers sometimes require muted autoplay first
        vid.muted = true;
        setMuted(true);
        vid.play().then(() => setIsPlayingVideo(true)).catch(() => setIsPlayingVideo(false));
      });
    }
  }, [resolvedVideoUrl]);

  const handleTogglePlayPause = () => {
    const vid = videoPlayerRef.current;
    if (!vid) return;
    if (vid.paused) {
      vid.play().then(() => setIsPlayingVideo(true)).catch(() => {});
    } else {
      vid.pause();
      setIsPlayingVideo(false);
    }
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (videoPlayerRef.current) {
      videoPlayerRef.current.muted = next;
    }
  };

  const handleSendLiveComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentInput.trim() || sendingComment) return;
    const text = commentInput.trim();
    setCommentInput('');
    setSendingComment(true);

    try {
      const res = await api.reports.addComment(report.id, {
        content: text,
        userName: user?.name || (user?.email ? user.email.split('@')[0] : 'Resident')
      });
      if (Array.isArray(res?.comments)) {
        setComments(res.comments);
      } else if (res?.comment) {
        setComments((prev) => [...prev, res.comment]);
      }
      spawnFloatingHeart('LIKE');
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Could not post live comment. Please try again.');
    } finally {
      setSendingComment(false);
    }
  };

  const handleSendHeartReaction = async (reactionKind = 'LOVE') => {
    spawnFloatingHeart(reactionKind);
    try {
      const res = await api.reports.react(report.id, { reactionType: reactionKind });
      if (typeof res?.reactionsCount === 'number') {
        setReactionsCount(res.reactionsCount);
      }
    } catch {}
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const reporterName =
    (report.reporterName && !['Chidi Okafor', 'Community Resident'].includes(report.reporterName)
      ? report.reporterName
      : null) ||
    (report.reporterEmail ? report.reporterEmail.split('@')[0] : 'Resident');
  const isMyPost = Boolean(
    user &&
      (user.id === report.reporterId ||
        (user.email && report.reporterEmail && user.email.toLowerCase() === report.reporterEmail.toLowerCase()) ||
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
  const canModerateComments = Boolean(
    user && ['ADMIN', 'SUPERADMIN', 'MODERATOR'].includes(user.role)
  );

  const handleDeleteLiveComment = async (commentId: string) => {
    if (!window.confirm('Delete this comment?')) return;
    try {
      const res = await api.reports.deleteComment(report.id, commentId);
      if (Array.isArray(res?.comments)) {
        setComments(res.comments);
      } else {
        setComments((prev) => prev.filter((c) => c.id !== commentId));
      }
    } catch (err: any) {
      alert(err?.response?.data?.error || 'Could not delete comment.');
    }
  };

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

  if (!mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 top-0 left-0 w-screen h-[100dvh] z-[99999] flex items-center justify-center bg-black/95 backdrop-blur-md p-0 md:p-6 overflow-hidden select-none animate-fade-in"
      onClick={onClose}
    >
      {/* Responsive Facebook Live / Instagram Live Container:
          - Mobile (< md): Full-screen 100dvh vertical stage with overlaid live chat
          - Desktop (>= md): Clean 12-column theater split (7-col Video Stage + 5-col Live Chat Sidebar) */}
      <div
        className="relative w-full h-full max-h-[100dvh] md:h-[85vh] md:max-h-[780px] md:max-w-5xl md:rounded-3xl overflow-hidden bg-slate-950 text-white border-0 md:border md:border-white/15 shadow-2xl flex flex-col md:grid md:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        {/* LEFT / MAIN STAGE: Live Video Stream or Saved Video Replay (7 cols on Desktop, Fullscreen on Mobile) */}
        <div className="relative flex-1 md:col-span-7 bg-black flex flex-col justify-between overflow-hidden h-full">
          {/* Video / Live Frame Surface */}
          <div className="absolute inset-0 flex items-center justify-center bg-black">
            {isCurrentlyLive ? (
              !useMjpegFallback && (liveState?.liveStreamUrl || liveState?.liveSeq > 0) ? (
                <>
                  <img
                    key={streamReconnectKey}
                    src={mjpegStreamUrl}
                    alt={report.title}
                    onError={() => {
                      if (streamReconnectKey < 3) {
                        setTimeout(() => setStreamReconnectKey((k) => k + 1), 1200);
                      } else {
                        setUseMjpegFallback(true);
                      }
                    }}
                    className="w-full h-full object-contain"
                  />
                  {liveState?.streamHealthy === false && (
                    <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 px-3 py-1 rounded-full bg-amber-600/90 text-white text-[11px] font-bold shadow">
                      Reconnecting to live stream...
                    </div>
                  )}
                </>
              ) : (binaryFrameUrl || liveState?.liveFrame) ? (
                <img
                  src={binaryFrameUrl || liveState.liveFrame}
                  alt={report.title}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="flex flex-col items-center justify-center p-8 text-center space-y-3">
                  <div className="w-14 h-14 rounded-full bg-red-600/20 border border-red-500/50 flex items-center justify-center text-red-500 animate-pulse">
                    <Icon name="radio" className="w-7 h-7" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-sm font-extrabold text-white flex items-center justify-center space-x-2">
                      <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                      <span>Connecting to live broadcast stream...</span>
                    </div>
                    <p className="text-xs text-slate-400">Receiving on-the-scene camera feed from broadcaster</p>
                  </div>
                </div>
              )
            ) : !LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED ? (
              <div className="relative w-full h-full flex items-center justify-center">
                {resolvedCover && (
                  <img
                    src={resolvedCover}
                    alt={report.title}
                    className="absolute inset-0 w-full h-full object-contain opacity-30"
                  />
                )}
                <div className="relative z-10 p-8 text-center space-y-3 max-w-sm">
                  <div className="w-16 h-16 rounded-full bg-white/10 border border-white/20 flex items-center justify-center mx-auto text-emerald-300">
                    <Icon name="radio" className="w-8 h-8" />
                  </div>
                  <p className="text-base font-extrabold text-white">Live Broadcast Ended</p>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    This live broadcast has ended. Replay playback is not enabled for ended broadcasts, but comments and report details remain available.
                  </p>
                </div>
              </div>
            ) : (liveState?.replayStatus || report.replayStatus) === 'PROCESSING' ? (
              <div className="p-8 text-center space-y-3">
                <div className="w-10 h-10 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin mx-auto" />
                <p className="text-sm font-bold text-white">Processing Live Replay...</p>
                <p className="text-xs text-slate-400 max-w-xs mx-auto">
                  This broadcast just ended and its MP4 replay is finishing upload to persistent storage.
                </p>
              </div>
            ) : resolvedVideoUrl ? (
              <video
                ref={videoPlayerRef}
                src={resolvedVideoUrl}
                poster={resolvedCover}
                autoPlay
                playsInline
                controls
                preload="metadata"
                muted={muted}
                onPlay={() => setIsPlayingVideo(true)}
                onPause={() => setIsPlayingVideo(false)}
                className="w-full h-full object-contain bg-black"
              />
            ) : (liveState?.replayStatus || report.replayStatus) === 'FAILED' ? (
              <div className="p-8 text-center space-y-3">
                <div className="w-16 h-16 rounded-full bg-slate-800 border border-white/15 flex items-center justify-center mx-auto text-slate-300">
                  <Icon name="video" className="w-8 h-8" />
                </div>
                <p className="text-sm font-bold text-white">Replay Unavailable</p>
                <p className="text-xs text-slate-400 max-w-xs mx-auto">
                  {liveState?.replayError || report.replayError || 'The replay video for this broadcast is unavailable.'}
                </p>
              </div>
            ) : resolvedCover ? (
              <img
                src={resolvedCover}
                alt={report.title}
                className="w-full h-full object-contain"
              />
            ) : (
              <div className="p-8 text-center space-y-3">
                <div className="w-16 h-16 rounded-full bg-red-600/20 border border-red-500/40 flex items-center justify-center mx-auto text-red-400">
                  <Icon name="video" className="w-8 h-8" />
                </div>
                <p className="text-sm font-bold text-white">{report.title}</p>
                <p className="text-xs text-slate-400 max-w-xs mx-auto">{report.description}</p>
              </div>
            )}

            {/* Tap to Watch Saved Video Overlay when Autoplay is Paused */}
            {!isCurrentlyLive && resolvedVideoUrl && !isPlayingVideo && (
              <button
                type="button"
                onClick={handleTogglePlayPause}
                className="absolute z-20 px-5 py-3 rounded-full bg-[#008751] hover:bg-[#006B3F] text-white border-2 border-white flex items-center space-x-2.5 shadow-2xl transition-transform hover:scale-105 cursor-pointer"
                aria-label="Tap to watch video replay"
              >
                <Icon name="play" fill="currentColor" className="w-5 h-5 ml-0.5" />
                <span className="text-xs font-extrabold uppercase tracking-wider">Tap to Watch Replay</span>
              </button>
            )}
          </div>

          {/* TOP BAR OVERLAY: Broadcaster Info, LIVE / SAVED REPLAY Badge, Viewers, Audio & Close */}
          <div className="relative z-20 p-3.5 sm:p-4 bg-gradient-to-b from-black/90 via-black/55 to-transparent">
            <div className="flex items-center justify-between gap-2">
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
                    <span className="text-xs font-extrabold text-white truncate max-w-[140px]">
                      {reporterName}
                    </span>
                    <Icon name="checkCircle" className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  </div>
                  <div className="text-[10px] text-emerald-300 truncate max-w-[180px] flex items-center space-x-1">
                    <Icon name="clock" className="w-2.5 h-2.5 shrink-0" />
                    <span className="truncate">{broadcastClock} • {lastSeenAgo}</span>
                  </div>
                </div>
              </div>

              {/* LIVE / REPLAY Badge + Viewers + Controls */}
              <div className="flex items-center space-x-1.5 shrink-0">
                {isCurrentlyLive ? (
                  <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-gradient-to-r from-red-600 via-rose-600 to-pink-600 text-white text-[10px] font-black tracking-wider uppercase shadow-lg">
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                    <span>LIVE • {formatTimer(elapsedSec)}</span>
                  </span>
                ) : LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED ? (
                  <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-[#008751] text-white text-[10px] font-black tracking-wider uppercase shadow-lg">
                    <Icon name="video" className="w-3 h-3" />
                    <span>SAVED REPLAY</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-slate-700 text-white text-[10px] font-black tracking-wider uppercase shadow-lg">
                    <Icon name="radio" className="w-3 h-3" />
                    <span>LIVE ENDED</span>
                  </span>
                )}

                <span
                  className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-md bg-black/60 backdrop-blur-md border border-white/15 text-[11px] font-bold text-white"
                  title="Viewers"
                >
                  <Icon name="users" className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{viewersCount}</span>
                </span>

                {resolvedVideoUrl && (
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    className="p-2 rounded-full bg-black/55 hover:bg-black/80 text-white border border-white/15 transition-colors cursor-pointer"
                    title={muted ? 'Unmute audio' : 'Mute audio'}
                  >
                    <Icon name={muted ? 'volumeMute' : 'volume'} className="w-4 h-4" />
                  </button>
                )}

                {canDeleteLive && (
                  <button
                    type="button"
                    onClick={handleDeleteLive}
                    className="p-2 rounded-full bg-red-600/80 hover:bg-red-600 text-white border border-white/15 transition-colors cursor-pointer"
                    title="Delete this live video post"
                  >
                    <Icon name="trash" className="w-4 h-4" />
                  </button>
                )}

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
            <div className="mt-2.5 px-3 py-2 rounded-2xl bg-black/60 backdrop-blur-md border border-white/15 flex items-center justify-between gap-2">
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

          {/* FLOATING REACTIONS STREAM */}
          <div className="absolute right-4 bottom-24 flex flex-col items-center space-y-2 pointer-events-none z-30">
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

          {/* MOBILE-ONLY OVERLAID LIVE CHAT & COMPOSER (< md) */}
          <div className="md:hidden relative z-20 p-3.5 pb-5 bg-gradient-to-t from-black/95 via-black/75 to-transparent space-y-2.5">
            {comments.length > 0 && (
              <div className="max-h-32 overflow-y-auto space-y-1.5 pr-4 scrollbar-thin">
                {comments.slice(-6).map((c: any) => {
                  const cName = c.userName || 'Resident';
                  return (
                    <div
                      key={c.id}
                      className="px-3 py-1.5 rounded-2xl bg-black/60 backdrop-blur-md border border-white/10 text-xs text-white flex items-start space-x-2"
                    >
                      <span className="font-extrabold text-emerald-300 shrink-0">{cName}:</span>
                      <span className="text-white/95 break-words flex-1">{c.content}</span>
                    </div>
                  );
                })}
              </div>
            )}

            <form onSubmit={handleSendLiveComment} className="flex items-center space-x-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder="Write a comment..."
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
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <ReactionBadge type="LOVE" size="md" />
              </button>
              <button
                type="button"
                onClick={() => handleSendHeartReaction('FIRE')}
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center shrink-0 cursor-pointer"
              >
                <ReactionBadge type="FIRE" size="md" />
              </button>
            </form>
          </div>
        </div>

        {/* RIGHT SIDEBAR (Desktop >= md): Authentic Facebook Live / Instagram Web Chat & Reactions Panel */}
        <div className="hidden md:flex md:col-span-5 flex-col justify-between bg-slate-900 border-l border-white/10 h-full">
          {/* Sidebar Header */}
          <div className="p-4 border-b border-white/10 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-extrabold text-white flex items-center space-x-2">
                <span>
                  {isCurrentlyLive
                    ? 'Live Community Chat'
                    : LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED
                    ? 'Broadcast Comments & Replay'
                    : 'Broadcast Comments'}
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-white/10 text-emerald-300 font-bold">
                  {comments.length}
                </span>
              </h3>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {reactionsCount} Community Endorsement{reactionsCount === 1 ? '' : 's'} • {areaName}
              </p>
            </div>
            {canDeleteLive && (
              <button
                type="button"
                onClick={handleDeleteLive}
                className="px-3 py-1.5 rounded-full bg-red-600/20 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/30 text-xs font-bold flex items-center space-x-1.5 transition-colors cursor-pointer"
              >
                <Icon name="trash" className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            )}
          </div>

          {/* Comments List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {comments.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 space-y-2 py-12">
                <Icon name="comment" className="w-8 h-8 text-slate-600" />
                <p className="text-xs font-semibold text-slate-300">No comments yet</p>
                <p className="text-[11px] text-slate-500 max-w-xs">
                  Be the first to comment or react to this community broadcast.
                </p>
              </div>
            ) : (
              comments.map((c: any) => {
                const cName = c.userName || 'Resident';
                const isMe = Boolean(
                  user && (user.id === c.userId || (user.name && cName.toLowerCase() === user.name.toLowerCase()))
                );
                const cAvatar = isMe ? user?.avatar || c.userAvatar : c.userAvatar;
                return (
                  <div
                    key={c.id}
                    className="p-3 rounded-2xl bg-slate-800/80 border border-white/10 text-xs text-white flex items-start space-x-2.5"
                  >
                    {cAvatar ? (
                      <img
                        src={cAvatar}
                        alt={cName}
                        className="w-7 h-7 rounded-full object-cover shrink-0 mt-0.5"
                      />
                    ) : (
                      <div className="w-7 h-7 rounded-full bg-[#008751] text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        {cName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-emerald-300">{cName}</span>
                        <div className="flex items-center space-x-2">
                          <span className="text-[10px] text-slate-400">{formatAgo(c.createdAt)}</span>
                          {canModerateComments && c.id && (
                            <button
                              type="button"
                              onClick={() => handleDeleteLiveComment(c.id)}
                              className="text-red-400 hover:text-red-300 p-0.5 cursor-pointer"
                              title="Delete comment"
                            >
                              <Icon name="trash" className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-white/95 break-words mt-1 leading-relaxed">{c.content}</p>
                    </div>
                  </div>
                );
              })
            )}
            <div ref={commentsEndRef} />
          </div>

          {/* Desktop Comment Input & Quick Reaction Bar */}
          <div className="p-4 border-t border-white/10 bg-slate-950/60 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-400">React to Broadcast:</span>
              <div className="flex items-center space-x-1.5">
                {['LOVE', 'LIKE', 'FIRE', 'CLAP', 'ALERT'].map((rx) => (
                  <button
                    key={rx}
                    type="button"
                    onClick={() => handleSendHeartReaction(rx)}
                    className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 transition-transform hover:scale-110 active:scale-95 cursor-pointer"
                    title={rx}
                  >
                    <ReactionBadge type={rx} size="sm" />
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSendLiveComment} className="flex items-center space-x-2">
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="Write a comment..."
                className="flex-1 px-4 py-2.5 rounded-full bg-slate-800 border border-white/15 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-400"
              />
              <button
                type="submit"
                disabled={!commentInput.trim() || sendingComment}
                className="px-4 py-2.5 rounded-full bg-[#008751] hover:bg-[#006B3F] disabled:opacity-40 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
              >
                Send
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
