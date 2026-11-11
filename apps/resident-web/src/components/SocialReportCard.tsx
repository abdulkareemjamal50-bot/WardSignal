import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Icon, IconName } from './Icon';
import { InstagramLiveModal } from './InstagramLiveModal';
import {
  NIGERIAN_LANGUAGES,
  NigerianLanguageCode,
  buildReportSpeechText,
  speakNigerianText,
  stopNigerianSpeech
} from '../utils/nigerianSpeech';

const FALLBACK_IMAGES: Record<string, string> = {
  'cat-roads': '/images/awolowo-crater.jpg',
  'cat-drainage': '/images/drainage.jpg',
  'cat-lighting': '/images/streetlight.jpg',
  'cat-waste': '/images/waste-sanitation.jpg'
};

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

function extractImageUrls(report: any): string[] {
  const urls: string[] = [];
  if (Array.isArray(report.imageUrls)) {
    report.imageUrls.forEach((u: any) => {
      if (typeof u === 'string' && u.trim()) urls.push(u);
    });
  }
  if (urls.length === 0 && Array.isArray(report.images)) {
    report.images.forEach((item: any) => {
      if (typeof item === 'string' && item.trim()) {
        urls.push(item);
      } else if (item && typeof item.url === 'string' && item.url.trim()) {
        urls.push(item.url);
      }
    });
  }
  if (urls.length === 0 && typeof report.coverImage === 'string' && report.coverImage.trim()) {
    urls.push(report.coverImage);
  }
  if (urls.length === 0 && !report.videoUrl) {
    urls.push(FALLBACK_IMAGES[report.categoryId] || '/images/awolowo-crater.jpg');
  }
  return urls;
}

interface SocialReportCardProps {
  report: any;
  onDelete?: (reportId: string) => void;
}

