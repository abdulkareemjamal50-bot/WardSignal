import React, { useState, useEffect, useRef } from 'react';
// @ts-ignore
import { createPortal } from 'react-dom';
import { Icon, ReactionBadge } from './Icon';

export interface StorySlide {
  id: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video' | 'text';
  text?: string;
  bgGradient?: string;
  location?: string;
  createdAt: number; // timestamp ms
}

export interface StoryItem {
  id: string;
  userId?: string;
  userName: string;
  userAvatar?: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video' | 'text';
  text?: string;
  bgGradient?: string;
  location?: string;
  createdAt: number; // timestamp ms
}

export interface UserStoryGroup {
  userId?: string;
  userName: string;
  userAvatar?: string;
  slides: StorySlide[];
  latestTimestamp: number;
}

export function formatStoryTime(timestamp: number): string {
  const diffMs = Math.max(0, Date.now() - timestamp);
  const diffMins = Math.floor(diffMs / (60 * 1000));
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return '24h';
}

export function getStoryBackground(bgGradient?: string): string {
  if (!bgGradient) {
    return 'linear-gradient(135deg, #059669 0%, #008751 50%, #064e3b 100%)';
  }
  const str = bgGradient.toLowerCase();
  if (str.includes('rose') || str.includes('pink') || str.includes('sunset')) {
    return 'linear-gradient(135deg, #f43f5e 0%, #db2777 50%, #f59e0b 100%)';
  }
  if (str.includes('indigo') || str.includes('purple')) {
    return 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 50%, #0f172a 100%)';
  }
  if (str.includes('cyan') || str.includes('blue')) {
    return 'linear-gradient(135deg, #0891b2 0%, #2563eb 50%, #1e1b4b 100%)';
  }
  if (str.includes('amber') || str.includes('orange') || str.includes('red')) {
    return 'linear-gradient(135deg, #f59e0b 0%, #ea580c 50%, #b91c1c 100%)';
  }
  return 'linear-gradient(135deg, #059669 0%, #008751 50%, #064e3b 100%)';
}

function isVideoMedia(url?: string, type?: string): boolean {
  if (type === 'video') return true;
  if (!url) return false;
  const lower = url.toLowerCase();
  return (
    lower.startsWith('data:video') ||
    lower.endsWith('.mp4') ||
    lower.endsWith('.mov') ||
    lower.endsWith('.webm') ||
    (lower.includes('blob:') && type === 'video')
  );
}

interface StoryViewerModalProps {
  groups: UserStoryGroup[];
  initialGroupIndex: number;
  currentUser: any;
  onClose: () => void;
  onDeleteSlide: (slideId: string) => void;
}

