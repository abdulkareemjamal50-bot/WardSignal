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

  // Strict truth: ONLY active live broadcasts (never completed replays with videoUrl)
  const verifiedActiveLives = useMemo(() => {
    return (liveReports || []).filter((r: any) => Boolean(r?.isLive) && !r?.videoUrl);
  }, [liveReports]);

  // Check if current user is actively broadcasting live
  const myActiveLive = useMemo(() => {
    if (!currentUser) return null;
    return verifiedActiveLives.find((r: any) => {
      const isId = r.reporterId && currentUser.id && r.reporterId === currentUser.id;
      const isEmail = r.reporterEmail && currentUser.email && r.reporterEmail.toLowerCase() === currentUser.email.toLowerCase();
      const isName = r.reporterName && currentUser.name && r.reporterName.toLowerCase() === currentUser.name.toLowerCase();
      return isId || isEmail || isName;
    });
  }, [verifiedActiveLives, currentUser]);

  // Unified community user circles: EXACTLY ONE circle per resident identity.
  // If a resident is currently live, their permanent circle displays the red LIVE badge and ring.
  // When live ends, the LIVE ring disappears and their circle reverts to regular story / post.
  const unifiedUserCircles = useMemo(() => {
    const map = new Map<string, {
      userId?: string;
      userName: string;
      userAvatar?: string;
      isLive: boolean;
      liveReport?: any;
      groupIndex?: number;
      slidesCount?: number;
      mediaUrl?: string;
      mediaType?: string;
      text?: string;
    }>();

    // 1. Add active live broadcasters
    verifiedActiveLives.forEach((liveRep: any) => {
      const isMe = currentUser && (
        (liveRep.reporterId && liveRep.reporterId === currentUser.id) ||
        (liveRep.reporterEmail && currentUser.email && liveRep.reporterEmail.toLowerCase() === currentUser.email.toLowerCase()) ||
        (liveRep.reporterName && currentUser.name && liveRep.reporterName.toLowerCase() === currentUser.name.toLowerCase())
      );
      if (isMe) return;

      const rName =
        (liveRep.reporterName && liveRep.reporterName !== 'Community Resident' ? liveRep.reporterName : null) ||
        (liveRep.reporterEmail ? liveRep.reporterEmail.split('@')[0] : 'Resident');
      const key = liveRep.reporterId ? `user-${liveRep.reporterId}` : `name-${rName.toLowerCase().trim()}`;
      const avatar = liveRep.reporterAvatar || liveRep.coverImage;

      map.set(key, {
        userId: liveRep.reporterId,
        userName: rName,
        userAvatar: avatar,
        isLive: true,
        liveReport: liveRep,
      });
    });

    // 2. Merge regular community status groups for other users
    userGroups.forEach((group, index) => {
      if (myGroup && index === myGroupIndex) return;

      const key = group.userId ? `user-${group.userId}` : `name-${group.userName.toLowerCase().trim()}`;
      const existing = map.get(key);
      const latestSlide = group.slides[group.slides.length - 1];

      if (existing) {
        // User is currently live: retain their single circle and attach story group index
        existing.groupIndex = index;
        existing.slidesCount = group.slides.length;
        if (!existing.userAvatar && group.userAvatar) {
          existing.userAvatar = group.userAvatar;
        }
      } else {
        // User is not live: single permanent story circle
        map.set(key, {
          userId: group.userId,
          userName: group.userName,
          userAvatar: group.userAvatar,
          isLive: false,
          groupIndex: index,
          slidesCount: group.slides.length,
          mediaUrl: latestSlide?.mediaUrl,
          mediaType: latestSlide?.mediaType,
          text: latestSlide?.text,
        });
      }
    });

    return Array.from(map.values());
  }, [liveReports, userGroups, currentUser, myGroup, myGroupIndex]);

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
        {/* 1. Add Status / Your Permanent Profile Circle (Shows LIVE ring when You are broadcasting) */}
        <div className="flex flex-col items-center space-y-1 sm:space-y-1.5 shrink-0 group">
          <div className="relative p-0.5 rounded-full transition-transform group-hover:scale-105">
            <button
              type="button"
              onClick={() => {
                if (myActiveLive) {
                  onOpenLiveModal(myActiveLive);
                } else if (myGroup) {
                  setActiveGroupIndex(myGroupIndex);
                } else {
                  setIsCreatingStory(true);
                }
              }}
              className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden border-2 ${
                myActiveLive
                  ? 'border-red-500 ring-2 ring-red-500/50'
                  : myGroup
                  ? 'border-[#008751] ring-2 ring-[#008751]/30'
                  : 'border-slate-200'
              } bg-slate-100 flex items-center justify-center focus:outline-none cursor-pointer`}
              title={
                myActiveLive
                  ? 'You are LIVE! Tap to view your live broadcast'
                  : myGroup
                  ? `View your active status (${myGroup.slides.length} slides)`
                  : 'Post a status update'
              }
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

              {/* LIVE badge overlay when You are broadcasting */}
              {myActiveLive && (
                <div className="absolute bottom-0 inset-x-0 bg-red-600 text-[7px] sm:text-[8px] font-black text-white text-center py-0.5 tracking-widest uppercase">
                  LIVE
                </div>
              )}
            </button>

            {/* Quick "+ Add" Button Overlay (shown when not currently broadcasting) */}
            {!myActiveLive && (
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
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              if (myActiveLive) {
                onOpenLiveModal(myActiveLive);
              } else if (myGroup) {
                setActiveGroupIndex(myGroupIndex);
              } else {
                setIsCreatingStory(true);
              }
            }}
            className={`text-[11px] sm:text-xs font-bold tracking-tight transition-colors cursor-pointer flex items-center space-x-1 ${
              myActiveLive ? 'text-red-600' : 'text-slate-800 hover:text-[#008751]'
            }`}
          >
            {myActiveLive && <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-ping shrink-0" />}
            <span>{myActiveLive ? 'You (LIVE)' : myGroup ? `You (${myGroup.slides.length})` : 'Add Status'}</span>
          </button>
        </div>

        {/* 2. Unified Community Resident Status Circles (Strictly ONE Circle per User Account) */}
        {unifiedUserCircles.map((userCircle) => {
          const hasMultiple = (userCircle.slidesCount ?? 0) > 1;
          const displayLabel = userCircle.userName ? userCircle.userName.split(' ')[0] : 'Resident';

          if (userCircle.isLive && userCircle.liveReport) {
            // Active Live Broadcast Circle for this user (real avatar or clean default initials)
            const liveAvatar = userCircle.userAvatar || null;
            const liveInitial = (userCircle.userName || 'R').charAt(0).toUpperCase();
            return (
              <button
                key={userCircle.userId ? `live-user-${userCircle.userId}` : `live-user-${userCircle.userName}`}
                type="button"
                onClick={() => onOpenLiveModal(userCircle.liveReport)}
                className="flex flex-col items-center space-y-1 sm:space-y-1.5 shrink-0 group focus:outline-none cursor-pointer"
                title={`${userCircle.userName} is LIVE. Tap to watch broadcast.`}
              >
                <div className="p-0.5 rounded-full bg-gradient-to-tr from-yellow-400 via-pink-600 to-red-600 ring-2 ring-red-500/40 animate-pulse transition-transform group-hover:scale-105">
                  <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden border-2 border-white bg-[#147A52] flex items-center justify-center">
                    {liveAvatar ? (
                      <img
                        src={liveAvatar}
                        alt={userCircle.userName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-white font-extrabold text-lg">
                        {liveInitial}
                      </span>
                    )}
                    <div className="absolute bottom-0 inset-x-0 bg-red-600 text-[7px] sm:text-[8px] font-black text-white text-center py-0.5 tracking-widest uppercase">
                      LIVE
                    </div>
                  </div>
                </div>
                <span className="text-[11px] sm:text-xs font-bold text-red-600 tracking-tight flex items-center space-x-1 max-w-[74px] truncate">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-ping shrink-0" />
                  <span className="truncate">{displayLabel}</span>
                </span>
              </button>
            );
          }

          // Regular 24h Civic Story Circle for this user
          return (
            <button
              key={userCircle.userId ? `story-user-${userCircle.userId}` : `story-user-${userCircle.userName}`}
              type="button"
              onClick={() => {
                if (typeof userCircle.groupIndex === 'number') {
                  setActiveGroupIndex(userCircle.groupIndex);
                }
              }}
              className="flex flex-col items-center space-y-1 sm:space-y-1.5 shrink-0 group focus:outline-none cursor-pointer"
              title={`${userCircle.userName}: ${userCircle.slidesCount || 1} status update${hasMultiple ? 's' : ''}`}
            >
              <div className="relative p-0.5 rounded-full bg-gradient-to-tr from-[#008751] via-emerald-500 to-amber-400 ring-2 ring-[#008751]/25 transition-transform group-hover:scale-105">
                <div className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-full overflow-hidden border-2 border-white bg-slate-900 flex items-center justify-center">
                  {userCircle.mediaUrl ? (
                    userCircle.mediaType === 'video' ? (
                      <video
                        src={userCircle.mediaUrl}
                        muted
                        playsInline
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <img
                        src={userCircle.mediaUrl}
                        alt={userCircle.userName}
                        className="w-full h-full object-cover"
                      />
                    )
                  ) : userCircle.userAvatar ? (
                    <img
                      src={userCircle.userAvatar}
                      alt={userCircle.userName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center p-1.5 bg-gradient-to-br from-emerald-600 via-[#008751] to-teal-950"
                    >
                      <span className="text-[9px] sm:text-[10px] text-white font-extrabold line-clamp-2 text-center leading-tight">
                        {userCircle.text || userCircle.userName.charAt(0)}
                      </span>
                    </div>
                  )}
                </div>

                {hasMultiple && (
                  <div className="absolute top-0 right-0 w-4 h-4 rounded-full bg-slate-900 text-white text-[8px] sm:text-[9px] font-black border border-white flex items-center justify-center shadow-xs">
                    {userCircle.slidesCount}
                  </div>
                )}
              </div>

              <span className="text-[11px] sm:text-xs font-semibold text-slate-700 truncate max-w-[70px] sm:max-w-[78px] tracking-tight">
                {displayLabel}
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
