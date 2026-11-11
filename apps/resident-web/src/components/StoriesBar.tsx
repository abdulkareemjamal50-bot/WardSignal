import React, { useState, useEffect } from 'react';
import { Icon, IconName } from './Icon';
import { StoryItem, StoryViewerModal } from './StoryViewerModal';
import { CreateStoryModal } from './CreateStoryModal';

const INITIAL_DEFAULT_STORIES: StoryItem[] = [
  {
    id: 'story-civic-1',
    userName: 'Chidi Okonkwo',
    location: 'Surulere, Lagos',
    text: 'Drainage desilting started on Ogunlana Drive this morning! Big relief for the rainy season.',
    bgGradient: 'from-emerald-600 via-[#008751] to-teal-950',
    createdAt: '25m ago',
  },
  {
    id: 'story-civic-2',
    userName: 'Folake Adeyemi',
    location: 'Ikeja GRA',
    mediaUrl: '/images/fixed-road.jpg',
    text: 'Pothole patch completed on Isaac John street. Traffic flowing smoothly now!',
    createdAt: '1h ago',
  },
  {
    id: 'story-civic-3',
    userName: 'Babajide S.',
    location: 'Admiralty Way, Lekki',
    text: 'New solar streetlights installed on Admiralty Way. Safe movement at night!',
    bgGradient: 'from-indigo-600 via-purple-700 to-slate-900',
    createdAt: '3h ago',
  },
];

interface StoriesBarProps {
  currentUser: any;
  liveReports: any[];
  onOpenLiveModal: (report: any) => void;
  categories: {
    id: string;
    label: string;
    icon: IconName;
    image: string;
    match: string;
  }[];
  selectedCategory: string;
  onSelectCategory: (id: string) => void;
}

