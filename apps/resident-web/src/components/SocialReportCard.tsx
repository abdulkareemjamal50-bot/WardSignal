import React, { useState, useEffect, useRef } from 'react';
// @ts-ignore
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { api, API_BASE_URL, saveUserReactionLocal, getSavedUserReactions, saveLocalCommentForReport } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Icon, IconName, ReactionBadge, normalizeReactionKind } from './Icon';
import { InstagramLiveModal } from './InstagramLiveModal';
import { getDistinctReportPhoto } from '../utils/reportImages';

const FALLBACK_IMAGES: Record<string, string> = {
  'cat-roads': '/images/awolowo-crater.jpg',
  'cat-drainage': '/images/drainage.jpg',
  'cat-lighting': '/images/streetlight.jpg',
  'cat-waste': '/images/waste-sanitation.jpg'
};

export interface ReactionDefinition {
  type: string;
  emoji: string;
  label: string;
  color: string;
  bgColor: string;
  activeColor: string;
}

export const REACTION_TYPES: ReactionDefinition[] = [
  { type: 'LOVE', emoji: 'LOVE', label: 'Support', color: 'text-rose-500', bgColor: 'bg-rose-50', activeColor: 'text-rose-600' },
  { type: 'LIKE', emoji: 'LIKE', label: 'Endorse', color: 'text-[#008751]', bgColor: 'bg-emerald-50', activeColor: 'text-[#008751]' },
  { type: 'FIRE', emoji: 'FIRE', label: 'Urgent', color: 'text-amber-500', bgColor: 'bg-amber-50', activeColor: 'text-amber-600' },
  { type: 'CLAP', emoji: 'CLAP', label: 'Commend', color: 'text-blue-500', bgColor: 'bg-blue-50', activeColor: 'text-blue-600' },
  { type: 'BULB', emoji: 'BULB', label: 'Insight', color: 'text-yellow-500', bgColor: 'bg-yellow-50', activeColor: 'text-yellow-600' },
  { type: 'ALERT', emoji: 'ALERT', label: 'Critical', color: 'text-red-600', bgColor: 'bg-red-50', activeColor: 'text-red-700' },
];

export const QUICK_CIVIC_PHRASES = [
  { label: 'Urgent attention needed', text: 'This needs urgent attention from the local works crew. ' },
  { label: 'Confirmed in area', text: 'Confirmed — residents in this area are affected daily. ' },
  { label: 'Well documented', text: 'Clear report and evidence. Thank you for sharing. ' },
  { label: 'Commend field crew', text: 'Great job by the field team on addressing this. ' },
];

function getCategoryMeta(categoryName?: string, categoryId?: string): { icon: IconName; label: string } {
  const text = `${categoryName || ''} ${categoryId || ''}`.toLowerCase();
  if (text.includes('road') || text.includes('pothole')) return { icon: 'road', label: categoryName || 'Road Infrastructure' };
  if (text.includes('drain') || text.includes('flood') || text.includes('gutter')) return { icon: 'water', label: categoryName || 'Drainage & Flood' };
  if (text.includes('light') || text.includes('power') || text.includes('electric')) return { icon: 'bulb', label: categoryName || 'Power & Streetlight' };
  if (text.includes('waste') || text.includes('trash') || text.includes('refuse') || text.includes('sanitation')) return { icon: 'trash', label: categoryName || 'Waste & Sanitation' };
  if (text.includes('water') || text.includes('pipe')) return { icon: 'water', label: categoryName || 'Water Supply' };
  return { icon: 'layers', label: categoryName || 'Community Issue' };
}

function getStatusBadge(status: string) {
  switch (status) {
    case 'RESOLVED':
    case 'CLOSED':
      return {
        text: 'Fixed & Verified',
        dot: 'bg-emerald-500',
        pill: 'bg-emerald-50 text-emerald-800 border-emerald-200'
      };
    case 'IN_PROGRESS':
    case 'ASSIGNED':
      return {
        text: 'Work Underway',
        dot: 'bg-blue-500',
        pill: 'bg-blue-50 text-blue-800 border-blue-200'
      };
    default:
      return {
        text: 'Awaiting Crew',
        dot: 'bg-amber-500',
        pill: 'bg-amber-50 text-amber-800 border-amber-200'
      };
  }
}

function getGuestId(): string {
  if (typeof window === 'undefined') return 'guest';
  let id = localStorage.getItem('wardsignal_guest_id');
  if (!id) {
    id = 'guest-' + Math.random().toString(36).substring(2, 10);
    localStorage.setItem('wardsignal_guest_id', id);
  }
  return id;
}

function formatTimeAgo(dateStr: string) {
  if (!dateStr) return 'Just now';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  return new Date(dateStr).toLocaleDateString('en-NG', { month: 'short', day: 'numeric' });
}

function formatFacebookLiveMeta(createdAt?: string, updatedAt?: string, isLive?: boolean): string {
  if (!createdAt) return isLive ? 'Live Broadcast • Active now' : 'Recorded Video';
  try {
    const dt = new Date(createdAt);
    const timeStr = dt.toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit' });
    const seenAgo = formatTimeAgo(updatedAt || createdAt);
    return isLive
      ? `Broadcast ${timeStr} • Last seen ${seenAgo}`
      : `Recorded ${timeStr} • Last seen ${seenAgo}`;
  } catch {
    return 'Broadcast on Fix9ja';
  }
}

function extractImageUrls(report: any): string[] {
  const urls: string[] = [];
  if (Array.isArray(report.imageUrls)) {
    report.imageUrls.forEach((u: any) => {
      if (typeof u === 'string' && u.trim() && !u.trim().startsWith('/images/')) {
        urls.push(u);
      }
    });
  }
  if (urls.length === 0 && Array.isArray(report.images)) {
    report.images.forEach((item: any) => {
      if (typeof item === 'string' && item.trim() && !item.trim().startsWith('/images/')) {
        urls.push(item);
      } else if (item && typeof item.url === 'string' && item.url.trim() && !item.url.trim().startsWith('/images/')) {
        urls.push(item.url);
      }
    });
  }
  if (
    urls.length === 0 &&
    typeof report.coverImage === 'string' &&
    report.coverImage.trim() &&
    !report.coverImage.trim().startsWith('/images/')
  ) {
    urls.push(report.coverImage);
  }
  return urls;
}

interface SocialReportCardProps {
  report: any;
  onDelete?: (reportId: string) => void;
  hasActiveStory?: boolean;
  onViewStory?: () => void;
}

