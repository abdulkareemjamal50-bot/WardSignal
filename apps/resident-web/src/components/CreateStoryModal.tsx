import React, { useState, useEffect } from 'react';
import { Icon } from './Icon';
import { StoryItem } from './StoryViewerModal';

interface CreateStoryModalProps {
  currentUser: any;
  onClose: () => void;
  onCreateStory: (story: StoryItem) => void;
}

const GRADIENT_PRESETS = [
  { id: 'fix9ja', name: 'Fix9ja Green', class: 'from-emerald-600 via-[#008751] to-teal-950' },
  { id: 'sunset', name: 'Sunset Glow', class: 'from-rose-500 via-pink-600 to-amber-500' },
  { id: 'indigo', name: 'Royal Indigo', class: 'from-indigo-600 via-purple-700 to-slate-900' },
  { id: 'cyan', name: 'Ocean Cyan', class: 'from-cyan-600 via-blue-600 to-indigo-900' },
  { id: 'amber', name: 'Warm Amber', class: 'from-amber-500 via-orange-600 to-red-700' },
];

const SAMPLE_CIVIC_PHOTOS = [
  { label: 'Fixed Road', src: '/images/fixed-road.jpg' },
  { label: 'Awolowo Crater', src: '/images/awolowo-crater.jpg' },
  { label: 'Drainage', src: '/images/drainage.jpg' },
  { label: 'Lighting', src: '/images/streetlight.jpg' },
  { label: 'Sanitation', src: '/images/waste-sanitation.jpg' },
];

