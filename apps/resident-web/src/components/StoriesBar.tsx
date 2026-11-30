import React, { useState, useEffect, useMemo } from 'react';
import { Icon } from './Icon';
import { api } from '../api/client';
import {
  StoryItem,
  StorySlide,
  UserStoryGroup,
  StoryViewerModal,
} from './StoryViewerModal';
import { CreateStoryModal } from './CreateStoryModal';

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export function parseStoryTimestamp(val: any): number {
  if (typeof val === 'number' && !isNaN(val)) return val;
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    if (!isNaN(parsed)) return parsed;
    if (val.toLowerCase().includes('just now')) return Date.now() - 30 * 1000;
    const minMatch = val.match(/(\d+)\s*m/);
    if (minMatch) return Date.now() - parseInt(minMatch[1], 10) * 60 * 1000;
    const hourMatch = val.match(/(\d+)\s*h/);
    if (hourMatch) return Date.now() - parseInt(hourMatch[1], 10) * 3600 * 1000;
  }
  return Date.now() - 60 * 1000;
}

export const getInitialSeedStories = (): StoryItem[] => {
  return [];
};

interface StoriesBarProps {
  currentUser: any;
  liveReports: any[];
  reports?: any[];
  onOpenLiveModal: (report: any) => void;
  onDeleteReport?: (reportId: string) => void;
  // External control from post avatar clicks
  externalViewerIndex?: number | null;
  onCloseExternalViewer?: () => void;
  onStoriesUpdated?: (stories: StoryItem[], userGroups: UserStoryGroup[]) => void;
}