export const SocialReportCard: React.FC<SocialReportCardProps> = ({
  report,
  onDelete,
  hasActiveStory,
  onViewStory,
}) => {
  const { user } = useAuth();
  const commentInputRef = useRef<HTMLTextAreaElement | null>(null);
  const voiceNoteAudioRef = useRef<HTMLAudioElement | null>(null);

  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [isDeleted, setIsDeleted] = useState<boolean>(false);

  // Likes & Reactions (Advanced Multi-Reaction Tray)
  const [reactionsCount, setReactionsCount] = useState<number>(report.reactionsCount ?? 0);
  const [activeReaction, setActiveReaction] = useState<string | null>(report.userReaction || null);
  const [reactionsMap, setReactionsMap] = useState<Record<string, number>>(report.reactions || {});
  const [showReactionTray, setShowReactionTray] = useState<boolean>(false);
  const trayTimeoutRef = useRef<any>(null);
  const [bookmarked, setBookmarked] = useState<boolean>(false);
  const [heartBurst, setHeartBurst] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const savedIds: string[] = JSON.parse(localStorage.getItem('fix9ja_saved_posts_v1') || '[]');
      setBookmarked(Array.isArray(savedIds) && savedIds.includes(report.id));
    } catch {}
  }, [report.id]);

  const handleToggleBookmark = () => {
    setBookmarked((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        try {
          const savedIds: string[] = JSON.parse(localStorage.getItem('fix9ja_saved_posts_v1') || '[]');
          const list = Array.isArray(savedIds) ? savedIds : [];
          const updated = next
            ? Array.from(new Set([report.id, ...list]))
            : list.filter((id) => id !== report.id);
          localStorage.setItem('fix9ja_saved_posts_v1', JSON.stringify(updated));
        } catch {}
      }
      return next;
    });
  };

  // Comments State (Instagram / Facebook style)
  const [comments, setComments] = useState<any[]>(report.comments || []);
  const [commentsCount, setCommentsCount] = useState<number>(
    report.commentsCount ?? (report.comments?.length || 0)
  );
  const [showAllComments, setShowAllComments] = useState<boolean>(false);
  const [commentText, setCommentText] = useState<string>('');
  const [submittingComment, setSubmittingComment] = useState<boolean>(false);
  const [commentError, setCommentError] = useState<string | null>(null);
  const [likedComments, setLikedComments] = useState<Record<string, boolean>>({});
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [showEmojiKeyboard, setShowEmojiKeyboard] = useState<boolean>(false);
  const [emojiCategory, setEmojiCategory] = useState<'trending' | 'civic' | 'expressions'>('trending');

  const handleInsertEmoji = (emoji: string) => {
    setCommentText((prev) => prev + emoji);
    commentInputRef.current?.focus();
  };

  const handleDeleteComment = async (commentId: string) => {
    const confirmDelete = window.confirm('Are you sure you want to delete this comment?');
    if (!confirmDelete) return;

    const prevComments = comments;
    const prevCount = commentsCount;
    setComments((prev) => prev.filter((item) => item.id !== commentId));
    setCommentsCount((prev) => Math.max(0, prev - 1));

    try {
      const res = await api.reports.deleteComment(report.id, commentId);
      if (Array.isArray(res?.comments)) {
        setComments(res.comments);
        setCommentsCount(res.commentsCount ?? res.comments.length);
      }
    } catch (err: any) {
      setComments(prevComments);
      setCommentsCount(prevCount);
      alert(err.response?.data?.error || 'Could not delete comment. Please try again.');
    }
  };

  // Recorded Voice Note State
  const [playingVoiceNote, setPlayingVoiceNote] = useState<boolean>(false);

  // Share & Carousel State
  const [showShareMenu, setShowShareMenu] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [activeImageIdx, setActiveImageIdx] = useState<number>(0);
  const [showLiveRoom, setShowLiveRoom] = useState<boolean>(false);

  useEffect(() => {
    if (showShareMenu) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [showShareMenu]);

  useEffect(() => {
    setReactionsCount(report.reactionsCount ?? 0);
    setActiveReaction(report.userReaction || null);
    setReactionsMap(report.reactions || {});
    setComments(report.comments || []);
    setCommentsCount(report.commentsCount ?? (report.comments?.length || 0));
  }, [report.id, report.reactionsCount, report.userReaction, report.commentsCount]);

  const statusInfo = getStatusBadge(report.status);
  const categoryMeta = getCategoryMeta(report.categoryName, report.categoryId);
  const imageUrls = extractImageUrls(report);
  const areaName = report.publicArea || report.location?.publicArea || 'Nigerian Community';

  const handleSelectReaction = async (reactionType: string) => {
    setShowReactionTray(false);
    if (trayTimeoutRef.current) clearTimeout(trayTimeoutRef.current);

    const prevReaction = activeReaction;
    const prevCount = reactionsCount;
    const prevMap = { ...reactionsMap };

    const isCurrent = activeReaction === reactionType;
    const nextReaction = isCurrent ? null : reactionType;
    setActiveReaction(nextReaction);
    saveUserReactionLocal(report.id, nextReaction);

    setReactionsCount((prev) => {
      if (isCurrent) return Math.max(0, prev - 1);
      if (!activeReaction) return prev + 1;
      return prev;
    });

    setReactionsMap((prev) => {
      const updated = { ...prev };
      if (activeReaction && updated[activeReaction]) {
        updated[activeReaction] = Math.max(0, updated[activeReaction] - 1);
      }
      if (nextReaction) {
        updated[nextReaction] = (updated[nextReaction] || 0) + 1;
      }
      return updated;
    });

    try {
      const res = await api.reports.react(report.id, {
        reactionType: reactionType,
        guestId: getGuestId()
      });
      if (typeof res.reactionsCount === 'number') {
        setReactionsCount(res.reactionsCount);
      }
      if (res.reactions && typeof res.reactions === 'object') {
        setReactionsMap(res.reactions);
      }
      if ('userReaction' in res) {
        setActiveReaction(res.userReaction || null);
        saveUserReactionLocal(report.id, res.userReaction || null);
      } else if (typeof res.active === 'boolean') {
        const finalRx = res.active ? reactionType : null;
        setActiveReaction(finalRx);
        saveUserReactionLocal(report.id, finalRx);
      }
    } catch (err: any) {
      setActiveReaction(prevReaction);
      setReactionsCount(prevCount);
      setReactionsMap(prevMap);
      saveUserReactionLocal(report.id, prevReaction);
      alert(err?.response?.data?.error || 'Unable to save reaction to server. Please try again.');
    }
  };

  const handleToggleDefaultReaction = () => {
    if (activeReaction) {
      handleSelectReaction(activeReaction);
    } else {
      handleSelectReaction('LOVE');
    }
  };

  const handleOpenReactionTray = () => {
    if (trayTimeoutRef.current) clearTimeout(trayTimeoutRef.current);
    setShowReactionTray(true);
  };

  const handleCloseReactionTrayWithDelay = () => {
    trayTimeoutRef.current = setTimeout(() => {
      setShowReactionTray(false);
    }, 400);
  };

  const handleDoubleTapMedia = () => {
    setHeartBurst(true);
    setTimeout(() => setHeartBurst(false), 950);
    if (!activeReaction) {
      handleSelectReaction('LOVE');
    }
  };

  const handlePostComment = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmedContent = commentText.trim();
    if (!trimmedContent || submittingComment) return;
    setSubmittingComment(true);
    setCommentError(null);
    const authorDisplay = user?.name || (user?.email ? user.email.split('@')[0] : undefined);

    try {
      const res = await api.reports.addComment(report.id, {
        content: trimmedContent,
        userName: authorDisplay,
        guestId: getGuestId()
      });
      if (Array.isArray(res?.comments)) {
        setComments(res.comments);
        setCommentsCount(res.commentsCount ?? res.comments.length);
      } else if (res?.comment) {
        setComments((prev) => [...prev, res.comment]);
        setCommentsCount((prev) => prev + 1);
      }
      setCommentText('');
      setReplyingTo(null);
      setCommentError(null);
      setShowAllComments(true);
    } catch (err: any) {
      setCommentError(
        err?.response?.data?.error || 'Could not send comment. Check your connection and retry.'
      );
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleReplyToComment = (userName: string) => {
    const cleanName = userName || 'Neighbor';
    setReplyingTo(cleanName);
    setCommentText(`@${cleanName} `);
    setShowAllComments(true);
    setTimeout(() => {
      commentInputRef.current?.focus();
    }, 50);
  };

  const handleToggleCommentLike = (commentId: string) => {
    setLikedComments((prev) => ({
      ...prev,
      [commentId]: !prev[commentId]
    }));
  };

  const handleToggleVoiceNote = () => {
    if (!voiceNoteAudioRef.current) return;
    if (playingVoiceNote) {
      voiceNoteAudioRef.current.pause();
      setPlayingVoiceNote(false);
    } else {
      voiceNoteAudioRef.current.play().catch(() => {});
      setPlayingVoiceNote(true);
    }
  };

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/report/${report.id}`
      : `http://localhost:3000/report/${report.id}`;

  const shareText = `Community Report in ${areaName}: "${report.title}" (${statusInfo.text}) — View on Fix9ja:`;

  const handleCopyLink = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const isMyPost = Boolean(
    user &&
    (user.id === report.reporterId ||
      (user.email && report.reporterEmail && user.email.toLowerCase() === report.reporterEmail.toLowerCase()) ||
      (user.name && report.reporterName && user.name.toLowerCase() === report.reporterName.toLowerCase()))
  );
  const rawReporterName = isMyPost
    ? (user?.name || report.reporterName)
    : report.reporterName;
  const cleanEmailName = report.reporterEmail
    ? report.reporterEmail
        .split('@')[0]
        .replace(/\.?test\d+/gi, '')
        .replace(/\d+$/g, '')
        .replace(/[._-]/g, ' ')
        .trim()
        .replace(/\b\w/g, (l: string) => l.toUpperCase())
    : null;
  const reporterName =
    (rawReporterName &&
    !['Community Resident', 'Community Guest', 'Verified Resident', 'Citizen', 'Chidi Okafor'].includes(rawReporterName.trim())
      ? rawReporterName.trim()
      : null) ||
    (user?.name && isMyPost ? user.name : null) ||
    (cleanEmailName && !['Resident', 'Guest', 'User'].includes(cleanEmailName) ? cleanEmailName : null) ||
    rawReporterName ||
    'Resident';
  const reporterInitial = reporterName.charAt(0).toUpperCase();
  const effectiveReporterAvatar = isMyPost ? (user?.avatar || report.reporterAvatar) : report.reporterAvatar;

  // Allow post/live-video owner as well as Staff and Admin to delete
  const canDelete = Boolean(
    user && (isMyPost || ['STAFF', 'SUPERVISOR', 'MODERATOR', 'ADMIN', 'SUPERADMIN'].includes(user.role))
  );

  const handleDeletePost = async () => {
    if (!window.confirm('Are you sure you want to delete this community post? This cannot be undone.')) {
      return;
    }
    setIsDeleting(true);
    try {
      await api.reports.delete(report.id);
      setIsDeleted(true);
      if (onDelete) onDelete(report.id);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Could not delete post. Please try again.');
      setIsDeleting(false);
    }
  };

  const normalizedActive = activeReaction ? normalizeReactionKind(activeReaction) : null;
  const currentReactionDef = normalizedActive
    ? REACTION_TYPES.find((r) => r.type === normalizedActive)
    : undefined;
  const activeReactionPills = REACTION_TYPES.filter(
    (rx) =>
      Object.entries(reactionsMap).some(
        ([k, count]) => count > 0 && normalizeReactionKind(k) === rx.type
      ) || rx.type === normalizedActive
  );
  const displayPills = activeReactionPills.length > 0
    ? activeReactionPills.slice(0, 3)
    : (reactionsCount > 0 ? [REACTION_TYPES[0], REACTION_TYPES[1]] : []);

  if (isDeleted) {
    return null;
  }

  const isActuallyLive = Boolean(report.isLive) && !report.videoUrl;
  const isSavedReplay = !isActuallyLive && Boolean(report.videoUrl);

  return (
    <article className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden transition-all">
      {/* 1. Clean Civic-Social Post Header (Full Display Name + Zero Clipping on Mobile Web) */}
      <div className="px-3.5 sm:px-5 py-3.5 flex items-start justify-between gap-2.5 sm:gap-3">
        <div className="flex items-start space-x-3 min-w-0 flex-1">
          {/* Author Avatar with Clean Ring */}
          {hasActiveStory ? (
            <button
              type="button"
              onClick={onViewStory}
              className="relative p-0.5 rounded-full bg-gradient-to-tr from-[#008751] via-emerald-400 to-amber-400 ring-1 ring-[#008751]/40 hover:scale-105 active:scale-95 transition-all cursor-pointer shrink-0 group/story mt-0.5"
              title={`Tap to view ${reporterName}'s active status update`}
            >
              {effectiveReporterAvatar ? (
                <img
                  src={effectiveReporterAvatar}
                  alt={reporterName}
                  className="w-10 h-10 rounded-full object-cover border-2 border-white"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-[#147A52] text-white font-bold text-sm flex items-center justify-center border-2 border-white">
                  {reporterInitial}
                </div>
              )}
              <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#008751] border-2 border-white flex items-center justify-center shadow-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-white" />
              </span>
            </button>
          ) : (
            <div className={`p-0.5 rounded-full shrink-0 mt-0.5 ${isActuallyLive ? 'border-2 border-red-600' : 'border border-slate-200'}`}>
              {effectiveReporterAvatar ? (
                <img
                  src={effectiveReporterAvatar}
                  alt={reporterName}
                  className="w-10 h-10 rounded-full object-cover"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-[#147A52] text-white font-bold text-sm flex items-center justify-center">
                  {reporterInitial}
                </div>
              )}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5">
              {hasActiveStory ? (
                <button
                  type="button"
                  onClick={onViewStory}
                  className="font-bold text-sm text-slate-900 hover:text-[#008751] transition-colors break-words leading-snug cursor-pointer text-left"
                  title="View active status update"
                >
                  {reporterName}
                </button>
              ) : (
                <span className="font-bold text-sm text-slate-900 break-words leading-snug">
                  {reporterName}
                </span>
              )}

              <Icon name="checkCircle" className="w-3.5 h-3.5 text-[#008751] shrink-0" strokeWidth={2.2} />

              {isActuallyLive && (
                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold tracking-wide uppercase">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  <span>Live</span>
                </span>
              )}
              {isSavedReplay && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold tracking-wide uppercase">
                  Replay
                </span>
              )}
              <span className="text-xs text-slate-400 font-medium">&bull; {formatTimeAgo(report.createdAt)}</span>
            </div>

            <div className="flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-xs text-slate-500 mt-0.5">
              <span className="inline-flex items-center space-x-1 text-slate-600 font-medium truncate">
                <Icon name="pin" className="w-3.5 h-3.5 text-[#008751] shrink-0" />
                <span className="truncate">{areaName}</span>
              </span>
              <span>&bull;</span>
              <span className="inline-flex items-center space-x-1 text-slate-500 truncate">
                <Icon name={categoryMeta.icon} className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">{categoryMeta.label}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Clean Status Badge & Delete Control */}
        <div className="flex items-center space-x-2 shrink-0">
          <span
            className={`inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${statusInfo.pill}`}
          >
            <span className={`w-2 h-2 rounded-full ${statusInfo.dot}`} />
            <span>{statusInfo.text}</span>
          </span>

          {canDelete && (
            <button
              type="button"
              onClick={handleDeletePost}
              disabled={isDeleting}
              title="Delete this community post"
              className="p-1.5 rounded-full hover:bg-red-50 text-slate-400 hover:text-red-600 transition-colors"
            >
              <Icon name="trash" className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Instagram Live Alert & Join Banner (Only while live stream is active without saved replay yet) */}
      {Boolean(report.isLive) && !report.videoUrl && (
        <div className="bg-gradient-to-r from-red-600 via-rose-600 to-pink-600 px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-white shadow-xs">
          <div className="flex items-center space-x-3 min-w-0">
            <span className="relative flex h-3.5 w-3.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-white" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-extrabold uppercase tracking-wide flex items-center space-x-1.5 truncate">
                <span>Live Broadcast Incident Room</span>
                <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full font-bold">LIVE STREAM</span>
              </div>
              <p className="text-[11px] text-white/90 truncate">
                Residents are watching live. Tap to join, watch video, chat and react!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowLiveRoom(true)}
            className="px-4 py-2 rounded-full bg-white text-red-600 hover:bg-slate-100 font-extrabold text-xs shadow-md shrink-0 flex items-center space-x-1.5 transition-transform hover:scale-105"
          >
            <Icon name="radio" className="w-3.5 h-3.5 text-red-600" />
            <span>Watch Live Room</span>
          </button>
        </div>
      )}

      {/* 2. Media Showcase: Video Stream (Live / 5-Min Video) OR Photo Carousel */}
      {report.videoUrl ? (
        <div className="relative bg-slate-950 w-full group">
          <video
            src={report.videoUrl.startsWith('/') ? `${API_BASE_URL}${report.videoUrl}` : report.videoUrl}
            poster={imageUrls[0]?.startsWith('/') ? `${API_BASE_URL}${imageUrls[0]}` : imageUrls[0]}
            controls
            playsInline
            preload="metadata"
            className="w-full max-h-[500px] object-contain mx-auto bg-black"
          />
          <div className="absolute top-3.5 left-3.5 right-3.5 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
            <div className="flex items-center space-x-2">
              {Boolean(report.isLive) ? (
                <div className="px-3 py-1 rounded-full bg-red-600/95 backdrop-blur-xs text-white text-[11px] font-extrabold flex items-center space-x-1.5 shadow-sm">
                  <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                  <span>LIVE BROADCAST</span>
                </div>
              ) : (
                <div className="px-3 py-1 rounded-full bg-black/75 backdrop-blur-xs text-white text-[11px] font-bold flex items-center space-x-1.5">
                  <Icon name="video" className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Saved Replay</span>
                </div>
              )}
              <div className="px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-xs text-white/95 text-[11px] font-semibold hidden sm:block">
                {formatFacebookLiveMeta(report.createdAt, report.updatedAt, Boolean(report.isLive))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowLiveRoom(true)}
              className="pointer-events-auto px-3 py-1.5 rounded-full bg-[#008751] hover:bg-[#006B3F] text-white text-[11px] font-extrabold shadow-md flex items-center space-x-1.5 transition-transform hover:scale-105 cursor-pointer"
              title="Open Fullscreen Live Theater"
            >
              <Icon name="video" className="w-3.5 h-3.5 text-white" />
              <span>{Boolean(report.isLive) ? 'Watch Live Theater' : 'Fullscreen Replay'}</span>
            </button>
          </div>
        </div>
      ) : Boolean(report.isLive) ? (
        <div
          onClick={() => setShowLiveRoom(true)}
          className="relative bg-slate-950 w-full min-h-[260px] flex flex-col items-center justify-center p-6 text-center text-white cursor-pointer group overflow-hidden"
        >
          {imageUrls[0] && (
            <img
              src={imageUrls[0]}
              alt={report.title}
              className="absolute inset-0 w-full h-full object-cover opacity-55 group-hover:scale-105 transition-transform duration-500"
            />
          )}
          <div className="relative z-10 flex flex-col items-center space-y-3">
            <span className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-red-600 text-white text-xs font-black uppercase tracking-wider shadow-lg">
              <span className="w-2 h-2 rounded-full bg-white animate-ping" />
              <span>LIVE NOW</span>
            </span>
            <p className="text-sm font-bold text-white max-w-md drop-shadow">{report.title}</p>
            <span className="px-5 py-2.5 rounded-full bg-white text-red-600 font-extrabold text-xs shadow-xl inline-flex items-center space-x-2 group-hover:scale-105 transition-transform">
              <Icon name="radio" className="w-4 h-4" />
              <span>Tap to Watch Live Broadcast</span>
            </span>
          </div>
        </div>
      ) : (
        imageUrls.length > 0 && (
          <div
            className="relative bg-slate-900 w-full overflow-hidden select-none group cursor-pointer"
            onDoubleClick={handleDoubleTapMedia}
          >
            <img
              src={imageUrls[activeImageIdx] || imageUrls[0]}
              alt={report.title}
              className="w-full max-h-[380px] sm:max-h-[500px] object-cover transition-transform duration-300 group-hover:scale-[1.01]"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                if (!target.src.endsWith('/images/awolowo-crater.jpg')) {
                  target.src = '/images/awolowo-crater.jpg';
                }
              }}
            />

            {/* Double-Tap Heart Burst Overlay with Particles */}
            {heartBurst && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
                <div className="animate-heart-burst flex flex-col items-center select-none">
                  <div className="w-24 h-24 rounded-full bg-rose-500/30 backdrop-blur-xs flex items-center justify-center shadow-2xl ring-4 ring-white/60">
                    <Icon
                      name="heart"
                      fill="#EF4444"
                      className="w-16 h-16 text-rose-500 drop-shadow-2xl"
                    />
                  </div>
                  <span className="mt-2 px-3.5 py-1 rounded-full bg-black/75 backdrop-blur-md text-white font-extrabold text-xs uppercase tracking-wider shadow-lg inline-flex items-center space-x-1.5">
                    <ReactionBadge type="LOVE" size="xs" />
                    <span>Supported</span>
                  </span>
                </div>
              </div>
            )}

            {/* Multi-Photo Counter & Navigation */}
            {imageUrls.length > 1 && (
              <>
                <div className="absolute top-3.5 right-3.5 px-2.5 py-1 rounded-full bg-black/70 text-white text-xs font-semibold">
                  {activeImageIdx + 1} / {imageUrls.length}
                </div>
                {activeImageIdx > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveImageIdx((i) => i - 1)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-900 shadow-md flex items-center justify-center text-xs font-bold"
                    aria-label="Previous photo"
                  >
                    ‹
                  </button>
                )}
                {activeImageIdx < imageUrls.length - 1 && (
                  <button
                    type="button"
                    onClick={() => setActiveImageIdx((i) => i + 1)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-900 shadow-md flex items-center justify-center text-xs font-bold"
                    aria-label="Next photo"
                  >
                    ›
                  </button>
                )}
                <div className="absolute bottom-3.5 inset-x-0 flex justify-center space-x-1.5">
                  {imageUrls.map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === activeImageIdx ? 'w-5 bg-white' : 'w-1.5 bg-white/60'
                      }`}
                      aria-label={`Slide ${idx + 1}`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        )
      )}

      {/* 3. Recorded Resident Voice Note Waveform Player (Standalone Civic Audio Stage OR Attached Strip) */}
      {report.audioUrl && (
        (() => {
          const resolvedAudioUrl =
            typeof report.audioUrl === 'string' && report.audioUrl.startsWith('/')
              ? `${API_BASE_URL}${report.audioUrl}`
              : report.audioUrl;
          const isStandaloneVoice = !report.videoUrl && !report.isLive && imageUrls.length === 0;
          if (isStandaloneVoice) {
            return (
              <div className="px-5 py-5 bg-gradient-to-br from-[#022C22] via-[#064E3B] to-[#047857] text-white border-y border-emerald-900/40">
                <div className="flex items-center justify-between gap-2 mb-3.5">
                  <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-white/15 border border-emerald-400/40 text-[10px] font-extrabold uppercase tracking-wider text-emerald-200">
                    <Icon name="mic" className="w-3 h-3 text-emerald-300" />
                    <span>Civic Voice Report</span>
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-200/80 truncate">
                    {report.reporterName || 'Resident'} • {areaName}
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3.5">
                  <div className="flex items-center space-x-3 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={handleToggleVoiceNote}
                      className="w-12 h-12 rounded-full bg-[#10B981] hover:bg-[#059669] text-white flex items-center justify-center shrink-0 transition-all shadow-lg shadow-emerald-950/40"
                      aria-label={playingVoiceNote ? 'Pause voice note' : 'Play voice note'}
                    >
                      <Icon
                        name={playingVoiceNote ? 'pause' : 'play'}
                        fill="currentColor"
                        className="w-5 h-5"
                      />
                    </button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-end space-x-1 h-7">
                        {[36, 72, 52, 94, 60, 86, 44, 92, 68, 48, 82, 64, 96, 54, 76, 42, 84, 58, 70, 46].map((h, i) => (
                          <span
                            key={i}
                            style={{ height: `${playingVoiceNote ? Math.max(22, (h + i * 13) % 100) : h}%` }}
                            className={`flex-1 rounded-full transition-all duration-200 ${
                              playingVoiceNote ? 'bg-emerald-300 animate-pulse' : 'bg-white/35'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-[11px] font-medium text-emerald-100/80 mt-1.5">
                        {playingVoiceNote ? 'Playing resident voice report...' : 'Tap play to listen to full voice report'}
                      </p>
                    </div>
                  </div>
                  <audio
                    ref={voiceNoteAudioRef}
                    src={resolvedAudioUrl}
                    onEnded={() => setPlayingVoiceNote(false)}
                    onPause={() => setPlayingVoiceNote(false)}
                    onPlay={() => setPlayingVoiceNote(true)}
                    controls
                    preload="metadata"
                    className="h-9 w-full sm:w-[210px] rounded-lg"
                  />
                </div>
              </div>
            );
          }
          return (
            <div className="px-5 py-3 bg-emerald-50/70 dark:bg-emerald-950/35 border-b border-emerald-100 dark:border-emerald-900/40 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
              <div className="flex items-center space-x-3 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={handleToggleVoiceNote}
                  className="w-9 h-9 rounded-full bg-[#008751] hover:bg-[#006B3F] text-white flex items-center justify-center shrink-0 transition-colors shadow-xs"
                  aria-label={playingVoiceNote ? 'Pause voice note' : 'Play voice note'}
                >
                  <Icon
                    name={playingVoiceNote ? 'pause' : 'play'}
                    fill="currentColor"
                    className="w-4 h-4"
                  />
                </button>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#008751] dark:text-emerald-300 flex items-center space-x-1.5">
                    <Icon name="mic" className="w-3.5 h-3.5" />
                    <span>Attached Voice Note</span>
                  </div>
                  <div className="flex items-center space-x-1 mt-1 h-3">
                    {[40, 75, 55, 95, 60, 85, 45, 90, 70, 50, 80, 65, 95, 55, 75, 45].map((h, i) => (
                      <span
                        key={i}
                        style={{ height: `${playingVoiceNote ? Math.max(25, (h + i * 11) % 100) : h}%` }}
                        className={`w-1 rounded-full transition-all duration-200 ${
                          playingVoiceNote ? 'bg-[#008751] animate-pulse' : 'bg-[#008751]/45'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <audio
                ref={voiceNoteAudioRef}
                src={resolvedAudioUrl}
                onEnded={() => setPlayingVoiceNote(false)}
                onPause={() => setPlayingVoiceNote(false)}
                onPlay={() => setPlayingVoiceNote(true)}
                controls
                preload="metadata"
                className="h-8 w-full sm:w-auto sm:max-w-[220px]"
              />
            </div>
          );
        })()
      )}

      {/* 5. Modern Social Interaction & Reaction Bar */}
      <div className="px-5 pt-3 pb-2 border-t border-slate-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2 sm:space-x-3">
            {/* Reaction Pill with Floating Reactions Drawer (Facebook / LinkedIn / Slack style) */}
            <div
              className="relative"
              onMouseEnter={handleOpenReactionTray}
              onMouseLeave={handleCloseReactionTrayWithDelay}
            >
              {/* Floating Reaction Drawer */}
              {showReactionTray && (
                <div
                  className="absolute bottom-full left-0 mb-2.5 z-40 bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-full shadow-2xl px-3 py-2 flex items-center space-x-2 animate-reaction-pop ring-1 ring-slate-900/5 select-none"
                  onMouseEnter={handleOpenReactionTray}
                  onMouseLeave={handleCloseReactionTrayWithDelay}
                >
                  {REACTION_TYPES.map((rx) => {
                    const isSelected = normalizedActive === rx.type;
                    return (
                      <button
                        key={rx.type}
                        type="button"
                        onClick={() => handleSelectReaction(rx.type)}
                        className={`group/rx relative p-0.5 rounded-full transition-transform duration-150 hover:scale-125 active:scale-95 cursor-pointer flex items-center justify-center ${
                          isSelected ? 'ring-2 ring-[#008751] ring-offset-2' : ''
                        }`}
                        title={rx.label}
                      >
                        <ReactionBadge
                          type={rx.type}
                          size="lg"
                          className="transform transition-transform group-hover/rx:-translate-y-1"
                        />
                        {/* Floating Tooltip */}
                        <span className="absolute -top-7 left-1/2 -translate-x-1/2 bg-slate-900 text-white text-[10px] font-bold py-0.5 px-2 rounded-full opacity-0 group-hover/rx:opacity-100 transition-opacity pointer-events-none whitespace-nowrap shadow-md">
                          {rx.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Main Reaction Button */}
              <button
                type="button"
                onClick={handleToggleDefaultReaction}
                className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  currentReactionDef
                    ? `${currentReactionDef.bgColor} ${currentReactionDef.activeColor} ring-1 ring-black/5 shadow-2xs`
                    : 'text-slate-700 hover:text-rose-600 hover:bg-slate-100/70'
                }`}
                aria-label="React to report"
              >
                {currentReactionDef ? (
                  <>
                    <ReactionBadge
                      type={currentReactionDef.type}
                      size="sm"
                      className="animate-reaction-pop"
                    />
                    <span>{currentReactionDef.label}</span>
                  </>
                ) : (
                  <>
                    <Icon
                      name="heart"
                      className="w-[18px] h-[18px] text-slate-700 hover:text-rose-600 transition-colors"
                      strokeWidth={2}
                    />
                    <span>Endorse</span>
                  </>
                )}
                {reactionsCount > 0 && (
                  <span className={`text-[11px] px-1.5 py-0.2 rounded-full font-extrabold ${
                    currentReactionDef ? 'bg-white/80 text-slate-900 shadow-2xs' : 'bg-slate-100 text-slate-700'
                  }`}>
                    {reactionsCount}
                  </span>
                )}
              </button>
            </div>

            {/* Comment Button */}
            <button
              type="button"
              onClick={() => {
                setShowAllComments(true);
                setTimeout(() => commentInputRef.current?.focus(), 50);
              }}
              className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs sm:text-sm font-bold text-slate-700 hover:text-[#008751] hover:bg-slate-100/70 transition-colors cursor-pointer"
              aria-label="Comment on report"
            >
              <Icon name="comment" className="w-[18px] h-[18px]" strokeWidth={1.9} />
              <span>Comment</span>
              {commentsCount > 0 && (
                <span className="text-[11px] px-1.5 py-0.2 rounded-full bg-slate-100 text-slate-700 font-extrabold">
                  {commentsCount}
                </span>
              )}
            </button>

            {/* Share Button with Modern Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowShareMenu((prev) => !prev)}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-full text-xs sm:text-sm font-bold text-slate-700 hover:text-[#008751] hover:bg-slate-100/70 transition-colors cursor-pointer"
                aria-label="Share report"
              >
                <Icon name="send" className="w-4 h-4" strokeWidth={1.9} />
                <span>Share</span>
              </button>

              {showShareMenu && typeof document !== 'undefined' && createPortal(
                <div
                  className="fixed inset-0 top-0 left-0 w-screen h-[100dvh] z-[99999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 select-none"
                  onClick={() => setShowShareMenu(false)}
                >
                  <div
                    className="w-full max-w-sm bg-white border border-slate-200/90 rounded-3xl shadow-2xl p-4 sm:p-5 space-y-1.5 animate-emoji-tray"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="px-2 py-2 text-xs font-extrabold text-slate-500 uppercase tracking-wider flex items-center justify-between border-b border-slate-100 pb-2.5 mb-1">
                      <span>Share Incident Report</span>
                      <button
                        type="button"
                        onClick={() => setShowShareMenu(false)}
                        className="text-slate-400 hover:text-slate-700 cursor-pointer p-1 rounded-full hover:bg-slate-100"
                      >
                        <Icon name="x" className="w-4 h-4" />
                      </button>
                    </div>
                    {typeof navigator !== 'undefined' && 'share' in navigator && (
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.share({
                              title: report.title,
                              text: shareText,
                              url: shareUrl,
                            });
                            setShowShareMenu(false);
                          } catch {}
                        }}
                        className="w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-sm font-bold text-[#008751] transition-colors cursor-pointer"
                      >
                        <Icon name="share" className="w-4 h-4 text-[#008751]" />
                        <span>Share via Mobile Apps...</span>
                      </button>
                    )}
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(shareText + ' ' + shareUrl)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setShowShareMenu(false)}
                      className="flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl hover:bg-emerald-50 text-sm font-semibold text-slate-800 transition-colors"
                    >
                      <Icon name="phone" className="w-4 h-4 text-[#008751]" />
                      <span>WhatsApp</span>
                    </a>
                    <a
                      href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setShowShareMenu(false)}
                      className="flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl hover:bg-slate-100 text-sm font-semibold text-slate-800 transition-colors"
                    >
                      <Icon name="share" className="w-4 h-4 text-slate-800" />
                      <span>Post on X (Twitter)</span>
                    </a>
                    <a
                      href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setShowShareMenu(false)}
                      className="flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl hover:bg-blue-50 text-sm font-semibold text-slate-800 transition-colors"
                    >
                      <Icon name="globe" className="w-4 h-4 text-blue-600" />
                      <span>Facebook</span>
                    </a>
                    <a
                      href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setShowShareMenu(false)}
                      className="flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl hover:bg-sky-50 text-sm font-semibold text-slate-800 transition-colors"
                    >
                      <Icon name="send" className="w-4 h-4 text-sky-600" />
                      <span>Telegram</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      className="w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-2xl hover:bg-slate-100 text-sm font-semibold text-slate-800 text-left transition-colors cursor-pointer"
                    >
                      <Icon name={copiedLink ? 'check' : 'link'} className={`w-4 h-4 ${copiedLink ? 'text-[#008751]' : 'text-slate-600'}`} />
                      <span>{copiedLink ? 'Link Copied!' : 'Copy Direct Link'}</span>
                    </button>
                  </div>
                </div>,
                document.body
              )}
            </div>
          </div>

          {/* Bookmark Icon */}
          <button
            type="button"
            onClick={handleToggleBookmark}
            className={`p-2 rounded-full transition-colors cursor-pointer ${
              bookmarked ? 'text-[#008751] bg-emerald-50' : 'text-slate-400 hover:text-slate-900 hover:bg-slate-100/70'
            }`}
            aria-label={bookmarked ? 'Remove saved post' : 'Save post'}
            title={bookmarked ? 'Saved' : 'Save post'}
          >
            <Icon
              name="bookmark"
              fill={bookmarked ? 'currentColor' : 'none'}
              className="w-[18px] h-[18px]"
            />
          </button>
        </div>

        {/* Stacked Community Reactions Summary Bar (LinkedIn/Facebook Style) */}
        <div className="mt-2.5 flex items-center space-x-2 text-xs">
          {displayPills.length > 0 && (
            <div className="flex items-center -space-x-1.5">
              {displayPills.map((p, idx) => (
                <span
                  key={p.type}
                  style={{ zIndex: 10 - idx }}
                  className="w-5 h-5 rounded-full ring-2 ring-white dark:ring-slate-900 shadow-2xs flex items-center justify-center select-none"
                  title={p.label}
                >
                  <ReactionBadge type={p.type} size="sm" />
                </span>
              ))}
            </div>
          )}
          <span className="font-semibold text-slate-700">
            {reactionsCount > 0 ? (
              <>
                <strong className="text-slate-900 font-bold">{reactionsCount.toLocaleString()}</strong>{' '}
                {reactionsCount === 1 ? 'Community Endorsement' : 'Community Endorsements'}
                {activeReaction && (
                  <span className="text-[#008751] font-bold ml-1.5">· You endorsed this</span>
                )}
              </>
            ) : (
              <span className="text-slate-400 font-normal">Be the first to endorse this community report</span>
            )}
          </span>
        </div>
      </div>

      {/* 6. Post Caption & Official Agency Update */}
      <div className="px-5 pb-3 space-y-2">
        <div className="text-sm text-slate-800 leading-relaxed">
          <Link href={`/report/${report.id}`} className="font-bold text-slate-900 hover:text-[#008751] mr-1.5">
            {report.title}
          </Link>
          <span className="text-slate-600">{report.description}</span>
        </div>

        {(report.status === 'IN_PROGRESS' || report.status === 'ASSIGNED' || report.status === 'RESOLVED') && (
          <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 text-xs text-slate-800 flex items-start space-x-2.5">
            <Icon name="shield" className="w-4 h-4 text-[#008751] shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold text-[#008751]">
                {report.status === 'RESOLVED'
                  ? 'Official Update: Field repairs have been completed at this location.'
                  : 'Official Update: Field officers have been dispatched and work is underway.'}
              </span>
              {report.departmentName && (
                <span className="block text-slate-500 mt-0.5">
                  Assigned Unit: <strong>{report.departmentName}</strong>
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 7. Advanced Instagram / Facebook Threaded Comment Section */}
      <div className="px-5 pt-3 pb-4 bg-slate-50/50 border-t border-slate-100 space-y-3">
        {comments.length > 0 && (
          <div className="space-y-2.5">
            {comments.length > 2 && (
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowAllComments((prev) => !prev)}
                  className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                >
                  {showAllComments
                    ? 'Show fewer comments'
                    : `View all ${comments.length} comments`}
                </button>
                <span className="text-[11px] font-medium text-slate-400">Most Relevant</span>
              </div>
            )}

            {(showAllComments ? comments : comments.slice(-2)).map((c: any) => {
              const cName = c.userName || 'Community Member';
              const cInitial = cName.charAt(0).toUpperCase();
              const isCommentLiked = Boolean(likedComments[c.id]);
              const isMyComment = Boolean(
                user && (user.id === c.userId || (user.name && cName.toLowerCase() === user.name.toLowerCase()))
              );
              const effectiveCommentAvatar = isMyComment ? (user?.avatar || c.userAvatar) : c.userAvatar;

              return (
                <div key={c.id} className="flex items-start space-x-2.5 group">
                  {effectiveCommentAvatar ? (
                    <img
                      src={effectiveCommentAvatar}
                      alt={cName}
                      className="w-7 h-7 rounded-full object-cover shrink-0 mt-0.5"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-slate-800 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {cInitial}
                    </div>
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="inline-block bg-white border border-slate-200/80 rounded-2xl px-3.5 py-2 max-w-full shadow-2xs">
                      <div className="flex items-center space-x-1.5">
                        <span className="text-xs font-bold text-slate-900">{cName}</span>
                        <Icon name="checkCircle" className="w-3 h-3 text-[#008751]" />
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed break-words mt-0.5">
                        {c.content}
                      </p>
                    </div>

                    {/* Instagram Comment Micro-Actions: Like, Reply, and Delete */}
                    <div className="flex items-center space-x-3.5 mt-1 pl-2 text-[11px] font-semibold text-slate-400">
                      <span>{formatTimeAgo(c.createdAt)}</span>
                      <button
                        type="button"
                        onClick={() => handleToggleCommentLike(c.id)}
                        className={`inline-flex items-center space-x-1 hover:text-rose-500 transition-colors cursor-pointer ${
                          isCommentLiked ? 'text-rose-500 font-bold' : ''
                        }`}
                      >
                        <Icon
                          name="heart"
                          fill={isCommentLiked ? 'currentColor' : 'none'}
                          className="w-3 h-3"
                        />
                        <span>{isCommentLiked ? 'Liked' : 'Like'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReplyToComment(cName)}
                        className="hover:text-slate-700 transition-colors cursor-pointer"
                      >
                        Reply
                      </button>
                      {/* Delete comment: Admin / Moderator */}
                      {Boolean(user && ['ADMIN', 'SUPERADMIN', 'MODERATOR'].includes(user.role)) && (
                        <button
                          type="button"
                          onClick={() => handleDeleteComment(c.id)}
                          className="text-red-500 hover:text-red-700 flex items-center space-x-1 cursor-pointer transition-colors"
                          title="Delete this comment"
                        >
                          <Icon name="trash" className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Replying Indicator */}
        {replyingTo && (
          <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-emerald-50 text-[#008751] text-xs font-medium">
            <span>Replying to @{replyingTo}</span>
            <button
              type="button"
              onClick={() => {
                setReplyingTo(null);
                setCommentText('');
              }}
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <Icon name="x" className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Professional Civic Reactions & Quick Response Drawer */}
        {showEmojiKeyboard && (
          <div className="p-3.5 bg-white/95 backdrop-blur-md border border-slate-200/90 rounded-2xl shadow-xl space-y-3 animate-emoji-tray select-none">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-800">
                <Icon name="sparkle" className="w-3.5 h-3.5 text-[#008751]" />
                <span>Quick Reactions &amp; Civic Responses</span>
              </div>
              <button
                type="button"
                onClick={() => setShowEmojiKeyboard(false)}
                className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
                title="Close quick reactions"
              >
                <Icon name="x" className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {REACTION_TYPES.map((rx) => {
                const isSelected = normalizedActive === rx.type;
                return (
                  <button
                    key={rx.type}
                    type="button"
                    onClick={() => {
                      handleSelectReaction(rx.type);
                      setShowEmojiKeyboard(false);
                    }}
                    className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#008751] bg-emerald-50 text-[#008751]'
                        : 'border-slate-200/80 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <ReactionBadge type={rx.type} size="sm" />
                    <span className="truncate">{rx.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1 border-t border-slate-100">
              {QUICK_CIVIC_PHRASES.map((phrase) => (
                <button
                  key={phrase.label}
                  type="button"
                  onClick={() => {
                    handleInsertEmoji(phrase.text);
                    setShowEmojiKeyboard(false);
                  }}
                  className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-emerald-50 hover:text-[#008751] text-[11px] font-semibold text-slate-700 transition-colors cursor-pointer"
                >
                  + {phrase.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quick 1-Tap Reaction & Endorsement Bar */}
        <div className="flex items-center justify-between gap-2 py-1 px-1 overflow-x-auto scrollbar-none border-t border-slate-100/70 pt-2.5 text-xs">
          <div className="flex items-center space-x-1.5 shrink-0">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mr-1">React:</span>
            {REACTION_TYPES.map((rx) => {
              const isSelected = normalizedActive === rx.type;
              return (
                <button
                  key={rx.type}
                  type="button"
                  onClick={() => handleSelectReaction(rx.type)}
                  className={`inline-flex items-center space-x-1 px-2 py-1 rounded-full border transition-all cursor-pointer select-none ${
                    isSelected
                      ? 'border-[#008751] bg-emerald-50 text-[#008751] font-bold shadow-2xs scale-105'
                      : 'border-slate-200/80 hover:border-slate-300 bg-white text-slate-600 hover:scale-105'
                  }`}
                  title={rx.label}
                >
                  <ReactionBadge type={rx.type} size="xs" />
                  <span className="text-[11px] font-semibold hidden sm:inline">{rx.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Advanced Multiline Comment Composer (Enabled/Disabled Send, Loading & Inline Retry) */}
        <form onSubmit={handlePostComment} className="space-y-1.5 pt-1">
          <div className="flex items-end gap-2">
            <div className="w-8 h-8 rounded-full overflow-hidden bg-[#147A52] text-white text-xs font-bold flex items-center justify-center shrink-0 border border-emerald-600/30 mb-0.5">
              {user?.avatar ? (
                <img src={user.avatar} alt={user.name || 'User'} className="w-full h-full object-cover" />
              ) : user?.name ? (
                user.name.charAt(0).toUpperCase()
              ) : (
                <Icon name="user" className="w-4 h-4 text-white/90" />
              )}
            </div>

            <div
              className={`flex-1 min-w-0 flex items-end gap-1.5 rounded-2xl bg-white border px-3 py-1.5 shadow-2xs transition-colors ${
                commentError
                  ? 'border-red-400'
                  : commentText.trim()
                  ? 'border-[#147A52]/60 ring-1 ring-[#147A52]/15'
                  : 'border-slate-200/90'
              }`}
            >
              <textarea
                ref={commentInputRef}
                rows={1}
                placeholder={user ? 'Write a comment...' : 'Write a comment as resident...'}
                value={commentText}
                onChange={(e) => {
                  setCommentText(e.target.value);
                  if (commentError) setCommentError(null);
                  e.target.style.height = 'auto';
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 112)}px`;
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handlePostComment();
                  }
                }}
                className="flex-1 min-w-0 resize-none bg-transparent text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none py-1 leading-relaxed max-h-28"
              />
              <button
                type="button"
                onClick={() => setShowEmojiKeyboard((prev) => !prev)}
                className={`p-1.5 rounded-full text-slate-400 hover:text-amber-500 cursor-pointer transition-colors shrink-0 ${
                  showEmojiKeyboard ? 'text-amber-500' : ''
                }`}
                title="Quick reactions & phrases"
                aria-label="Open quick reactions"
              >
                <Icon name="smile" className="w-4 h-4" />
              </button>
              <button
                type="submit"
                disabled={submittingComment || !commentText.trim()}
                className={`p-2 rounded-full transition-colors shrink-0 ${
                  submittingComment || !commentText.trim()
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    : 'bg-[#147A52] hover:bg-[#006B3F] text-white cursor-pointer'
                }`}
                aria-label="Send comment"
              >
                {submittingComment ? (
                  <span className="block w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />
                ) : (
                  <Icon name="send" className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {commentError && (
            <div className="flex items-center justify-between gap-2 pl-10 pr-1 text-[11px] text-red-600 font-semibold">
              <span className="truncate">{commentError}</span>
              <button
                type="button"
                onClick={() => handlePostComment()}
                disabled={submittingComment}
                className="text-[#147A52] font-bold hover:underline shrink-0 cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}
        </form>
      </div>

      {/* Instagram Live Modal Overlay */}
      {showLiveRoom && (
        <InstagramLiveModal
          report={report}
          onClose={() => setShowLiveRoom(false)}
          onDelete={(deletedId) => {
            setShowLiveRoom(false);
            setIsDeleted(true);
            if (onDelete) onDelete(deletedId);
          }}
        />
      )}
    </article>
  );
};
