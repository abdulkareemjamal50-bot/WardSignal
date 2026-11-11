import React, { useState } from 'react';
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
  const [tab, setTab] = useState<'text' | 'photo'>('text');
  const [textContent, setTextContent] = useState('');
  const [selectedGradient, setSelectedGradient] = useState(GRADIENT_PRESETS[0].class);
  const [photoUrl, setPhotoUrl] = useState('');
  const [location, setLocation] = useState(currentUser?.community || 'Lagos');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setPhotoUrl(reader.result);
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

    setIsSubmitting(true);

    const newStory: StoryItem = {
      id: 'story-' + Date.now(),
      userId: currentUser?.id,
      userName: currentUser?.name || 'Resident',
      userAvatar: currentUser?.avatar,
      mediaUrl: tab === 'photo' ? photoUrl : undefined,
      text: tab === 'text' ? textContent.trim() : textContent.trim() || undefined,
      bgGradient: tab === 'text' ? selectedGradient : undefined,
      location: location.trim() || undefined,
      createdAt: 'Just now',
    };

    onCreateStory(newStory);
    setIsSubmitting(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-3xl overflow-hidden shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-full bg-emerald-50 text-[#008751] flex items-center justify-center">
              <Icon name="sparkle" className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Post Community Story / Status</h3>
              <p className="text-xs text-slate-500">Visible for 24 hours to neighbors and field staff</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors"
          >
            <Icon name="x" className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selection */}
        <div className="grid grid-cols-2 p-1.5 bg-slate-100 mx-5 mt-4 rounded-xl text-xs font-bold">
          <button
            type="button"
            onClick={() => setTab('text')}
            className={`py-2 rounded-lg transition-all flex items-center justify-center space-x-1.5 ${
              tab === 'text'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <span>Gradient Text Status</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('photo')}
            className={`py-2 rounded-lg transition-all flex items-center justify-center space-x-1.5 ${
              tab === 'photo'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Icon name="camera" className="w-3.5 h-3.5 text-[#008751]" />
            <span>Photo Status</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {tab === 'text' ? (
            <div className="space-y-3">
              {/* Live Preview Card */}
              <div
                className={`w-full h-44 rounded-2xl p-5 flex items-center justify-center text-center transition-all bg-gradient-to-br ${selectedGradient} text-white shadow-inner relative`}
              >
                <p className="font-bold text-base sm:text-lg drop-shadow max-w-xs break-words">
                  {textContent || 'Type your community status update here...'}
                </p>
                {location && (
                  <span className="absolute bottom-3 right-3 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/20 backdrop-blur-sm">
                    {location}
                  </span>
                )}
              </div>

              {/* Status Text Area */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Status Message</label>
                <textarea
                  rows={2}
                  value={textContent}
                  onChange={(e) => setTextContent(e.target.value)}
                  placeholder="e.g. Drainage cleared on our street! Big thanks to the community maintenance crew..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#008751]"
                  maxLength={160}
                />
                <div className="text-[10px] text-right text-slate-400 mt-0.5">{textContent.length}/160</div>
              </div>

              {/* Gradient Color Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Choose Gradient Theme</label>
                <div className="flex items-center space-x-2">
                  {GRADIENT_PRESETS.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSelectedGradient(g.class)}
                      className={`w-8 h-8 rounded-full bg-gradient-to-br ${g.class} transition-transform ${
                        selectedGradient === g.class
                          ? 'ring-2 ring-slate-900 ring-offset-2 scale-110'
                          : 'hover:scale-105 opacity-80 hover:opacity-100'
                      }`}
                      title={g.name}
                    />
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Photo Upload / Selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Upload Photo from Phone/Computer</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-emerald-50 file:text-[#008751] hover:file:bg-emerald-100 cursor-pointer"
                />
              </div>

              {/* Quick Preset Photos */}
              <div>
                <div className="text-[11px] font-semibold text-slate-500 mb-1.5">Or pick a sample civic photo:</div>
                <div className="grid grid-cols-5 gap-1.5">
                  {SAMPLE_CIVIC_PHOTOS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => setPhotoUrl(p.src)}
                      className={`relative rounded-xl overflow-hidden aspect-square border-2 transition-transform ${
                        photoUrl === p.src
                          ? 'border-[#008751] ring-2 ring-[#008751]/30 scale-105'
                          : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img src={p.src} alt={p.label} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>

              {/* Photo Preview */}
              {photoUrl && (
                <div className="relative rounded-2xl overflow-hidden h-36 bg-slate-900 border border-slate-200">
                  <img src={photoUrl} alt="Preview" className="w-full h-full object-cover" />
                  <div className="absolute top-2 right-2">
                    <button
                      type="button"
                      onClick={() => setPhotoUrl('')}
                      className="p-1 rounded-full bg-black/60 text-white hover:bg-black"
                    >
                      <Icon name="x" className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* Photo Caption */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Caption (Optional)</label>
                <input
                  type="text"
                  value={textContent}
                  onChange={(e) => setTextContent(e.target.value)}
                  placeholder="e.g. Work underway along the main expressway..."
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#008751]"
                />
              </div>
            </div>
          )}

          {/* Location Field */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Area / Landmark</label>
            <div className="relative flex items-center">
              <Icon name="pin" className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Admiralty Way, Lekki or Surulere"
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#008751]"
              />
            </div>
          </div>

          {/* Buttons */}
          <div className="pt-2 flex items-center justify-end space-x-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2.5 rounded-xl bg-[#008751] hover:bg-emerald-700 text-white text-xs font-bold shadow-md transition-colors flex items-center space-x-1.5"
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
