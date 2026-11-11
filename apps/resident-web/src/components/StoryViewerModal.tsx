import React, { useState, useEffect, useRef } from 'react';
import { Icon } from './Icon';

export interface StoryItem {
  id: string;
  userId?: string;
  userName: string;
  userAvatar?: string;
  mediaUrl?: string;
  text?: string;
  bgGradient?: string;
  location?: string;
  createdAt: string;
}

interface StoryViewerModalProps {
  stories: StoryItem[];
  initialIndex: number;
  currentUser: any;
  onClose: () => void;
  onDeleteStory: (storyId: string) => void;
}

export const StoryViewerModal: React.FC<StoryViewerModalProps> = ({
  stories,
  initialIndex,
  currentUser,
  onClose,
  onDeleteStory,
}) => {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const timerRef = useRef<any>(null);

  const currentStory = stories[currentIndex];

  const canDelete =
    currentStory &&
    (currentStory.userId === currentUser?.id ||
      currentStory.userName === currentUser?.name ||
      ['ADMIN', 'SUPERADMIN', 'STAFF'].includes(currentUser?.role));

  useEffect(() => {
    setProgress(0);
  }, [currentIndex]);

  useEffect(() => {
    if (!currentStory || isPaused) return;

    const interval = 50; // update every 50ms
    const totalDuration = 5500; // 5.5 seconds per story
    const step = (interval / totalDuration) * 100;

    timerRef.current = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          // Advance to next story or close
          if (currentIndex < stories.length - 1) {
            setCurrentIndex((idx) => idx + 1);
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
  }, [currentIndex, currentStory, isPaused, stories.length, onClose]);

  const handlePrev = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (currentIndex > 0) {
      setCurrentIndex((idx) => idx - 1);
    }
  };

  const handleNext = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (currentIndex < stories.length - 1) {
      setCurrentIndex((idx) => idx + 1);
    } else {
      onClose();
    }
  };

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentStory) return;
    const confirmDelete = window.confirm('Are you sure you want to delete this status? It will be removed immediately.');
    if (!confirmDelete) return;

    onDeleteStory(currentStory.id);
    if (stories.length <= 1) {
      onClose();
    } else if (currentIndex >= stories.length - 1) {
      setCurrentIndex((idx) => Math.max(0, idx - 1));
    }
  };

  if (!currentStory) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-0 sm:p-4 animate-fadeIn select-none"
      onClick={onClose}
    >
      <div
        className="relative w-full h-full sm:h-[88vh] sm:max-w-md sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col justify-between bg-slate-950 text-white"
        onClick={(e) => e.stopPropagation()}
        onMouseDown={() => setIsPaused(true)}
        onMouseUp={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
      >
        {/* Top Progress Bars (Instagram Style) */}
        <div className="absolute top-0 inset-x-0 z-30 p-3 pt-3.5 space-y-2 bg-gradient-to-b from-black/80 via-black/40 to-transparent">
          <div className="flex items-center space-x-1.5">
            {stories.map((s, idx) => {
              const active = idx === currentIndex;
              const completed = idx < currentIndex;
              return (
                <div key={s.id} className="h-1 flex-1 bg-white/25 rounded-full overflow-hidden">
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

          {/* Header Row: User Info, Delete button, Close button */}
          <div className="flex items-center justify-between pt-1">
            <div className="flex items-center space-x-2.5">
              <div className="w-9 h-9 rounded-full overflow-hidden border-2 border-emerald-400 bg-slate-800 shrink-0">
                {currentStory.userAvatar ? (
                  <img
                    src={currentStory.userAvatar}
                    alt={currentStory.userName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-tr from-emerald-600 to-teal-500 font-bold text-xs text-white">
                    {currentStory.userName.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
              <div className="leading-tight">
                <div className="text-xs font-bold text-white flex items-center space-x-1.5">
                  <span>{currentStory.userName}</span>
                  <span className="text-[10px] text-white/60 font-normal">&bull; {currentStory.createdAt}</span>
                </div>
                {currentStory.location && (
                  <div className="text-[10px] text-emerald-300 font-medium flex items-center space-x-1">
                    <Icon name="pin" className="w-2.5 h-2.5" />
                    <span>{currentStory.location}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center space-x-2">
              {canDelete && (
                <button
                  type="button"
                  onClick={handleDelete}
                  title="Delete Story"
                  className="p-1.5 rounded-full bg-red-600/80 hover:bg-red-600 text-white transition-colors"
                >
                  <Icon name="trash" className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                title="Close"
                className="p-1.5 rounded-full bg-white/20 hover:bg-white/40 text-white transition-colors"
              >
                <Icon name="x" className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Story Body / Canvas */}
        <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
          {currentStory.mediaUrl ? (
            <div className="relative w-full h-full flex items-center justify-center bg-black">
              <img
                src={currentStory.mediaUrl}
                alt="Story media"
                className="w-full h-full object-cover"
              />
              {currentStory.text && (
                <div className="absolute bottom-16 inset-x-0 p-5 bg-gradient-to-t from-black/90 via-black/50 to-transparent">
                  <p className="text-white text-sm font-semibold text-center leading-relaxed drop-shadow-md">
                    {currentStory.text}
                  </p>
                </div>
              )}
            </div>
          ) : (
            // Text Status with Full Gradient Card (Facebook/Instagram style)
            <div
              className={`w-full h-full flex items-center justify-center p-8 bg-gradient-to-br ${
                currentStory.bgGradient || 'from-emerald-700 via-teal-800 to-slate-900'
              }`}
            >
              <div className="text-center max-w-sm space-y-4">
                <p className="text-white text-xl sm:text-2xl font-extrabold leading-snug tracking-tight drop-shadow-lg">
                  "{currentStory.text}"
                </p>
                {currentStory.location && (
                  <span className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-semibold text-white">
                    <Icon name="pin" className="w-3.5 h-3.5" />
                    <span>{currentStory.location}</span>
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Left/Right Tap Navigation Zones */}
          <div
            className="absolute inset-y-0 left-0 w-1/3 cursor-pointer z-20"
            onClick={handlePrev}
            title="Previous Story"
          />
          <div
            className="absolute inset-y-0 right-0 w-1/3 cursor-pointer z-20"
            onClick={handleNext}
            title="Next Story"
          />
        </div>

        {/* Bottom Interactive Bar (Reaction / Reply / Tip) */}
        <div className="relative z-30 p-3 bg-gradient-to-t from-black/90 via-black/60 to-transparent flex items-center space-x-2">
          <div className="flex-1 px-4 py-2 rounded-full bg-white/15 border border-white/20 text-xs text-white/70">
            Fix9ja Live Community Story
          </div>
          <button
            type="button"
            onClick={() => alert('Story reaction recorded!')}
            className="p-2 rounded-full bg-white/20 hover:bg-white/30 text-white"
            title="Send Love"
          >
            <Icon name="heart" className="w-4 h-4 text-pink-400" />
          </button>
        </div>
      </div>
    </div>
  );
};
