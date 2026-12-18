import React, { useState, useEffect, useRef } from 'react';
// @ts-ignore
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  api,
  API_BASE_URL,
  LIVE_VIDEO_AND_REPLAY_ENABLED,
  LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED,
  saveUserReactionLocal,
  getSavedUserReactions,
  saveLocalCommentForReport,
} from '../api/client';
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
        dot: 'bg-[#10B981]',
        pill: 'bg-emerald-50 text-emerald-800 border-emerald-200'
      };
    case 'IN_PROGRESS':
    case 'ASSIGNED':
      return {
        text: 'Work Underway',
        dot: 'bg-[#3B82F6]',
        pill: 'bg-blue-50 text-blue-800 border-blue-200'
      };
    default:
      return {
        text: 'Awaiting Crew',
        dot: 'bg-[#F59E0B]',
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

function formatHeaderDateTime(dateStr?: string): string {
  if (!dateStr) return 'Just now';
  const dt = new Date(dateStr);
  if (Number.isNaN(dt.getTime())) return 'Just now';
  const rel = formatTimeAgo(dateStr);
  try {
    const timePart = dt.toLocaleTimeString('en-NG', {
      hour: 'numeric',
      minute: '2-digit',
    });
    const datePart = dt.toLocaleDateString('en-NG', {
      month: 'short',
      day: 'numeric',
    });
    if (rel === 'Just now') return `Just now · ${timePart}`;
    if (rel.endsWith('m') || rel.endsWith('h')) return `${rel} ago · ${timePart}`;
    if (rel.endsWith('d')) return `${rel} ago · ${datePart}, ${timePart}`;
    return `${datePart} · ${timePart}`;
  } catch {
    return rel;
  }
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
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState<string>('');
  const [savingCommentEdit, setSavingCommentEdit] = useState<boolean>(false);
  const [flagModalTarget, setFlagModalTarget] = useState<{
    type: 'post' | 'comment';
    commentId?: string;
    label: string;
  } | null>(null);
  const [flagCategory, setFlagCategory] = useState<'HATE_SPEECH' | 'FRAUD' | 'HARASSMENT' | 'SPAM' | 'OTHER'>('HATE_SPEECH');
  const [flagReason, setFlagReason] = useState<string>('');
  const [submittingFlag, setSubmittingFlag] = useState<boolean>(false);
  const [flagFeedback, setFlagFeedback] = useState<string | null>(null);

  const handleInsertEmoji = (emoji: string) => {
    setCommentText((prev) => prev + emoji);
    commentInputRef.current?.focus();
  };

  const handleStartEditComment = (comment: any) => {
    setEditingCommentId(comment.id);
    setEditingCommentText(comment.content || '');
  };

  const handleCancelEditComment = () => {
    setEditingCommentId(null);
    setEditingCommentText('');
  };

  const handleSaveEditComment = async (commentId: string) => {
    const trimmed = editingCommentText.trim();
    if (!trimmed || savingCommentEdit) return;
    setSavingCommentEdit(true);
    try {
      const res = await api.reports.editComment(report.id, commentId, trimmed);
      if (Array.isArray(res?.comments)) {
        setComments(res.comments);
        setCommentsCount(res.commentsCount ?? res.comments.length);
      } else {
        setComments((prev) =>
          prev.map((item) => (item.id === commentId ? { ...item, content: trimmed } : item))
        );
      }
      setEditingCommentId(null);
      setEditingCommentText('');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Could not update comment. Please try again.');
    } finally {
      setSavingCommentEdit(false);
    }
  };

  const handleSubmitFlag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!flagModalTarget || submittingFlag) return;
    setSubmittingFlag(true);
    try {
      await api.reports.flag(report.id, {
        category: flagCategory,
        reason: flagReason.trim() || undefined,
        commentId: flagModalTarget.commentId,
      });
      setFlagModalTarget(null);
      setFlagReason('');
      setFlagFeedback('Submitted to Admin moderation team for review.');
      setTimeout(() => setFlagFeedback(null), 5000);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Could not submit report. Please sign in and try again.');
    } finally {
      setSubmittingFlag(false);
    }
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

  // Recorded Voice Note State (custom green-only player — no native white audio bar)
  const [playingVoiceNote, setPlayingVoiceNote] = useState<boolean>(false);
  const [voiceCurrentTime, setVoiceCurrentTime] = useState<number>(0);
  const [voiceDuration, setVoiceDuration] = useState<number>(0);
  const [voiceMuted, setVoiceMuted] = useState<boolean>(false);
  const [warningSentTo, setWarningSentTo] = useState<string | null>(null);

  const formatAudioTime = (secs: number): string => {
    if (!Number.isFinite(secs) || secs < 0) return '0:00';
    const total = Math.floor(secs);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  // Share & Carousel State
  const [showShareMenu, setShowShareMenu] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [activeImageIdx, setActiveImageIdx] = useState<number>(0);
  const [showLiveRoom, setShowLiveRoom] = useState<boolean>(false);
  const [avatarLoadError, setAvatarLoadError] = useState<boolean>(false);
  const [videoPlaybackError, setVideoPlaybackError] = useState<boolean>(false);
  const [videoRetryNonce, setVideoRetryNonce] = useState<number>(0);

  useEffect(() => {
    if (showShareMenu || flagModalTarget) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [showShareMenu, flagModalTarget]);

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
  const rawAreaName = report.publicArea || report.location?.publicArea || '';
  const areaName = (() => {
    const trimmed = typeof rawAreaName === 'string' ? rawAreaName.trim() : '';
    const isRawGps = /^gps\s*pin\b/i.test(trimmed) || /^-?\d+\.\d+\s*,\s*-?\d+\.\d+$/.test(trimmed);
    if (trimmed && !isRawGps) return trimmed;
    const lat = Number(report.latitude ?? report.location?.latitude);
    const lng = Number(report.longitude ?? report.location?.longitude);
    if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
      const hubs = [
        { name: 'Command / Alimosho, Lagos State', lat: 6.6496, lng: 3.3137 },
        { name: 'Ikeja, Lagos State', lat: 6.6018, lng: 3.3515 },
        { name: 'Lekki, Lagos State', lat: 6.4474, lng: 3.4723 },
        { name: 'Victoria Island, Lagos State', lat: 6.4281, lng: 3.4219 },
        { name: 'Surulere, Lagos State', lat: 6.4969, lng: 3.3563 },
        { name: 'Yaba, Lagos State', lat: 6.5158, lng: 3.3792 },
        { name: 'Abuja (FCT)', lat: 9.0765, lng: 7.3986 },
        { name: 'Port Harcourt, Rivers State', lat: 4.8156, lng: 7.0498 },
        { name: 'Kano, Kano State', lat: 12.0022, lng: 8.592 },
        { name: 'Ibadan, Oyo State', lat: 7.3775, lng: 3.947 },
        { name: 'Enugu, Enugu State', lat: 6.4474, lng: 7.51 },
        { name: 'Kaduna, Kaduna State', lat: 10.5105, lng: 7.4165 },
        { name: 'Benin City, Edo State', lat: 6.335, lng: 5.6037 },
        { name: 'Abeokuta, Ogun State', lat: 7.1475, lng: 3.3619 },
        { name: 'Uyo, Akwa Ibom State', lat: 5.0377, lng: 7.9128 },
        { name: 'Owerri, Imo State', lat: 5.4836, lng: 7.0333 },
        { name: 'Ilorin, Kwara State', lat: 8.4799, lng: 4.5418 },
        { name: 'Jos, Plateau State', lat: 9.8965, lng: 8.8583 },
      ];
      let best = hubs[0];
      let bestDist = Infinity;
      for (const h of hubs) {
        const d = Math.hypot(lat - h.lat, lng - h.lng);
        if (d < bestDist) {
          bestDist = d;
          best = h;
        }
      }
      return best.name;
    }
    return 'Nigerian Community';
  })();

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
      const status = err?.response?.status;
      if (status === 401 || status === 403) {
        alert('Please sign in to react to community reports.');
      } else {
        alert(
          err?.response?.data?.error ||
            err?.response?.data?.detail ||
            'Unable to save reaction to server. Please try again.'
        );
      }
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
      const status = err?.response?.status;
      if (status === 401 || status === 403) {
        setCommentError('Please sign in to post a comment.');
      } else {
        setCommentError(
          err?.response?.data?.error ||
            err?.response?.data?.detail ||
            'Could not send comment. Check your connection and retry.'
        );
      }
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

  const handleToggleVoiceMute = () => {
    if (!voiceNoteAudioRef.current) return;
    const nextMuted = !voiceMuted;
    voiceNoteAudioRef.current.muted = nextMuted;
    setVoiceMuted(nextMuted);
  };

  const handleSeekVoiceNote = (barIndex: number, totalBars: number) => {
    const audio = voiceNoteAudioRef.current;
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const ratio = Math.min(1, Math.max(0, (barIndex + 0.5) / totalBars));
    audio.currentTime = ratio * audio.duration;
    setVoiceCurrentTime(audio.currentTime);
    if (!playingVoiceNote) {
      audio.play().catch(() => {});
      setPlayingVoiceNote(true);
    }
  };

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/report/${report.id}`
      : `/report/${report.id}`;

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
  const showAvatarImage = Boolean(effectiveReporterAvatar && !avatarLoadError);

  useEffect(() => {
    setAvatarLoadError(false);
  }, [effectiveReporterAvatar]);

  const isAdmin = Boolean(user && ['ADMIN', 'SUPERADMIN'].includes(user.role));

  // Only post owner OR Administrator can delete a post (Staff cannot moderate/delete others' posts)
  const canDelete = Boolean(user && (isMyPost || isAdmin));

  const handleWarnUserForHateSpeech = async (
    targetUserId: string | undefined,
    targetName: string,
    commentId?: string
  ) => {
    if (!isAdmin || !targetUserId) return;
    const reason = window.prompt(
      `Send an official Hate Speech / Community Guidelines warning to ${targetName}:`,
      'Community Guidelines Warning: Hate speech, harassment, or abusive content is strictly prohibited on Fix9ja. Continued violations may lead to account removal.'
    );
    if (reason === null) return;
    try {
      await api.users.warnUser(targetUserId, {
        category: 'HATE_SPEECH',
        reason: reason.trim() || undefined,
        reportId: report.id,
        commentId,
      });
      setWarningSentTo(targetName);
      setTimeout(() => setWarningSentTo(null), 3500);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Could not send warning. Admin access is required.');
    }
  };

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

  const replayStatus = String(report.replayStatus || '').toUpperCase();
  const showActiveLive = LIVE_VIDEO_AND_REPLAY_ENABLED;
  const isActuallyLive = showActiveLive && Boolean(report.isLive) && !report.videoUrl;
  const isEndedLiveBroadcast =
    !report.isLive &&
    (Boolean(report.liveEndedAt) ||
      replayStatus === 'PROCESSING' ||
      replayStatus === 'FAILED' ||
      /^\s*live\b/i.test(String(report.title || '')));
  const isProcessingReplay =
    LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED && !isActuallyLive && replayStatus === 'PROCESSING';
  const isFailedReplay =
    LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED && !isActuallyLive && replayStatus === 'FAILED';
  const isSavedReplay =
    LIVE_REPLAY_SAVING_AND_PLAYBACK_ENABLED &&
    !isActuallyLive &&
    !isProcessingReplay &&
    !isFailedReplay &&
    Boolean(report.videoUrl) &&
    isEndedLiveBroadcast;
  const showNonLiveVideo =
    showActiveLive &&
    !isActuallyLive &&
    Boolean(report.videoUrl) &&
    !isEndedLiveBroadcast &&
    replayStatus !== 'PROCESSING' &&
    replayStatus !== 'FAILED';
  const showVideoPlayer =
    (isSavedReplay || showNonLiveVideo) && !videoPlaybackError && !isFailedReplay;
  const profileHref = isMyPost ? '/profile' : `/report/${report.id}`;

  const renderAvatarContent = (sizeClass: string, bordered = false) =>
    showAvatarImage ? (
      <img
        src={effectiveReporterAvatar}
        alt={reporterName}
        onError={() => setAvatarLoadError(true)}
        className={`${sizeClass} rounded-full object-cover block ${bordered ? 'border-2 border-white' : ''}`}
      />
    ) : (
      <div
        className={`${sizeClass} rounded-full bg-[#147A52] text-white font-bold text-sm flex items-center justify-center select-none ${
          bordered ? 'border-2 border-white' : ''
        }`}
      >
        {reporterInitial}
      </div>
    );

  return (
    <article className="bg-white border border-slate-200/90 rounded-2xl shadow-2xs overflow-hidden transition-all">
      {/* 1A. Desktop Post Header (>= 640px) — Original Single-Row Layout Preserved */}
      <div className="fix9ja-card-header-desktop hidden sm:flex px-5 py-3.5 items-start justify-between gap-3">
        <div className="flex items-start space-x-3 min-w-0 flex-1">
          {hasActiveStory ? (
            <button
              type="button"
              onClick={onViewStory}
              className="relative p-0.5 rounded-full bg-gradient-to-tr from-[#008751] via-emerald-400 to-amber-400 ring-1 ring-[#008751]/40 hover:scale-105 active:scale-95 transition-all cursor-pointer shrink-0 group/story mt-0.5"
              title={`Tap to view ${reporterName}'s active status update`}
            >
              {renderAvatarContent('w-10 h-10', true)}
              <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#008751] border-2 border-white flex items-center justify-center shadow-xs">
                <span className="w-1.5 h-1.5 rounded-full bg-white" />
              </span>
            </button>
          ) : (
            <Link
              href={profileHref}
              className={`p-0.5 rounded-full shrink-0 mt-0.5 transition-opacity hover:opacity-90 ${
                isActuallyLive ? 'border-2 border-red-600' : 'border border-slate-200'
              }`}
              title={isMyPost ? 'View your profile' : `View report by ${reporterName}`}
            >
              {renderAvatarContent('w-10 h-10', false)}
            </Link>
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
                <Link
                  href={profileHref}
                  className="font-bold text-sm text-slate-900 hover:text-[#008751] transition-colors break-words leading-snug"
                  title={isMyPost ? 'View your profile' : `View report by ${reporterName}`}
                >
                  {reporterName}
                </Link>
              )}

              <Icon name="checkCircle" className="w-3.5 h-3.5 text-[#008751] shrink-0" strokeWidth={2.2} />

              {isActuallyLive && (
                <button
                  type="button"
                  onClick={() => setShowLiveRoom(true)}
                  className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold tracking-wide uppercase cursor-pointer"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  <span>Live</span>
                </button>
              )}
              {isSavedReplay && (
                <button
                  type="button"
                  onClick={() => setShowLiveRoom(true)}
                  className="fix9ja-replay-pill inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold tracking-wide uppercase cursor-pointer"
                >
                  Replay
                </button>
              )}
              <Link
                href={`/report/${report.id}`}
                className="text-xs text-slate-400 hover:text-[#008751] font-medium transition-colors"
              >
                &bull; {formatTimeAgo(report.createdAt)}
              </Link>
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

        {/* Desktop Status Badge & Delete Control */}
        <div className="flex items-center space-x-2 shrink-0">
          <span
            className={`inline-flex items-center space-x-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${statusInfo.pill}`}
          >
            <span className={`w-2 h-2 rounded-full ${statusInfo.dot}`} />
            <span>{statusInfo.text}</span>
          </span>

          {user && !isMyPost && (
            <button
              type="button"
              onClick={() => {
                setFlagCategory('HATE_SPEECH');
                setFlagReason('');
                setFlagModalTarget({ type: 'post', label: report.title || 'this post' });
              }}
              aria-label="Report post for hate speech, fraud, or abuse"
              title="Report post (Hate speech, fraud, or abuse)"
              className="p-1.5 rounded-full text-slate-400 hover:text-amber-600 hover:bg-amber-50 transition-colors cursor-pointer"
            >
              <Icon name="alert" className="w-4 h-4" />
            </button>
          )}

          {isAdmin && !isMyPost && report.reporterId && (
            <button
              type="button"
              onClick={() => handleWarnUserForHateSpeech(report.reporterId, reporterName)}
              aria-label="Send hate-speech warning to author"
              title="Send Hate Speech Warning (Admin only)"
              className="p-1.5 rounded-full text-amber-600 hover:text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer"
            >
              <Icon name="alert" className="w-4 h-4" />
            </button>
          )}

          {canDelete && (
            <button
              type="button"
              onClick={handleDeletePost}
              disabled={isDeleting}
              aria-label="Delete this community post"
              title="Delete this community post"
              className="fix9ja-post-delete-btn p-1.5 rounded-full text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
            >
              <Icon name="trash" className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {warningSentTo && (
        <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-amber-800 text-xs font-semibold flex items-center justify-between gap-2">
          <span>Official moderation warning sent to {warningSentTo} (in-app &amp; email).</span>
          <button
            type="button"
            onClick={() => setWarningSentTo(null)}
            className="text-amber-600 hover:text-amber-900 cursor-pointer"
          >
            <Icon name="x" className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {flagFeedback && (
        <div className="px-4 py-2 bg-emerald-50 border-b border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between gap-2">
          <span>{flagFeedback}</span>
          <button
            type="button"
            onClick={() => setFlagFeedback(null)}
            className="text-emerald-600 hover:text-emerald-900 cursor-pointer"
          >
            <Icon name="x" className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 1B. Mobile Web Post Header (<= 639px via Media Query) — Optimized 320px–440px Responsive Layout */}
      <header className="fix9ja-card-header-mobile block sm:hidden px-3.5 pt-3.5 pb-3 border-b border-slate-100/90">
        {/* Top Row: Circular Avatar + Full Name & Badges + Far-Right Delete Control */}
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            {/* Circular Author Avatar */}
            {hasActiveStory ? (
              <button
                type="button"
                onClick={onViewStory}
                className="relative p-0.5 rounded-full bg-gradient-to-tr from-[#008751] via-emerald-400 to-amber-400 ring-1 ring-[#008751]/40 hover:scale-105 active:scale-95 transition-all cursor-pointer shrink-0 mt-0.5 group/story"
                title={`Tap to view ${reporterName}'s active status update`}
              >
                {renderAvatarContent('w-11 h-11', true)}
                <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#008751] border-2 border-white flex items-center justify-center shadow-xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-white" />
                </span>
              </button>
            ) : (
              <Link
                href={profileHref}
                className={`p-0.5 rounded-full shrink-0 mt-0.5 transition-opacity hover:opacity-90 ${
                  isActuallyLive
                    ? 'border-2 border-red-600'
                    : 'border border-slate-200'
                }`}
                title={isMyPost ? 'View your profile' : `View report by ${reporterName}`}
              >
                {renderAvatarContent('w-11 h-11', false)}
              </Link>
            )}

            {/* Name + Consistent Status & Live/Replay Badge Row */}
            <div className="min-w-0 flex-1">
              {/* Complete User Display Name + Inline Verified Checkmark (never orphans onto a solo line) */}
              <div className="min-w-0">
                {hasActiveStory ? (
                  <button
                    type="button"
                    onClick={onViewStory}
                    className="font-bold text-[15px] text-slate-900 hover:text-[#008751] transition-colors break-words [overflow-wrap:anywhere] leading-snug cursor-pointer text-left"
                    title="View active status update"
                  >
                    <span>{reporterName}</span>
                    <Icon
                      name="checkCircle"
                      className="inline-block w-4 h-4 text-[#008751] ml-1.5 align-[-0.18em]"
                      strokeWidth={2.2}
                    />
                  </button>
                ) : (
                  <Link
                    href={profileHref}
                    className="inline font-bold text-[15px] text-slate-900 hover:text-[#008751] transition-colors break-words [overflow-wrap:anywhere] leading-snug"
                    title={isMyPost ? 'View your profile' : `View report by ${reporterName}`}
                  >
                    <span>{reporterName}</span>
                    <Icon
                      name="checkCircle"
                      className="inline-block w-4 h-4 text-[#008751] ml-1.5 align-[-0.18em]"
                      strokeWidth={2.2}
                    />
                  </Link>
                )}
              </div>

              {/* Status & Media Indicators — consistent 24px height, padding, radii; wraps cleanly on 320px */}
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                <span
                  className={`inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full text-[11px] font-semibold leading-none border whitespace-nowrap ${statusInfo.pill}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${statusInfo.dot}`} />
                  <span>{statusInfo.text}</span>
                </span>

                {isActuallyLive && (
                  <button
                    type="button"
                    onClick={() => setShowLiveRoom(true)}
                    className="inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold leading-none tracking-wide uppercase border border-red-500/80 whitespace-nowrap transition-colors cursor-pointer"
                    title="Open live broadcast room"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse shrink-0" />
                    <span>Live</span>
                  </button>
                )}

                {isSavedReplay && (
                  <button
                    type="button"
                    onClick={() => setShowLiveRoom(true)}
                    className="fix9ja-replay-pill inline-flex items-center gap-1 h-6 px-2.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200/90 hover:border-[#008751]/50 hover:text-[#008751] text-[11px] font-bold leading-none tracking-wide uppercase whitespace-nowrap transition-colors cursor-pointer"
                    title="Watch saved broadcast replay"
                  >
                    <Icon name="play" className="w-2.5 h-2.5 shrink-0" strokeWidth={2.4} />
                    <span>Replay</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Report + Admin Warn + Authorized Delete Controls — Far Right */}
          {(canDelete || (user && !isMyPost)) && (
            <div className="flex items-center gap-1.5 shrink-0">
              {user && !isMyPost && (
                <button
                  type="button"
                  onClick={() => {
                    setFlagCategory('HATE_SPEECH');
                    setFlagReason('');
                    setFlagModalTarget({ type: 'post', label: report.title || 'this post' });
                  }}
                  aria-label="Report post for hate speech, fraud, or abuse"
                  title="Report post (Hate speech, fraud, or abuse)"
                  className="w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 text-slate-500 bg-slate-100/80 border border-slate-200/80 hover:text-amber-600 hover:border-amber-300 transition-colors cursor-pointer"
                >
                  <Icon name="alert" className="w-4 h-4" />
                </button>
              )}

          {isAdmin && !isMyPost && report.reporterId && (
                <button
                  type="button"
                  onClick={() => handleWarnUserForHateSpeech(report.reporterId, reporterName)}
                  aria-label="Send hate-speech warning to author"
                  title="Send Hate Speech Warning (Admin only)"
                  className="w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 text-amber-600 bg-amber-50 border border-amber-200 hover:bg-amber-100 transition-colors cursor-pointer"
                >
                  <Icon name="alert" className="w-4 h-4" />
                </button>
              )}
              {canDelete && (
                <button
                  type="button"
                  onClick={handleDeletePost}
                  disabled={isDeleting}
                  aria-label="Delete this community post"
                  title="Delete this community post"
                  className="fix9ja-post-delete-btn w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 text-slate-400 bg-slate-100/80 border border-slate-200/80 hover:text-red-600 hover:border-red-300 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <Icon name="trash" className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Report Metadata Strip: Date & Time, Location, Issue Category — Natural Wrapping, Zero Overflow */}
        <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex flex-wrap items-start gap-x-4 gap-y-1.5 text-xs leading-snug text-slate-500">
          <Link
            href={`/report/${report.id}`}
            className="inline-flex items-start gap-1.5 text-slate-500 hover:text-[#008751] transition-colors min-w-0 max-w-full"
            title="View full report details"
          >
            <Icon name="clock" className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-[1px]" strokeWidth={2} />
            <span className="break-words">{formatHeaderDateTime(report.createdAt)}</span>
          </Link>

          <div className="inline-flex items-start gap-1.5 text-slate-600 font-medium min-w-0 max-w-full">
            <Icon name="pin" className="w-3.5 h-3.5 text-[#008751] shrink-0 mt-[1px]" strokeWidth={2} />
            <span className="break-words [overflow-wrap:anywhere]">{areaName}</span>
          </div>

          <div className="inline-flex items-start gap-1.5 text-slate-500 min-w-0 max-w-full">
            <Icon name={categoryMeta.icon} className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-[1px]" strokeWidth={2} />
            <span className="break-words [overflow-wrap:anywhere]">{categoryMeta.label}</span>
          </div>
        </div>
      </header>

      {/* Instagram Live Alert & Join Banner (Only while live stream is active without saved replay yet) */}
      {showActiveLive && Boolean(report.isLive) && !report.videoUrl && (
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

      {/* 2. Media Showcase: Active Live Stream / Non-Live Video Report / (Flagged) Replay OR Photo Carousel */}
      {isProcessingReplay ? (
        <div className="relative bg-slate-950 w-full min-h-[220px] flex flex-col items-center justify-center p-6 text-center text-white">
          <div className="w-8 h-8 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin mb-3" />
          <p className="text-sm font-bold text-white">Processing Live Replay...</p>
          <p className="text-xs text-slate-400 mt-1 max-w-sm">
            Finalizing MP4 recording and saving to persistent cloud storage.
          </p>
        </div>
      ) : showVideoPlayer ? (
        <div className="relative bg-slate-950 w-full group">
          <video
            key={`${report.id}-vid-${videoRetryNonce}`}
            src={report.videoUrl.startsWith('/') ? `${API_BASE_URL}${report.videoUrl}` : report.videoUrl}
            poster={imageUrls[0]?.startsWith('/') ? `${API_BASE_URL}${imageUrls[0]}` : imageUrls[0]}
            controls
            playsInline
            preload="none"
            onError={() => setVideoPlaybackError(true)}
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
                  <span>{isSavedReplay ? 'Saved Replay' : 'Video Report'}</span>
                </div>
              )}
              <div className="px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-xs text-white/95 text-[11px] font-semibold hidden sm:block">
                {formatFacebookLiveMeta(report.createdAt, report.updatedAt, Boolean(report.isLive))}
              </div>
            </div>

            {(Boolean(report.isLive) || isSavedReplay) && (
              <button
                type="button"
                onClick={() => setShowLiveRoom(true)}
                className="pointer-events-auto px-3 py-1.5 rounded-full bg-[#008751] hover:bg-[#006B3F] text-white text-[11px] font-extrabold shadow-md flex items-center space-x-1.5 transition-transform hover:scale-105 cursor-pointer"
                title="Open Fullscreen Live Theater"
              >
                <Icon name="video" className="w-3.5 h-3.5 text-white" />
                <span>{Boolean(report.isLive) ? 'Watch Live Theater' : 'Fullscreen Replay'}</span>
              </button>
            )}
          </div>
        </div>
      ) : ((isSavedReplay || showNonLiveVideo) && videoPlaybackError) || (isFailedReplay && imageUrls.length === 0) ? (
        <div className="relative bg-slate-950 w-full min-h-[200px] flex flex-col items-center justify-center p-6 text-center text-white">
          <Icon name="video" className="w-8 h-8 text-slate-400 mb-2" />
          <p className="text-sm font-bold text-white">
            {isSavedReplay || isFailedReplay ? 'Replay Video Unavailable' : 'Video Unavailable'}
          </p>
          <p className="text-xs text-slate-400 mt-1 max-w-sm">
            {report.replayError || 'Could not load this video. Please check your connection and try again.'}
          </p>
          {report.videoUrl && (
            <button
              type="button"
              onClick={() => {
                setVideoPlaybackError(false);
                setVideoRetryNonce((n) => n + 1);
              }}
              className="mt-3 px-4 py-1.5 rounded-full bg-[#008751] hover:bg-[#006B3F] text-white text-xs font-bold cursor-pointer"
            >
              Retry Playback
            </button>
          )}
        </div>
      ) : showActiveLive && Boolean(report.isLive) ? (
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

      {/* 3. Recorded Resident Voice Note Waveform Player (Custom Green-Only Design — Zero Native White Audio Bar) */}
      {report.audioUrl && (
        (() => {
          const resolvedAudioUrl =
            typeof report.audioUrl === 'string' && report.audioUrl.startsWith('/')
              ? `${API_BASE_URL}${report.audioUrl}`
              : report.audioUrl;
          const isStandaloneVoice =
            !isActuallyLive &&
            !showVideoPlayer &&
            !isProcessingReplay &&
            !isFailedReplay &&
            imageUrls.length === 0;
          const progressRatio =
            voiceDuration > 0 ? Math.min(1, Math.max(0, voiceCurrentTime / voiceDuration)) : 0;
          const standaloneBars = [36, 72, 52, 94, 60, 86, 44, 92, 68, 48, 82, 64, 96, 54, 76, 42, 84, 58, 70, 46, 78, 50, 88, 62];
          const attachedBars = [40, 75, 55, 95, 60, 85, 45, 90, 70, 50, 80, 65, 95, 55, 75, 45, 82, 60];

          const hiddenAudioElement = (
            <audio
              ref={voiceNoteAudioRef}
              src={resolvedAudioUrl}
              preload="metadata"
              className="hidden"
              onLoadedMetadata={(e) => {
                const dur = e.currentTarget.duration;
                if (Number.isFinite(dur) && dur > 0) setVoiceDuration(dur);
              }}
              onDurationChange={(e) => {
                const dur = e.currentTarget.duration;
                if (Number.isFinite(dur) && dur > 0) setVoiceDuration(dur);
              }}
              onTimeUpdate={(e) => {
                setVoiceCurrentTime(e.currentTarget.currentTime || 0);
                const dur = e.currentTarget.duration;
                if (Number.isFinite(dur) && dur > 0 && voiceDuration === 0) {
                  setVoiceDuration(dur);
                }
              }}
              onEnded={() => {
                setPlayingVoiceNote(false);
                setVoiceCurrentTime(0);
              }}
              onPause={() => setPlayingVoiceNote(false)}
              onPlay={() => setPlayingVoiceNote(true)}
            />
          );

          if (isStandaloneVoice) {
            return (
              <div className="px-5 py-5 bg-gradient-to-br from-[#022C22] via-[#064E3B] to-[#047857] text-white border-y border-emerald-900/40">
                {hiddenAudioElement}
                <div className="flex items-center justify-between gap-2 mb-3.5">
                  <span className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-white/15 border border-emerald-400/40 text-[10px] font-extrabold uppercase tracking-wider text-emerald-200">
                    <Icon name="mic" className="w-3 h-3 text-emerald-300" />
                    <span>Civic Voice Report</span>
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-200/85 truncate">
                    {reporterName} • {areaName}
                  </span>
                </div>
                <div className="flex items-center gap-3.5">
                  <button
                    type="button"
                    onClick={handleToggleVoiceNote}
                    className="w-12 h-12 rounded-full bg-[#10B981] hover:bg-[#059669] text-white flex items-center justify-center shrink-0 transition-all shadow-lg shadow-emerald-950/40 cursor-pointer"
                    aria-label={playingVoiceNote ? 'Pause voice note' : 'Play voice note'}
                  >
                    <Icon
                      name={playingVoiceNote ? 'pause' : 'play'}
                      fill="currentColor"
                      className="w-5 h-5"
                    />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div
                      className="flex items-end space-x-1 h-8 cursor-pointer select-none"
                      role="slider"
                      aria-label="Voice report playback progress"
                      aria-valuemin={0}
                      aria-valuemax={Math.round(voiceDuration)}
                      aria-valuenow={Math.round(voiceCurrentTime)}
                    >
                      {standaloneBars.map((h, i) => {
                        const isPlayed = progressRatio > 0 && i / standaloneBars.length <= progressRatio;
                        return (
                          <button
                            key={i}
                            type="button"
                            onClick={() => handleSeekVoiceNote(i, standaloneBars.length)}
                            style={{ height: `${playingVoiceNote ? Math.max(24, (h + i * 13) % 100) : h}%` }}
                            className={`flex-1 rounded-full transition-all duration-200 cursor-pointer ${
                              isPlayed
                                ? 'bg-emerald-300'
                                : playingVoiceNote
                                ? 'bg-emerald-200/60 animate-pulse'
                                : 'bg-white/35 hover:bg-emerald-300/70'
                            }`}
                            aria-label={`Seek to ${Math.round(((i + 0.5) / standaloneBars.length) * 100)}%`}
                          />
                        );
                      })}
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-2">
                      <p className="text-[11px] font-medium text-emerald-100/85 truncate">
                        {playingVoiceNote ? 'Playing resident voice report...' : 'Tap play to listen to full voice report'}
                      </p>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-mono font-bold text-emerald-100 bg-black/20 border border-emerald-400/25 px-2 py-0.5 rounded-full">
                          {formatAudioTime(voiceCurrentTime)}
                          {voiceDuration > 0 ? ` / ${formatAudioTime(voiceDuration)}` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={handleToggleVoiceMute}
                          className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 border border-emerald-300/25 text-emerald-100 flex items-center justify-center transition-colors cursor-pointer"
                          aria-label={voiceMuted ? 'Unmute voice report' : 'Mute voice report'}
                          title={voiceMuted ? 'Unmute' : 'Mute'}
                        >
                          <Icon name={voiceMuted ? 'volumeMute' : 'volume'} className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          }
          return (
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#043628] via-[#064E3B] to-[#047857] text-white border-b border-emerald-900/40 flex items-center justify-between gap-3">
              {hiddenAudioElement}
              <button
                type="button"
                onClick={handleToggleVoiceNote}
                className="w-10 h-10 rounded-full bg-[#10B981] hover:bg-[#059669] text-white flex items-center justify-center shrink-0 transition-colors shadow-md cursor-pointer"
                aria-label={playingVoiceNote ? 'Pause voice note' : 'Play voice note'}
              >
                <Icon
                  name={playingVoiceNote ? 'pause' : 'play'}
                  fill="currentColor"
                  className="w-4 h-4"
                />
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] font-bold text-emerald-200 flex items-center space-x-1.5">
                    <Icon name="mic" className="w-3.5 h-3.5 text-emerald-300" />
                    <span>Attached Voice Note</span>
                  </div>
                  <span className="text-[11px] font-mono font-bold text-emerald-100 bg-black/20 border border-emerald-400/25 px-2 py-0.5 rounded-full">
                    {formatAudioTime(voiceCurrentTime)}
                    {voiceDuration > 0 ? ` / ${formatAudioTime(voiceDuration)}` : ''}
                  </span>
                </div>
                <div className="flex items-end space-x-1 mt-1.5 h-4">
                  {attachedBars.map((h, i) => {
                    const isPlayed = progressRatio > 0 && i / attachedBars.length <= progressRatio;
                    return (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleSeekVoiceNote(i, attachedBars.length)}
                        style={{ height: `${playingVoiceNote ? Math.max(25, (h + i * 11) % 100) : h}%` }}
                        className={`flex-1 rounded-full transition-all duration-200 cursor-pointer ${
                          isPlayed
                            ? 'bg-emerald-300'
                            : playingVoiceNote
                            ? 'bg-emerald-200/60 animate-pulse'
                            : 'bg-white/35 hover:bg-emerald-300/70'
                        }`}
                        aria-label={`Seek to ${Math.round(((i + 0.5) / attachedBars.length) * 100)}%`}
                      />
                    );
                  })}
                </div>
              </div>
              <button
                type="button"
                onClick={handleToggleVoiceMute}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 border border-emerald-300/25 text-emerald-100 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                aria-label={voiceMuted ? 'Unmute voice note' : 'Mute voice note'}
                title={voiceMuted ? 'Unmute' : 'Mute'}
              >
                <Icon name={voiceMuted ? 'volumeMute' : 'volume'} className="w-3.5 h-3.5" />
              </button>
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
                      {editingCommentId === c.id ? (
                        <div className="mt-1.5 space-y-1.5">
                          <input
                            type="text"
                            value={editingCommentText}
                            onChange={(e) => setEditingCommentText(e.target.value)}
                            className="w-full min-w-[200px] px-2.5 py-1.5 text-xs text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#147A52]"
                          />
                          <div className="flex items-center space-x-2">
                            <button
                              type="button"
                              onClick={() => handleSaveEditComment(c.id)}
                              disabled={savingCommentEdit || !editingCommentText.trim()}
                              className="px-2.5 py-1 rounded-md bg-[#008751] text-white text-[11px] font-bold disabled:opacity-50 cursor-pointer"
                            >
                              {savingCommentEdit ? 'Saving...' : 'Save'}
                            </button>
                            <button
                              type="button"
                              onClick={handleCancelEditComment}
                              className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 text-[11px] font-semibold cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-700 leading-relaxed break-words mt-0.5">
                          {c.content}
                        </p>
                      )}
                    </div>

                    {/* Instagram Comment Micro-Actions: Like, Reply, Edit, Report, and Delete */}
                    <div className="flex items-center flex-wrap gap-x-3.5 gap-y-1 mt-1 pl-2 text-[11px] font-semibold text-slate-400">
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
                      {/* Edit comment: Comment author ONLY */}
                      {Boolean(user && c.userId && user.id === c.userId && editingCommentId !== c.id) && (
                        <button
                          type="button"
                          onClick={() => handleStartEditComment(c)}
                          className="text-emerald-700 hover:text-emerald-800 cursor-pointer transition-colors"
                          title="Edit your comment"
                        >
                          Edit
                        </button>
                      )}
                      {/* Report comment for hate speech / fraud / bad act */}
                      {Boolean(user && (!c.userId || user.id !== c.userId)) && (
                        <button
                          type="button"
                          onClick={() => {
                            setFlagCategory('HATE_SPEECH');
                            setFlagReason('');
                            setFlagModalTarget({
                              type: 'comment',
                              commentId: c.id,
                              label: `comment by ${cName}`,
                            });
                          }}
                          className="text-slate-500 hover:text-amber-600 cursor-pointer transition-colors"
                          title="Report comment for hate speech, fraud, or abuse"
                        >
                          Report
                        </button>
                      )}
                      {/* Delete comment: Comment author OR Admin ONLY (not Staff/Moderator) */}
                      {Boolean(user && (isAdmin || (c.userId && user.id === c.userId))) && (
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
                      {/* Admin-only Hate Speech Warning on comment author */}
                      {isAdmin && c.userId && c.userId !== user?.id && (
                        <button
                          type="button"
                          onClick={() => handleWarnUserForHateSpeech(c.userId, cName, c.id)}
                          className="text-amber-600 hover:text-amber-700 flex items-center space-x-1 cursor-pointer transition-colors"
                          title="Send official hate-speech warning (Admin only)"
                        >
                          <Icon name="alert" className="w-3 h-3" />
                          <span>Warn</span>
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

      {/* Report / Flag Content Modal (Hate Speech, Fraud, Abuse) — Portaled to body so it always centers in viewport */}
      {flagModalTarget &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto"
            onClick={() => setFlagModalTarget(null)}
          >
            <form
              onSubmit={handleSubmitFlag}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-2xl max-w-sm sm:max-w-md w-full max-h-[90dvh] overflow-y-auto p-4 sm:p-5 shadow-2xl border border-slate-200 space-y-4 my-auto"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-slate-900">
                  Report {flagModalTarget.type === 'comment' ? 'Comment' : 'Post'} to Admin
                </h3>
                <button
                  type="button"
                  onClick={() => setFlagModalTarget(null)}
                  className="w-7 h-7 rounded-full inline-flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 text-xs font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>
              <p className="text-xs text-slate-500 leading-relaxed break-words">
                Flagging <strong className="text-slate-700">{flagModalTarget.label}</strong> for Administrator review.
              </p>
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-700">Reason Category</label>
                <select
                  value={flagCategory}
                  onChange={(e) => setFlagCategory(e.target.value as any)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#147A52]"
                >
                  <option value="HATE_SPEECH">Hate Speech / Abusive Language</option>
                  <option value="FRAUD">Fraud / Scam / Impersonation</option>
                  <option value="HARASSMENT">Harassment / Threats</option>
                  <option value="SPAM">Spam / Misleading Content</option>
                  <option value="OTHER">Other Bad Act / Policy Violation</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold text-slate-700">Details (Optional)</label>
                <textarea
                  rows={3}
                  value={flagReason}
                  onChange={(e) => setFlagReason(e.target.value)}
                  placeholder="Describe what happened so an Administrator can take action..."
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#147A52]"
                />
              </div>
              <div className="flex justify-end space-x-2 pt-1">
                <button
                  type="button"
                  onClick={() => setFlagModalTarget(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingFlag}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                >
                  {submittingFlag ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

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