export const CreateStoryModal: React.FC<CreateStoryModalProps> = ({
  currentUser,
  onClose,
  onCreateStory,
}) => {
  const [tab, setTab] = useState<'text' | 'photo' | 'video'>('text');
  const [textContent, setTextContent] = useState('');
  const [selectedGradient, setSelectedGradient] = useState(GRADIENT_PRESETS[0].class);
  const [photoUrl, setPhotoUrl] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [location, setLocation] = useState(currentUser?.community || 'Nigeria Community');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Lock background scroll when modal opens so users never have to scroll the page
  useEffect(() => {
    const original = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = original;
    };
  }, []);

  // Escape key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        alert('Photo must be smaller than 10MB');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPhotoUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleVideoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 50 * 1024 * 1024) {
        alert('Video must be smaller than 50MB (up to 60 seconds recommended).');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setVideoUrl(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === 'text' && !textContent.trim()) {
      alert('Please enter your status message');
      return;
    }
    if (tab === 'photo' && !photoUrl) {
      alert('Please upload or select a photo');
      return;
    }
    if (tab === 'video' && !videoUrl) {
      alert('Please upload or select a short video clip');
      return;
    }

    setIsSubmitting(true);

    const newStory: StoryItem = {
      id: 'story-' + Date.now(),
      userId: currentUser?.id,
      userName: currentUser?.name || 'Resident',
      userAvatar: currentUser?.avatar,
      mediaUrl: tab === 'text' ? undefined : tab === 'photo' ? photoUrl : videoUrl,
      mediaType: tab === 'video' ? 'video' : tab === 'photo' ? 'image' : 'text',
      text: tab === 'text' ? textContent.trim() : textContent.trim() || undefined,
      bgGradient: tab === 'text' ? selectedGradient : undefined,
      location: location.trim() || undefined,
      createdAt: Date.now(),
    };

    onCreateStory(newStory);
    setIsSubmitting(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 animate-fadeIn"
      onClick={onClose}
    >
      {/* Facebook & Instagram Web-Style Story Creator: 100% on Screen Without Scrolling */}
      <div
        className="w-full max-w-xl bg-white rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl border border-slate-200 flex flex-col max-h-[90vh] h-auto my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Header Bar */}
        <div className="px-4 py-3 sm:px-5 sm:py-3 border-b border-slate-100 flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center space-x-2">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-emerald-50 text-[#008751] flex items-center justify-center">
              <Icon name="sparkle" className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                Create Community Status
              </h3>
              <p className="text-[10px] sm:text-[11px] text-slate-500">
                Disappears automatically after 24 hours
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
            title="Close"
          >
            <Icon name="x" className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher: Text / Photo / Short Video */}
        <div className="px-4 pt-2.5 sm:px-5 shrink-0 bg-slate-50/50">
          <div className="grid grid-cols-3 p-1 bg-slate-100 rounded-xl text-xs font-bold gap-1">
            <button
              type="button"
              onClick={() => setTab('text')}
              className={`py-1.5 rounded-lg transition-all flex items-center justify-center space-x-1 ${
                tab === 'text' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <span>Text Status</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('photo')}
              className={`py-1.5 rounded-lg transition-all flex items-center justify-center space-x-1 ${
                tab === 'photo' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon name="camera" className="w-3.5 h-3.5 text-[#008751]" />
              <span>Photo</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('video')}
              className={`py-1.5 rounded-lg transition-all flex items-center justify-center space-x-1 ${
                tab === 'video' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon name="video" className="w-3.5 h-3.5 text-blue-600" />
              <span>Short Video</span>
            </button>
          </div>
        </div>

        {/* Main Form Wrapping Body + Pinned Footer */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          {/* Scrollable / Flexible middle content */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-start">
              {/* Left Column: Live Story Card Preview */}
              <div className="sm:col-span-5 order-2 sm:order-1">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1 flex items-center space-x-1">
                  <span>Story Preview</span>
                </div>

                {tab === 'text' && (
                  <div
                    className={`w-full h-36 sm:h-44 rounded-2xl p-3 flex flex-col justify-between text-center transition-all bg-gradient-to-br ${selectedGradient} text-white shadow-sm relative overflow-hidden`}
                  >
                    <div className="text-[9px] text-white/70 text-left font-medium">Fix9ja Status</div>
                    <p className="font-extrabold text-xs sm:text-sm drop-shadow my-auto break-words leading-snug">
                      {textContent || 'Type your community status update...'}
                    </p>
                    <div className="text-right">
                      {location && (
                        <span className="text-[8px] font-semibold px-2 py-0.5 rounded-full bg-white/20 backdrop-blur-sm">
                          {location}
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {tab === 'photo' && (
                  <div className="w-full h-36 sm:h-44 rounded-2xl bg-black border border-slate-200 relative overflow-hidden flex items-center justify-center shadow-sm">
                    {photoUrl ? (
                      <>
                        <img src={photoUrl} alt="Preview" className="max-w-full max-h-full object-contain" />
                        {textContent && (
                          <div className="absolute bottom-0 inset-x-0 p-1.5 bg-gradient-to-t from-black/80 to-transparent">
                            <p className="text-[10px] text-white font-medium text-center truncate">{textContent}</p>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="text-center p-2 text-slate-400 space-y-1">
                        <Icon name="camera" className="w-5 h-5 mx-auto text-slate-500" />
                        <div className="text-[11px] font-semibold">No photo selected</div>
                      </div>
                    )}
                  </div>
                )}

                {tab === 'video' && (
                  <div className="w-full h-36 sm:h-44 rounded-2xl bg-black border border-slate-200 relative overflow-hidden flex items-center justify-center shadow-sm">
                    {videoUrl ? (
                      <video
                        src={videoUrl}
                        autoPlay
                        loop
                        muted
                        playsInline
                        className="max-w-full max-h-full object-contain"
                      />
                    ) : (
                      <div className="text-center p-2 text-slate-400 space-y-1">
                        <Icon name="video" className="w-5 h-5 mx-auto text-blue-400" />
                        <div className="text-[11px] font-semibold">No video selected</div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right Column: Inputs, Gradient Colors, Location, and Uploaders */}
              <div className="sm:col-span-7 order-1 sm:order-2 space-y-2.5">
                {tab === 'text' && (
                  <>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Status Message</label>
                      <textarea
                        rows={2}
                        value={textContent}
                        onChange={(e) => setTextContent(e.target.value)}
                        placeholder="e.g. Drainage cleared on our street! Big thanks to the crew..."
                        className="w-full px-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#008751] resize-none"
                        maxLength={140}
                        autoFocus
                      />
                      <div className="text-[9px] text-right text-slate-400">{textContent.length}/140</div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Color Theme</label>
                      <div className="flex items-center space-x-2">
                        {GRADIENT_PRESETS.map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => setSelectedGradient(g.class)}
                            className={`w-6 h-6 rounded-full bg-gradient-to-br ${g.class} transition-transform ${
                              selectedGradient === g.class
                                ? 'ring-2 ring-slate-900 ring-offset-2 scale-110'
                                : 'hover:scale-105 opacity-80'
                            }`}
                            title={g.name}
                          />
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {tab === 'photo' && (
                  <>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Upload Photo</label>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoFileChange}
                        className="w-full text-xs text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[11px] file:font-semibold file:bg-emerald-50 file:text-[#008751] hover:file:bg-emerald-100 cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="text-[10px] font-semibold text-slate-500 mb-1">Or pick a sample photo:</div>
                      <div className="grid grid-cols-5 gap-1">
                        {SAMPLE_CIVIC_PHOTOS.map((p) => (
                          <button
                            key={p.label}
                            type="button"
                            onClick={() => setPhotoUrl(p.src)}
                            className={`relative rounded-lg overflow-hidden aspect-square border transition-transform ${
                              photoUrl === p.src ? 'border-[#008751] ring-2 ring-[#008751]/30 scale-105' : 'border-slate-200'
                            }`}
                          >
                            <img src={p.src} alt={p.label} className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Caption (Optional)</label>
                      <input
                        type="text"
                        value={textContent}
                        onChange={(e) => setTextContent(e.target.value)}
                        placeholder="e.g. Work underway on the road..."
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#008751]"
                      />
                    </div>
                  </>
                )}

                {tab === 'video' && (
                  <>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Upload Short Video</label>
                      <input
                        type="file"
                        accept="video/*,video/mp4,video/quicktime,video/webm"
                        onChange={handleVideoFileChange}
                        className="w-full text-xs text-slate-500 file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[11px] file:font-semibold file:bg-blue-50 file:text-blue-600 hover:file:bg-blue-100 cursor-pointer"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">Caption (Optional)</label>
                      <input
                        type="text"
                        value={textContent}
                        onChange={(e) => setTextContent(e.target.value)}
                        placeholder="e.g. Live video from our community..."
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#008751]"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Area / Landmark</label>
                  <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white focus-within:border-[#008751]">
                    <Icon name="pin" className="w-3.5 h-3.5 text-[#008751] shrink-0" />
                    <input
                      type="text"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g. Wuse 2 Abuja, Ikeja, Port Harcourt, Kano"
                      className="w-full bg-transparent border-0 p-0 text-xs text-slate-800 focus:outline-none focus:ring-0"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Pinned Action Footer: 100% On Screen & Pinned at Bottom, Never Cut Off! */}
          <div className="px-4 py-3 sm:px-5 border-t border-slate-100 bg-slate-50 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/70 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 rounded-xl bg-[#008751] hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-all active:scale-95 flex items-center space-x-1.5 cursor-pointer disabled:opacity-50"
            >
              <Icon name="send" className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Posting...' : 'Share to Stories'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