export const StoriesBar: React.FC<StoriesBarProps> = ({
  currentUser,
  liveReports,
  reports = [],
  onOpenLiveModal,
  onDeleteReport,
  externalViewerIndex,
  onCloseExternalViewer,
  onStoriesUpdated,
}) => {
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [activeGroupIndex, setActiveGroupIndex] = useState<number | null>(null);
  const [isCreatingStory, setIsCreatingStory] = useState(false);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Automatically purge stories that reach 24 hours without needing a page refresh
  useEffect(() => {
    const interval = setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      setStories((prev) => {
        const stillFresh = prev.filter((item) => current - parseStoryTimestamp(item.createdAt) < TWENTY_FOUR_HOURS_MS);
        if (stillFresh.length !== prev.length) {
          try {
            localStorage.setItem('fix9ja_stories', JSON.stringify(stillFresh));
          } catch {}
          return stillFresh;
        }
        return prev;
      });
    }, 60000);
    return () => clearInterval(interval);
  }, []);

  // Sync external viewer trigger (e.g. when user clicks on a post profile avatar)
  useEffect(() => {
    if (typeof externalViewerIndex === 'number' && externalViewerIndex >= 0) {
      setActiveGroupIndex(externalViewerIndex);
    }
  }, [externalViewerIndex]);

  // Load saved real user stories from localStorage (purge legacy dummy story-civic-* items)
  useEffect(() => {
    try {
      const saved = localStorage.getItem('fix9ja_stories');
      if (saved) {
        const parsed: StoryItem[] = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          const freshUserStories = parsed.filter((item) => {
            if (!item || !item.id || item.id.startsWith('story-civic-')) return false;
            const ts = parseStoryTimestamp(item.createdAt);
            return Date.now() - ts < TWENTY_FOUR_HOURS_MS;
          });
          setStories(freshUserStories);
          localStorage.setItem('fix9ja_stories', JSON.stringify(freshUserStories));
          return;
        }
      }
    } catch (e) {
      console.warn('Failed to parse saved stories', e);
    }
    setStories([]);
  }, []);

  const saveStories = (newStories: StoryItem[]) => {
    const fresh = newStories.filter((item) => {
      if (!item || !item.id || item.id.startsWith('story-civic-')) return false;
      const ts = parseStoryTimestamp(item.createdAt);
      return Date.now() - ts < TWENTY_FOUR_HOURS_MS;
    });

    setStories(fresh);
    try {
      localStorage.setItem('fix9ja_stories', JSON.stringify(fresh));
    } catch (e) {
      console.warn('Failed to save stories to localStorage', e);
    }
  };

  const handleCreateStory = (story: StoryItem) => {
    const updated = [story, ...stories];
    saveStories(updated);

    setTimeout(() => {
      setActiveGroupIndex(0);
    }, 50);
  };

  const handleDeleteSlide = async (slideId: string) => {
    if (slideId.startsWith('report-story-')) {
      const reportId = slideId.replace('report-story-', '');
      try {
        await api.reports.delete(reportId);
        onDeleteReport?.(reportId);
      } catch {}
      return;
    }
    const updated = stories.filter((s) => s.id !== slideId);
    saveStories(updated);
  };

  // Group active unexpired stories + real recent community posts by user account
  const userGroups: UserStoryGroup[] = useMemo(() => {
    const fresh = stories.filter((s) => {
      if (!s || !s.id || s.id.startsWith('story-civic-')) return false;
      const ts = parseStoryTimestamp(s.createdAt);
      return nowMs - ts < TWENTY_FOUR_HOURS_MS;
    });

    const reportBackedStories: StoryItem[] = (reports || [])
      .filter((r: any) => {
        const rName = (r?.reporterName || '').trim();
        const ts = parseStoryTimestamp(r?.createdAt);
        return (
          r &&
          r.id &&
          rName &&
          !['Chidi Okafor', 'Community Resident', 'Community Guest'].includes(rName) &&
          nowMs - ts < TWENTY_FOUR_HOURS_MS
        );
      })
      .slice(0, 12)
      .map((r: any) => {
        const rName =
          (r.reporterName && r.reporterName !== 'Community Resident' ? r.reporterName : null) ||
          (r.reporterEmail ? r.reporterEmail.split('@')[0] : 'Resident');
        const rawMedia =
          r.videoUrl ||
          r.coverImage ||
          (Array.isArray(r.imageUrls) && r.imageUrls[0]) ||
          undefined;
        const mediaUrl =
          typeof rawMedia === 'string' && !rawMedia.startsWith('/images/') ? rawMedia : undefined;
        return {
          id: `report-story-${r.id}`,
          userId: r.reporterId,
          userName: rName,
          userAvatar: r.reporterAvatar || undefined,
          mediaUrl,
          mediaType: r.videoUrl ? 'video' : mediaUrl ? 'image' : 'text',
          text: r.title,
          bgGradient: 'from-emerald-600 via-[#008751] to-teal-950',
          location: r.publicArea || r.location?.publicArea || 'Nigeria Community',
          createdAt: parseStoryTimestamp(r.createdAt),
        };
      });

    const allItems = [...fresh, ...reportBackedStories];
    const groupMap = new Map<string, UserStoryGroup>();

    for (const item of allItems) {
      const key = item.userId
        ? `user-${item.userId}`
        : `name-${item.userName.toLowerCase().trim()}`;

      const slide: StorySlide = {
        id: item.id,
        mediaUrl: item.mediaUrl,
        mediaType: item.mediaType,
        text: item.text,
        bgGradient: item.bgGradient,
        location: item.location,
        createdAt: parseStoryTimestamp(item.createdAt),
      };

      if (!groupMap.has(key)) {
        groupMap.set(key, {
          userId: item.userId,
          userName: item.userName,
          userAvatar: item.userAvatar,
          slides: [slide],
          latestTimestamp: slide.createdAt,
        });
      } else {
        const group = groupMap.get(key)!;
        group.slides.push(slide);
        if (slide.createdAt > group.latestTimestamp) {
          group.latestTimestamp = slide.createdAt;
          if (item.userAvatar) group.userAvatar = item.userAvatar;
          if (item.userName) group.userName = item.userName;
        }
      }
    }

    groupMap.forEach((group) => {
      group.slides.sort((a, b) => a.createdAt - b.createdAt);
    });

    return Array.from(groupMap.values()).sort(
      (a, b) => b.latestTimestamp - a.latestTimestamp
    );
  }, [stories, reports, nowMs]);

  // Inform parent of stories & userGroups for matching with feed post avatars
  useEffect(() => {
    onStoriesUpdated?.(stories, userGroups);
  }, [stories, userGroups, onStoriesUpdated]);

  const myGroupIndex = userGroups.findIndex(
    (g) =>
      (currentUser?.id && g.userId === currentUser.id) ||
      (currentUser?.name && g.userName === currentUser.name)
  );
  const myGroup = myGroupIndex >= 0 ? userGroups[myGroupIndex] : null;

  const handleCloseViewer = () => {
    setActiveGroupIndex(null);
    onCloseExternalViewer?.();
  };

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl sm:rounded-3xl p-3.5 sm:p-5 shadow-2xs">
      <div
        className="flex items-center space-x-3.5 sm:space-x-5 overflow-x-auto pb-1 scrollbar-none [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden select-none"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {/* 1. Add Status / Your Story Circle */}
        <div className="flex flex-col items-center space-y-1 sm:space-y-1.5 shrink-0 group">
          <div className="relative p-0.5 rounded-full transition-transform group-hover:scale-105">
            <button
              type="button"
              onClick={() => {
                if (myGroup) {
                  setActiveGroupIndex(myGroupIndex);
                } else {
                  setIsCreatingStory(true);
                }
              }}
              className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden border-2 ${
                myGroup
                  ? 'border-[#008751] ring-2 ring-[#008751]/30'
                  : 'border-slate-200'
              } bg-slate-100 flex items-center justify-center focus:outline-none cursor-pointer`}
              title={myGroup ? `View your active status (${myGroup.slides.length} slides)` : 'Post a status update'}
            >
              {currentUser?.avatar ? (
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name || 'You'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm">
                  {currentUser?.name ? (
                    currentUser.name.charAt(0).toUpperCase()
                  ) : (
                    <Icon name="user" className="w-5 h-5 sm:w-6 sm:h-6 text-slate-400" />
                  )}
                </div>
              )}
            </button>

            {/* Quick "+ Add" Button Overlay */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsCreatingStory(true);
              }}
              className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-[#008751] hover:bg-emerald-700 border-2 border-white flex items-center justify-center text-white shadow-xs focus:outline-none transition-transform active:scale-95 cursor-pointer"
              title="Add new status update"
            >
              <Icon name="plus" className="w-3 h-3" strokeWidth={3} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (myGroup) {
                setActiveGroupIndex(myGroupIndex);
              } else {
                setIsCreatingStory(true);
              }
            }}
            className="text-[11px] sm:text-xs font-bold text-slate-800 tracking-tight hover:text-[#008751] transition-colors cursor-pointer"
          >
            {myGroup ? `You (${myGroup.slides.length})` : 'Add Status'}
          </button>
        </div>

        {/* 2. Active Instagram Live Broadcast Circles (small status circles for every active live) */}
        {liveReports.map((liveRep) => {
          const liveAvatar = liveRep.reporterAvatar || liveRep.coverImage || '/images/awolowo-crater.jpg';
          const liveLabel = liveRep.reporterName ? liveRep.reporterName.split(' ')[0] : 'Live Now';
          return (
            <button
              key={`live-circle-${liveRep.id}`}
              type="button"
              onClick={() => onOpenLiveModal(liveRep)}
              className="flex flex-col items-center space-y-1 sm:space-y-1.5 shrink-0 group focus:outline-none cursor-pointer"
              title={`Tap to join ${liveRep.reporterName || 'Resident'}'s live broadcast`}
            >
              <div className="p-0.5 rounded-full bg-gradient-to-tr from-yellow-400 via-pink-600 to-red-600 ring-2 ring-red-500/40 animate-pulse transition-transform group-hover:scale-105">
                <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden border-2 border-white bg-slate-950">
                  <img
                    src={liveAvatar}
                    alt={liveRep.reporterName || 'Live Incident Stream'}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-red-900/25 flex items-center justify-center">
                    <span className="w-2 h-2 rounded-full bg-red-500 animate-ping absolute" />
                    <Icon name="radio" className="w-4 h-4 sm:w-5 sm:h-5 text-white drop-shadow relative" />
                  </div>
                  <div className="absolute bottom-0 inset-x-0 bg-red-600 text-[7px] sm:text-[8px] font-black text-white text-center py-0.5 tracking-widest uppercase">
                    LIVE
                  </div>
                </div>
              </div>
              <span className="text-[11px] sm:text-xs font-bold text-red-600 tracking-tight flex items-center space-x-1 max-w-[74px] truncate">
                <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-ping shrink-0" />
                <span className="truncate">{liveLabel}</span>
              </span>
            </button>
          );
        })}

        {/* 3. Community Residents Status Rings (One Ring per User Account) */}
        {userGroups.map((group, index) => {
          if (myGroup && index === myGroupIndex) {
            return null;
          }

          const latestSlide = group.slides[group.slides.length - 1];
          const hasMultiple = group.slides.length > 1;

          return (
            <button
              key={group.userId || group.userName}
              type="button"
              onClick={() => setActiveGroupIndex(index)}
              className="flex flex-col items-center space-y-1 sm:space-y-1.5 shrink-0 group focus:outline-none cursor-pointer"
              title={`${group.userName}: ${group.slides.length} status update${hasMultiple ? 's' : ''} (Disappears after 24h)`}
            >
              <div className="relative p-0.5 rounded-full bg-gradient-to-tr from-[#008751] via-emerald-500 to-amber-400 ring-2 ring-[#008751]/25 transition-transform group-hover:scale-105">
                <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden border-2 border-white bg-slate-900 flex items-center justify-center">
                  {latestSlide.mediaUrl ? (
                    latestSlide.mediaType === 'video' ? (
                      <video
                        src={latestSlide.mediaUrl}
                        muted
                        playsInline
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <img
                        src={latestSlide.mediaUrl}
                        alt={group.userName}
                        className="w-full h-full object-cover"
                      />
                    )
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center p-1.5 bg-gradient-to-br from-emerald-600 via-[#008751] to-teal-950"
                    >
                      <span className="text-[9px] sm:text-[10px] text-white font-extrabold line-clamp-2 text-center leading-tight">
                        {latestSlide.text}
                      </span>
                    </div>
                  )}
                </div>

                {hasMultiple && (
                  <div className="absolute top-0 right-0 w-4 h-4 rounded-full bg-slate-900 text-white text-[8px] sm:text-[9px] font-black border border-white flex items-center justify-center shadow-xs">
                    {group.slides.length}
                  </div>
                )}
              </div>

              <span className="text-[11px] sm:text-xs font-semibold text-slate-700 truncate max-w-[70px] sm:max-w-[78px] tracking-tight">
                {group.userName.split(' ')[0]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Story Creator Popup */}
      {isCreatingStory && (
        <CreateStoryModal
          currentUser={currentUser}
          onClose={() => setIsCreatingStory(false)}
          onCreateStory={handleCreateStory}
        />
      )}

      {/* Full-Screen Instagram / Facebook / WhatsApp Story Viewer */}
      {activeGroupIndex !== null && (
        <StoryViewerModal
          groups={userGroups}
          initialGroupIndex={activeGroupIndex}
          currentUser={currentUser}
          onClose={handleCloseViewer}
          onDeleteSlide={handleDeleteSlide}
        />
      )}
    </div>
  );
};