export const StoriesBar: React.FC<StoriesBarProps> = ({
  currentUser,
  liveReports,
  onOpenLiveModal,
  categories,
  selectedCategory,
  onSelectCategory,
}) => {
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [activeStoryIndex, setActiveStoryIndex] = useState<number | null>(null);
  const [isCreatingStory, setIsCreatingStory] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('fix9ja_stories');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setStories(parsed);
          return;
        }
      }
    } catch (e) {
      console.warn('Failed to parse saved stories', e);
    }
    setStories(INITIAL_DEFAULT_STORIES);
  }, []);

  const saveStories = (newStories: StoryItem[]) => {
    setStories(newStories);
    try {
      localStorage.setItem('fix9ja_stories', JSON.stringify(newStories));
    } catch (e) {
      console.warn('Failed to save stories to localStorage', e);
    }
  };

  const handleCreateStory = (story: StoryItem) => {
    const updated = [story, ...stories];
    saveStories(updated);
    setActiveStoryIndex(0); // View the newly posted story right away!
  };

  const handleDeleteStory = (storyId: string) => {
    const updated = stories.filter((s) => s.id !== storyId);
    saveStories(updated);
  };

  return (
    <div className="bg-white border border-slate-200/90 rounded-3xl p-4 shadow-2xs">
      <div className="flex items-center space-x-4 sm:space-x-5 overflow-x-auto pb-1 scrollbar-none">
        {/* 1. Add Story / Your Status Button (Instagram/Facebook Style) */}
        <button
          type="button"
          onClick={() => setIsCreatingStory(true)}
          className="flex flex-col items-center space-y-1.5 shrink-0 group focus:outline-none"
          title="Post a story or status update"
        >
          <div className="relative p-0.5 rounded-full transition-transform group-hover:scale-105">
            <div className="relative w-16 h-16 rounded-full overflow-hidden border-2 border-slate-200 bg-slate-100 flex items-center justify-center">
              {currentUser?.avatar ? (
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name || 'You'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-slate-200 text-slate-700 font-bold text-sm">
                  {currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : <Icon name="user" className="w-6 h-6 text-slate-400" />}
                </div>
              )}
            </div>
            {/* Green Plus Pill on Avatar */}
            <div className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-[#008751] border-2 border-white flex items-center justify-center text-white shadow-xs">
              <Icon name="plus" className="w-3 h-3" strokeWidth={3} />
            </div>
          </div>
          <span className="text-xs font-bold text-slate-800 tracking-tight">Add Status</span>
        </button>

        {/* 2. Active Instagram Live Broadcast Circle (if live stream is active) */}
        {liveReports.length > 0 && (
          <button
            type="button"
            onClick={() => onOpenLiveModal(liveReports[0])}
            className="flex flex-col items-center space-y-1.5 shrink-0 group focus:outline-none"
            title="Tap to join live incident room"
          >
            <div className="p-0.5 rounded-full bg-gradient-to-tr from-yellow-400 via-pink-600 to-red-600 ring-2 ring-red-500/40 animate-pulse transition-transform group-hover:scale-105">
              <div className="relative w-16 h-16 rounded-full overflow-hidden border-2 border-white bg-slate-950">
                <img
                  src={liveReports[0].coverImage || '/images/awolowo-crater.jpg'}
                  alt="Live Incident Stream"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-red-900/30 flex items-center justify-center">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping absolute" />
                  <Icon name="radio" className="w-5 h-5 text-white drop-shadow relative" />
                </div>
                <div className="absolute bottom-0 inset-x-0 bg-red-600 text-[8px] font-black text-white text-center py-0.5 tracking-widest uppercase">
                  LIVE
                </div>
              </div>
            </div>
            <span className="text-xs font-bold text-red-600 tracking-tight flex items-center space-x-1">
              <span className="w-1.5 h-1.5 rounded-full bg-red-600 animate-ping" />
              <span>Live Now</span>
            </span>
          </button>
        )}

        {/* 3. Community Stories List (Clickable Gradient Rings) */}
        {stories.map((story, index) => {
          return (
            <button
              key={story.id}
              type="button"
              onClick={() => setActiveStoryIndex(index)}
              className="flex flex-col items-center space-y-1.5 shrink-0 group focus:outline-none"
              title={`View ${story.userName}'s status`}
            >
              <div className="p-0.5 rounded-full bg-gradient-to-tr from-[#008751] via-emerald-500 to-amber-400 ring-2 ring-[#008751]/20 transition-transform group-hover:scale-105">
                <div className="relative w-16 h-16 rounded-full overflow-hidden border-2 border-white bg-slate-900 flex items-center justify-center">
                  {story.mediaUrl ? (
                    <img
                      src={story.mediaUrl}
                      alt={story.userName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div
                      className={`w-full h-full flex items-center justify-center p-1.5 bg-gradient-to-br ${
                        story.bgGradient || 'from-emerald-700 to-slate-900'
                      }`}
                    >
                      <span className="text-[10px] text-white font-extrabold line-clamp-2 text-center leading-tight">
                        {story.text}
                      </span>
                    </div>
                  )}
                </div>
              </div>
              <span className="text-xs font-medium text-slate-700 tracking-tight max-w-[70px] truncate text-center">
                {story.userName.split(' ')[0]}
              </span>
            </button>
          );
        })}

        {/* Divider between stories and category filters */}
        <div className="h-12 w-px bg-slate-200 shrink-0 self-center" />

        {/* 4. Category Feed Filters */}
        {categories.map((cat) => {
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat.id)}
              className="flex flex-col items-center space-y-1.5 shrink-0 group focus:outline-none"
            >
              <div
                className={`p-0.5 rounded-full transition-transform group-hover:scale-105 ${
                  active
                    ? 'bg-gradient-to-tr from-[#008751] via-emerald-500 to-teal-400 ring-2 ring-[#008751]/30'
                    : 'bg-slate-200 group-hover:bg-slate-300'
                }`}
              >
                <div className="relative w-16 h-16 rounded-full overflow-hidden border-2 border-white bg-slate-900">
                  <img
                    src={cat.image}
                    alt={cat.label}
                    className="w-full h-full object-cover opacity-80 group-hover:opacity-95 transition-opacity"
                  />
                  <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                    <Icon name={cat.icon} className="w-5 h-5 text-white drop-shadow" strokeWidth={2} />
                  </div>
                </div>
              </div>
              <span
                className={`text-xs tracking-tight ${
                  active ? 'font-bold text-[#008751]' : 'font-medium text-slate-600'
                }`}
              >
                {cat.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Story Viewer Modal */}
      {activeStoryIndex !== null && (
        <StoryViewerModal
          stories={stories}
          initialIndex={activeStoryIndex}
          currentUser={currentUser}
          onClose={() => setActiveStoryIndex(null)}
          onDeleteStory={handleDeleteStory}
        />
      )}

      {/* Create Story Modal */}
      {isCreatingStory && (
        <CreateStoryModal
          currentUser={currentUser}
          onClose={() => setIsCreatingStory(false)}
          onCreateStory={handleCreateStory}
        />
      )}
    </div>
  );
};