export const SocialReportCard: React.FC<SocialReportCardProps> = ({ report, onDelete }) => {
  const { user } = useAuth();
  const commentInputRef = useRef<HTMLInputElement | null>(null);
  const voiceNoteAudioRef = useRef<HTMLAudioElement | null>(null);

  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [isDeleted, setIsDeleted] = useState<boolean>(false);

  // Likes & Reactions
  const [reactionsCount, setReactionsCount] = useState<number>(report.reactionsCount ?? 1);
  const [liked, setLiked] = useState<boolean>(false);
  const [bookmarked, setBookmarked] = useState<boolean>(false);
  const [heartBurst, setHeartBurst] = useState<boolean>(false);

  // Comments State (Instagram / Facebook style)
  const [comments, setComments] = useState<any[]>(report.comments || []);
  const [commentsCount, setCommentsCount] = useState<number>(
    report.commentsCount ?? (report.comments?.length || 0)
  );
  const [showAllComments, setShowAllComments] = useState<boolean>(false);
  const [commentText, setCommentText] = useState<string>('');
  const [guestName, setGuestName] = useState<string>('');
  const [submittingComment, setSubmittingComment] = useState<boolean>(false);
  const [likedComments, setLikedComments] = useState<Record<string, boolean>>({});
  const [replyingTo, setReplyingTo] = useState<string | null>(null);

  // Multi-Language Audio Narration State (English, Pidgin, Yorùbá, Hausa, Igbo)
  const [selectedLang, setSelectedLang] = useState<NigerianLanguageCode>('pidgin');
  const [speaking, setSpeaking] = useState<boolean>(false);
  const [showTranscript, setShowTranscript] = useState<boolean>(false);

  // Recorded Voice Note State
  const [playingVoiceNote, setPlayingVoiceNote] = useState<boolean>(false);

  // Share & Carousel State
  const [showShareMenu, setShowShareMenu] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [activeImageIdx, setActiveImageIdx] = useState<number>(0);
  const [showLiveRoom, setShowLiveRoom] = useState<boolean>(false);

  useEffect(() => {
    setReactionsCount(report.reactionsCount ?? 0);
    setComments(report.comments || []);
    setCommentsCount(report.commentsCount ?? (report.comments?.length || 0));
  }, [report.id, report.reactionsCount, report.commentsCount]);

  const statusInfo = getStatusBadge(report.status);
  const categoryMeta = getCategoryMeta(report.categoryName, report.categoryId);
  const imageUrls = extractImageUrls(report);
  const areaName = report.publicArea || report.location?.publicArea || 'Lagos Community';

  const handleToggleLike = async (fromDoubleTap = false) => {
    if (fromDoubleTap) {
      setHeartBurst(true);
      setTimeout(() => setHeartBurst(false), 850);
      if (liked) return;
    }

    const nextLiked = !liked;
    setLiked(nextLiked);
    setReactionsCount((prev) => (nextLiked ? prev + 1 : Math.max(0, prev - 1)));

    try {
      const res = await api.reports.react(report.id, {
        reactionType: 'LIKE',
        guestId: getGuestId()
      });
      if (typeof res.reactionsCount === 'number') {
        setReactionsCount(res.reactionsCount);
      }
      if (typeof res.active === 'boolean') {
        setLiked(res.active);
      }
    } catch {
      // keep optimistic state
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    setSubmittingComment(true);
    const authorDisplay = user?.name || guestName.trim() || 'Community Member';

    try {
      const res = await api.reports.addComment(report.id, {
        content: commentText.trim(),
        userName: authorDisplay,
        guestId: getGuestId()
      });
      if (Array.isArray(res.comments)) {
        setComments(res.comments);
        setCommentsCount(res.commentsCount ?? res.comments.length);
      } else if (res.comment) {
        setComments((prev) => [...prev, res.comment]);
        setCommentsCount((prev) => prev + 1);
      }
      setCommentText('');
      setReplyingTo(null);
      setShowAllComments(true);
    } catch {
      const fallbackComment = {
        id: 'local-' + Date.now(),
        userName: authorDisplay,
        content: commentText.trim(),
        createdAt: new Date().toISOString()
      };
      setComments((prev) => [...prev, fallbackComment]);
      setCommentsCount((prev) => prev + 1);
      setCommentText('');
      setReplyingTo(null);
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

  const handlePlayMultiLangAudio = (langToUse: NigerianLanguageCode = selectedLang) => {
    if (speaking && langToUse === selectedLang) {
      stopNigerianSpeech();
      setSpeaking(false);
      return;
    }
    setSelectedLang(langToUse);
    const text = buildReportSpeechText(report, langToUse);
    setSpeaking(true);
    setShowTranscript(true);
    speakNigerianText(text, langToUse, () => {
      setSpeaking(false);
    });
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

  const reporterName = report.reporterName || 'Community Resident';
  const reporterInitial = reporterName.charAt(0).toUpperCase();
  const currentSpeechPreview = buildReportSpeechText(report, selectedLang);

  const canDelete = Boolean(
    user &&
    (user.id === report.reporterId ||
      ['ADMIN', 'SUPERADMIN', 'MODERATOR'].includes(user.role))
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

  if (isDeleted) {
    return null;
  }

  return (
    <article className="bg-white border border-slate-200/90 rounded-3xl shadow-xs overflow-hidden transition-all">
      {/* 1. Instagram-Style Post Header */}
      <div className="px-5 py-4 flex items-center justify-between gap-3">
        <div className="flex items-center space-x-3.5 min-w-0">
          {/* Gradient Story Ring Avatar */}
          <div className="p-0.5 rounded-full bg-gradient-to-tr from-[#008751] via-emerald-500 to-teal-400 shrink-0">
            {report.reporterAvatar ? (
              <img
                src={report.reporterAvatar}
                alt={reporterName}
                className="w-10 h-10 rounded-full object-cover border-2 border-white"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-slate-900 text-white font-bold text-sm flex items-center justify-center border-2 border-white">
                {reporterInitial}
              </div>
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center space-x-1.5">
              <span className="font-bold text-sm text-slate-900 truncate">{reporterName}</span>
              <Icon name="checkCircle" className="w-4 h-4 text-[#008751] shrink-0" strokeWidth={2.2} />
              {Boolean(report.isLive) && (
                <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-bold tracking-wide uppercase ml-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                  <span>Live</span>
                </span>
              )}
              <span className="text-xs text-slate-400 font-medium">&bull; {formatTimeAgo(report.createdAt)}</span>
            </div>

            <div className="flex items-center space-x-2 text-xs text-slate-500 truncate mt-0.5">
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

      {/* Instagram Live Alert & Join Banner (When report is live) */}
      {Boolean(report.isLive) && (
        <div className="bg-gradient-to-r from-red-600 via-rose-600 to-pink-600 px-5 py-3 flex flex-wrap items-center justify-between gap-3 text-white shadow-xs">
          <div className="flex items-center space-x-3 min-w-0">
            <span className="relative flex h-3.5 w-3.5 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-white" />
            </span>
            <div className="min-w-0">
              <div className="text-xs font-extrabold uppercase tracking-wide flex items-center space-x-1.5 truncate">
                <span>🔴 Live Broadcast Incident Room</span>
                <span className="text-[10px] bg-white/20 px-2 py-0.5 rounded-full font-bold">INSTAGRAM STYLE</span>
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
        <div className="relative bg-slate-950 w-full">
          <video
            src={report.videoUrl}
            poster={imageUrls[0]}
            controls
            playsInline
            preload="metadata"
            className="w-full max-h-[500px] object-contain mx-auto"
          />
          <div className="absolute top-3.5 left-3.5 flex items-center space-x-2 pointer-events-none">
            {Boolean(report.isLive) ? (
              <div className="px-3 py-1 rounded-full bg-red-600/95 backdrop-blur-xs text-white text-xs font-semibold flex items-center space-x-1.5 shadow-sm">
                <Icon name="radio" className="w-3.5 h-3.5 text-white" />
                <span>Live Community Broadcast</span>
              </div>
            ) : (
              <div className="px-3 py-1 rounded-full bg-black/70 backdrop-blur-xs text-white text-xs font-semibold flex items-center space-x-1.5">
                <Icon name="video" className="w-3.5 h-3.5 text-emerald-400" />
                <span>Video Report</span>
              </div>
            )}
          </div>
        </div>
      ) : (
        imageUrls.length > 0 && (
          <div
            className="relative bg-slate-900 w-full overflow-hidden select-none group"
            onDoubleClick={() => handleToggleLike(true)}
          >
            <img
              src={imageUrls[activeImageIdx] || imageUrls[0]}
              alt={report.title}
              className="w-full max-h-[480px] object-cover"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                if (!target.src.endsWith('/images/awolowo-crater.jpg')) {
                  target.src = '/images/awolowo-crater.jpg';
                }
              }}
            />

            {/* Double-Tap Heart Overlay */}
            {heartBurst && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-black/10">
                <Icon
                  name="heart"
                  fill="#EF4444"
                  className="w-24 h-24 text-red-500 drop-shadow-lg scale-110 transition-transform"
                />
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

      {/* 3. Recorded Resident Voice Note Waveform Player (if attached) */}
      {report.audioUrl && (
        <div className="px-5 py-3 bg-emerald-50/60 border-b border-emerald-100 flex items-center justify-between gap-3">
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
              <div className="text-xs font-semibold text-[#008751] flex items-center space-x-1.5">
                <Icon name="mic" className="w-3.5 h-3.5" />
                <span>Resident Voice Note</span>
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
            src={report.audioUrl}
            onEnded={() => setPlayingVoiceNote(false)}
            onPause={() => setPlayingVoiceNote(false)}
            onPlay={() => setPlayingVoiceNote(true)}
            controls
            className="h-8 w-44 sm:w-56"
          />
        </div>
      )}

      {/* 4. Multi-Language Nigerian Audio Reader Bar (Pidgin, Yorùbá, Hausa, Igbo, English) */}
      <div className="px-5 py-3 bg-slate-50/90 border-b border-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => handlePlayMultiLangAudio(selectedLang)}
              className={`inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                speaking
                  ? 'bg-[#008751] text-white shadow-xs'
                  : 'bg-white hover:bg-emerald-50 text-slate-800 border border-slate-200/90'
              }`}
            >
              <Icon
                name={speaking ? 'stop' : 'volume'}
                className={`w-4 h-4 ${speaking ? 'text-white' : 'text-[#008751]'}`}
              />
              <span>{speaking ? 'Stop Audio' : 'Listen to Report'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowTranscript((prev) => !prev)}
              className="text-[11px] font-medium text-slate-500 hover:text-[#008751] px-2 py-1"
            >
              {showTranscript ? 'Hide Text' : 'Translated Text'}
            </button>
          </div>

          {/* Language Selector Pills: English, Pidgin, Yorùbá, Hausa, Igbo */}
          <div className="flex items-center space-x-1 overflow-x-auto">
            {NIGERIAN_LANGUAGES.map((lang) => {
              const active = selectedLang === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    setSelectedLang(lang.code);
                    if (speaking) {
                      handlePlayMultiLangAudio(lang.code);
                    }
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-600 hover:bg-slate-200/70 border border-slate-200/70'
                  }`}
                >
                  {lang.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Translated Audio Transcript Box */}
        {showTranscript && (
          <div className="mt-2.5 p-3 rounded-2xl bg-white border border-slate-200/80 text-xs text-slate-700 leading-relaxed">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#008751]">
                {NIGERIAN_LANGUAGES.find((l) => l.code === selectedLang)?.nativeLabel} Audio Script
              </span>
              {speaking && (
                <span className="inline-flex items-center space-x-1 text-[10px] font-semibold text-[#008751]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#008751] animate-ping" />
                  <span>Speaking...</span>
                </span>
              )}
            </div>
            <p>{currentSpeechPreview}</p>
          </div>
        )}
      </div>

      {/* 5. Instagram / Facebook Social Interaction Bar (Vector SVG Icons Only) */}
      <div className="px-5 pt-3.5 pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-5">
            {/* Like Button */}
            <button
              type="button"
              onClick={() => handleToggleLike(false)}
              className={`inline-flex items-center space-x-1.5 text-sm font-semibold transition-colors ${
                liked ? 'text-red-500' : 'text-slate-700 hover:text-red-500'
              }`}
              aria-label="Like report"
            >
              <Icon
                name="heart"
                fill={liked ? 'currentColor' : 'none'}
                className="w-6 h-6"
                strokeWidth={liked ? 2 : 1.9}
              />
              <span>{reactionsCount > 0 ? reactionsCount : 'Like'}</span>
            </button>

            {/* Comment Button */}
            <button
              type="button"
              onClick={() => {
                setShowAllComments(true);
                setTimeout(() => commentInputRef.current?.focus(), 50);
              }}
              className="inline-flex items-center space-x-1.5 text-sm font-semibold text-slate-700 hover:text-[#008751] transition-colors"
              aria-label="Comment on report"
            >
              <Icon name="comment" className="w-6 h-6" strokeWidth={1.9} />
              <span>{commentsCount > 0 ? commentsCount : 'Comment'}</span>
            </button>

            {/* Share Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowShareMenu((prev) => !prev)}
                className="inline-flex items-center space-x-1.5 text-sm font-semibold text-slate-700 hover:text-[#008751] transition-colors"
                aria-label="Share report"
              >
                <Icon name="send" className="w-5 h-5" strokeWidth={1.9} />
                <span>Share</span>
              </button>

              {showShareMenu && (
                <div className="absolute left-0 sm:left-auto sm:right-0 bottom-full mb-2.5 w-60 bg-white border border-slate-200 rounded-2xl shadow-xl p-2 z-30 space-y-1">
                  <div className="px-3 py-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                    <span>Share Report</span>
                    <button
                      type="button"
                      onClick={() => setShowShareMenu(false)}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      <Icon name="x" className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(shareText + ' ' + shareUrl)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setShowShareMenu(false)}
                    className="flex items-center space-x-2.5 px-3 py-2 rounded-xl hover:bg-emerald-50 text-xs font-semibold text-slate-800"
                  >
                    <Icon name="phone" className="w-4 h-4 text-[#008751]" />
                    <span>Share to WhatsApp</span>
                  </a>
                  <a
                    href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setShowShareMenu(false)}
                    className="flex items-center space-x-2.5 px-3 py-2 rounded-xl hover:bg-blue-50 text-xs font-semibold text-slate-800"
                  >
                    <Icon name="globe" className="w-4 h-4 text-blue-600" />
                    <span>Share to Facebook</span>
                  </a>
                  <a
                    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setShowShareMenu(false)}
                    className="flex items-center space-x-2.5 px-3 py-2 rounded-xl hover:bg-slate-100 text-xs font-semibold text-slate-800"
                  >
                    <Icon name="share" className="w-4 h-4 text-slate-800" />
                    <span>Post on X (Twitter)</span>
                  </a>
                  <a
                    href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setShowShareMenu(false)}
                    className="flex items-center space-x-2.5 px-3 py-2 rounded-xl hover:bg-sky-50 text-xs font-semibold text-slate-800"
                  >
                    <Icon name="send" className="w-4 h-4 text-sky-600" />
                    <span>Send on Telegram</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="w-full flex items-center space-x-2.5 px-3 py-2 rounded-xl hover:bg-slate-100 text-xs font-semibold text-slate-800 text-left"
                  >
                    <Icon name="link" className="w-4 h-4 text-slate-600" />
                    <span>{copiedLink ? 'Link Copied!' : 'Copy Direct Link'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Bookmark Icon */}
          <button
            type="button"
            onClick={() => setBookmarked((b) => !b)}
            className={`p-1.5 rounded-full transition-colors ${
              bookmarked ? 'text-[#008751]' : 'text-slate-500 hover:text-slate-900'
            }`}
            aria-label="Save post"
          >
            <Icon
              name="bookmark"
              fill={bookmarked ? 'currentColor' : 'none'}
              className="w-5 h-5"
            />
          </button>
        </div>

        {/* Likes Counter Summary */}
        <div className="mt-2 text-xs font-bold text-slate-900">
          {reactionsCount.toLocaleString()} {reactionsCount === 1 ? 'community endorsement' : 'community endorsements'}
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

              return (
                <div key={c.id} className="flex items-start space-x-2.5 group">
                  {c.userAvatar ? (
                    <img
                      src={c.userAvatar}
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

                    {/* Facebook / IG Comment Micro-Actions */}
                    <div className="flex items-center space-x-4 mt-1 pl-2 text-[11px] font-semibold text-slate-400">
                      <span>{formatTimeAgo(c.createdAt)}</span>
                      <button
                        type="button"
                        onClick={() => handleToggleCommentLike(c.id)}
                        className={`hover:text-red-500 ${isCommentLiked ? 'text-red-500 font-bold' : ''}`}
                      >
                        {isCommentLiked ? 'Liked (1)' : 'Like'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReplyToComment(cName)}
                        className="hover:text-slate-700"
                      >
                        Reply
                      </button>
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
              className="text-slate-400 hover:text-slate-700"
            >
              <Icon name="x" className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Pill Comment Composer */}
        <form onSubmit={handlePostComment} className="flex items-center gap-2.5 pt-1">
          <div className="w-8 h-8 rounded-full bg-[#008751] text-white text-xs font-bold flex items-center justify-center shrink-0">
            {(user?.name || guestName || 'N').charAt(0).toUpperCase()}
          </div>

          {!user && (
            <input
              type="text"
              placeholder="Your name"
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              className="w-28 sm:w-32 px-3.5 py-2 text-xs rounded-full bg-white border border-slate-200/90 focus:outline-none focus:border-[#008751]"
            />
          )}

          <div className="flex-1 relative flex items-center">
            <input
              ref={commentInputRef}
              type="text"
              placeholder="Add a comment..."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              className="w-full pl-4 pr-11 py-2 text-xs rounded-full bg-white border border-slate-200/90 focus:outline-none focus:border-[#008751]"
            />
            <button
              type="submit"
              disabled={submittingComment || !commentText.trim()}
              className="absolute right-1.5 p-1.5 rounded-full bg-[#008751] hover:bg-[#006B3F] disabled:opacity-40 text-white transition-colors"
              aria-label="Send comment"
            >
              <Icon name="send" className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </div>

      {/* Instagram Live Modal Overlay */}
      {showLiveRoom && (
        <InstagramLiveModal report={report} onClose={() => setShowLiveRoom(false)} />
      )}
    </article>
  );
};