export const StoryViewerModal: React.FC<StoryViewerModalProps> = ({
  groups,
  initialGroupIndex,
  currentUser,
  onClose,
  onDeleteSlide,
}) => {
  const [mounted, setMounted] = useState(false);
  const [groupIndex, setGroupIndex] = useState(initialGroupIndex);
  const [slideIndex, setSlideIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [slideDuration, setSlideDuration] = useState(5500);
  const [imageError, setImageError] = useState(false);
  const timerRef = useRef<any>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Update indices when initialGroupIndex changes
  useEffect(() => {
    setGroupIndex(initialGroupIndex);
    setSlideIndex(0);
    setProgress(0);
    setImageError(false);
  }, [initialGroupIndex]);

  // Safe bounds resolution
  const safeGroupIndex = Math.max(0, Math.min(groupIndex, Math.max(0, groups.length - 1)));
  const currentGroup = groups[safeGroupIndex];
  const safeSlideIndex = currentGroup?.slides?.length
    ? Math.max(0, Math.min(slideIndex, currentGroup.slides.length - 1))
    : 0;
  const currentSlide = currentGroup?.slides?.[safeSlideIndex];
  const isVideo = currentSlide ? isVideoMedia(currentSlide.mediaUrl, currentSlide.mediaType) : false;

  const canDelete =
    currentSlide &&
    (currentGroup?.userId === currentUser?.id ||
      currentGroup?.userName === currentUser?.name ||
      currentGroup?.userName === 'You' ||
      ['ADMIN', 'SUPERADMIN', 'STAFF', 'MODERATOR'].includes(currentUser?.role));

  // Lock background scroll on mount
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') handlePrev();
      if (e.key === 'ArrowRight') handleNext();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  // Reset progress and duration when slide or group changes
  useEffect(() => {
    setProgress(0);
    setSlideDuration(5500);
    setImageError(false);
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
      videoRef.current.play().catch(() => {});
    }
  }, [safeGroupIndex, safeSlideIndex]);

  // Timer loop for story progress
  useEffect(() => {
    if (!currentSlide || isPaused) return;

    const interval = 50;
    const step = (interval / slideDuration) * 100;

    timerRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          if (currentGroup && safeSlideIndex < currentGroup.slides.length - 1) {
            setSlideIndex((idx) => idx + 1);
            return 0;
          } else if (safeGroupIndex < groups.length - 1) {
            setGroupIndex((gIdx) => gIdx + 1);
            setSlideIndex(0);
            return 0;
          } else {
            onClose();
            return 100;
          }
        }
        return prev + step;
      });
    }, interval);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [safeGroupIndex, safeSlideIndex, currentSlide, isPaused, slideDuration, currentGroup, groups.length, onClose]);

  const handlePrev = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (safeSlideIndex > 0) {
      setSlideIndex((idx) => idx - 1);
    } else if (safeGroupIndex > 0) {
      const prevGroup = groups[safeGroupIndex - 1];
      setGroupIndex((gIdx) => gIdx - 1);
      setSlideIndex(Math.max(0, (prevGroup?.slides?.length || 1) - 1));
    }
  };

  const handleNext = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (currentGroup && safeSlideIndex < currentGroup.slides.length - 1) {
      setSlideIndex((idx) => idx + 1);
    } else if (safeGroupIndex < groups.length - 1) {
      setGroupIndex((gIdx) => gIdx + 1);
      setSlideIndex(0);
    } else {
      onClose();
    }
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentSlide) return;
    const confirmDelete = window.confirm(
      'Are you sure you want to delete this status update? It will be removed immediately.'
    );
    if (!confirmDelete) return;

    onDeleteSlide(currentSlide.id);

    if (currentGroup.slides.length <= 1) {
      if (groups.length <= 1) {
        onClose();
      } else if (safeGroupIndex >= groups.length - 1) {
        setGroupIndex((g) => Math.max(0, g - 1));
        setSlideIndex(0);
      }
    } else {
      setSlideIndex((idx) => Math.max(0, Math.min(idx, currentGroup.slides.length - 2)));
    }
  };

  if (!currentGroup || !currentSlide) return null;

  const content = (
    <div
      className="fixed inset-0 z-[99999] bg-black/90 backdrop-blur-md flex items-center justify-center p-0 sm:p-4 select-none overflow-hidden animate-fadeIn"
      onClick={onClose}
    >
      {/* Laptop / Desktop Left Chevron Button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handlePrev();
        }}
        className="hidden md:flex items-center justify-center w-12 h-12 rounded-full bg-white/10 hover:bg-white/25 text-white transition-all mr-6 focus:outline-none shrink-0 cursor-pointer shadow-lg"
        title="Previous Status"
      >
        <Icon name="chevronLeft" className="w-6 h-6" />
      </button>

      {/* Main Story Container (Instagram / WhatsApp 9:16 aspect ratio box) */}
      <div
        className="relative w-full h-[100dvh] sm:h-[88vh] sm:max-h-[820px] sm:max-w-[420px] sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col justify-between bg-slate-900 text-white shrink-0 border-2 border-white/20"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={() => setIsPaused(true)}
        onMouseUp={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
      >
        {/* Top Progress Bars (Multi-Slide Instagram / WhatsApp Style) */}
        <div className="absolute top-0 inset-x-0 z-30 p-3 pt-3.5 space-y-2 bg-gradient-to-b from-black/90 via-black/50 to-transparent">
          <div className="flex items-center space-x-1.5">
            {currentGroup.slides.map((s, idx) => {
              const active = idx === safeSlideIndex;
              const completed = idx < safeSlideIndex;
              return (
                <div key={s.id} className="h-1 flex-1 bg-white/30 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-white transition-all duration-75"
                    style={{
                      width: completed ? '100%' : active ? `${progress}%` : '0%',
                    }}
                  />
                </div>
              );
            })}
          </div>

          {/* Header Row: User Info, Slide Indicator, Volume Toggle, Delete, Close */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-emerald-400 bg-slate-800 shrink-0 shadow-sm">
                {currentGroup.userAvatar ? (
                  <img
                    src={currentGroup.userAvatar}
                    alt={currentGroup.userName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-slate-700 text-white font-bold text-xs">
                    {currentGroup.userName.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>

              <div>
                <div className="flex items-center space-x-1.5">
                  <span className="font-bold text-xs sm:text-sm text-white drop-shadow truncate max-w-[140px]">
                    {currentGroup.userName}
                  </span>
                  <span className="text-[10px] text-white/80 font-normal">
                    &bull; {formatStoryTime(currentSlide.createdAt)}
                  </span>
                  {currentGroup.slides.length > 1 && (
                    <span className="text-[10px] bg-white/20 px-1.5 py-0.2 rounded-full font-semibold">
                      {safeSlideIndex + 1}/{currentGroup.slides.length}
                    </span>
                  )}
                </div>
                {currentSlide.location && (
                  <div className="text-[10px] text-emerald-300 font-medium flex items-center space-x-1">
                    <Icon name="pin" className="w-2.5 h-2.5" />
                    <span className="truncate max-w-[150px]">{currentSlide.location}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center space-x-1.5">
              {isVideo && (
                <button
                  type="button"
                  onClick={() => setIsMuted(!isMuted)}
                  title={isMuted ? 'Unmute Audio' : 'Mute Audio'}
                  className="p-1.5 rounded-full bg-white/20 hover:bg-white/40 text-white transition-colors cursor-pointer"
                >
                  <Icon name={isMuted ? 'volumeMute' : 'volume'} className="w-4 h-4" />
                </button>
              )}

              {canDelete && (
                <button
                  type="button"
                  onClick={handleDelete}
                  title="Delete this status update"
                  className="p-1.5 rounded-full bg-red-600/80 hover:bg-red-600 text-white transition-colors cursor-pointer"
                >
                  <Icon name="trash" className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                title="Close"
                className="p-1.5 rounded-full bg-white/20 hover:bg-white/40 text-white transition-colors cursor-pointer"
              >
                <Icon name="x" className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Story Body / Media Canvas */}
        <div className="relative w-full h-full flex items-center justify-center overflow-hidden bg-slate-950">
          {currentSlide.mediaUrl && !imageError ? (
            isVideo ? (
              // Short Video Player
              <div className="relative w-full h-full flex items-center justify-center bg-black">
                <video
                  ref={videoRef}
                  src={currentSlide.mediaUrl}
                  autoPlay
                  playsInline
                  loop={false}
                  muted={isMuted}
                  onLoadedMetadata={(e) => {
                    const dur = e.currentTarget.duration * 1000;
                    if (dur > 1000 && dur < 65000) {
                      setSlideDuration(dur);
                    }
                  }}
                  className="w-full h-full object-contain"
                />
                {currentSlide.text && (
                  <div className="absolute bottom-16 inset-x-0 p-5 bg-gradient-to-t from-black/95 via-black/60 to-transparent">
                    <p className="text-white text-xs sm:text-sm font-semibold text-center leading-relaxed drop-shadow-md">
                      {currentSlide.text}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              // Photo Display
              <div className="relative w-full h-full flex items-center justify-center bg-black overflow-hidden">
                <div
                  className="absolute inset-0 bg-cover bg-center filter blur-xl opacity-40 scale-110 pointer-events-none"
                  style={{ backgroundImage: `url(${currentSlide.mediaUrl})` }}
                />
                <img
                  src={currentSlide.mediaUrl}
                  alt="Story"
                  onError={() => setImageError(true)}
                  className="relative z-10 max-w-full max-h-full object-contain"
                />
                {currentSlide.text && (
                  <div className="absolute bottom-16 inset-x-0 z-20 p-5 bg-gradient-to-t from-black/95 via-black/60 to-transparent">
                    <p className="text-white text-xs sm:text-sm font-semibold text-center leading-relaxed drop-shadow-md">
                      {currentSlide.text}
                    </p>
                  </div>
                )}
              </div>
            )
          ) : (
            // Text Status with Fullscreen Gradient Card (Facebook/Instagram Style)
            <div
              className="w-full h-full flex items-center justify-center p-8 relative overflow-hidden"
              style={{ background: getStoryBackground(currentSlide.bgGradient) }}
            >
              <div className="text-center max-w-sm space-y-4 relative z-10">
                <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-md mx-auto flex items-center justify-center text-white shadow-sm">
                  <Icon name="sparkle" className="w-6 h-6" />
                </div>
                <p className="text-white text-base sm:text-lg md:text-xl font-extrabold leading-relaxed tracking-tight drop-shadow-md px-2">
                  &ldquo;{currentSlide.text || 'Community status update'}&rdquo;
                </p>
                {currentSlide.location && (
                  <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-white/25 backdrop-blur-md text-xs font-semibold text-white shadow-xs">
                    <Icon name="pin" className="w-3.5 h-3.5" />
                    <span>{currentSlide.location}</span>
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Left/Right Tap Navigation Touch Zones */}
          <div
            className="absolute inset-y-0 left-0 w-1/3 cursor-pointer z-20"
            onClick={handlePrev}
            title="Previous Status"
          />
          <div
            className="absolute inset-y-0 right-0 w-1/3 cursor-pointer z-20"
            onClick={handleNext}
            title="Next Status"
          />
        </div>

        {/* Bottom Interactive Bar */}
        <div className="relative z-30 p-3 bg-gradient-to-t from-black/90 via-black/60 to-transparent flex items-center space-x-2">
          <div className="flex-1 px-4 py-2 rounded-full bg-white/15 border border-white/20 text-xs text-white/80 font-medium truncate">
            Fix9ja Community Status &bull; 24h
          </div>
          {(['LOVE', 'LIKE', 'FIRE', 'CLAP'] as const).map((rx) => (
            <button
              key={rx}
              type="button"
              onClick={() => alert('Status reaction recorded!')}
              className="p-1.5 rounded-full bg-white/15 hover:bg-white/30 text-white transition-transform hover:scale-115 active:scale-95 cursor-pointer shrink-0"
              title={`React with ${rx}`}
            >
              <ReactionBadge type={rx} size="sm" />
            </button>
          ))}
        </div>
      </div>

      {/* Laptop / Desktop Right Chevron Button */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleNext();
        }}
        className="hidden md:flex items-center justify-center w-12 h-12 rounded-full bg-white/10 hover:bg-white/25 text-white transition-all ml-6 focus:outline-none shrink-0 cursor-pointer shadow-lg"
        title="Next Status"
      >
        <Icon name="chevronRight" className="w-6 h-6" />
      </button>
    </div>
  );

  if (!mounted || typeof document === 'undefined') return null;
  return createPortal(content, document.body);
};
