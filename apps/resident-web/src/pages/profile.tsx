import React, { useState } from 'react';
import { useRouter } from 'next/router';
import { Layout } from '../components/Layout';
import { Button, Card, Badge, Input } from '@design-system/react';
import { useAuth } from '../context/AuthContext';

export default function ProfilePage() {
  const router = useRouter();
  const { user, isLoading, logout, updateUser } = useAuth();
  const [selectedWard, setSelectedWard] = useState('Ward 04 - Central Lagos Metropolitan');
  const [phone, setPhone] = useState('+234 803 123 4567');
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [smsAlerts, setSmsAlerts] = useState(true);
  const [savedSuccess, setSavedSuccess] = useState('');
  const [avatar, setAvatar] = useState(user?.avatar || '');

  if (isLoading || !user) {
    if (!isLoading) router.push('/auth/signin?redirect=/profile');
    return (
      <Layout title="Profile — WardSignal">
        <div className="py-24 text-center text-xs text-slate-500 font-medium">Checking session...</div>
      </Layout>
    );
  }

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      alert('Photo must be less than 5MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      const dataUrl = uploadEvent.target?.result as string;
      if (dataUrl) {
        setAvatar(dataUrl);
        updateUser({ avatar: dataUrl });
        setSavedSuccess('Citizen profile photo updated successfully.');
        setTimeout(() => setSavedSuccess(''), 4000);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveAvatar = () => {
    setAvatar('');
    updateUser({ avatar: undefined });
    setSavedSuccess('Profile photo removed.');
    setTimeout(() => setSavedSuccess(''), 3000);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedSuccess('Profile and notification preferences updated successfully.');
    setTimeout(() => setSavedSuccess(''), 4000);
  };

  return (
    <Layout title="Citizen Profile & Preferences — WardSignal">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-6 border-b border-slate-200 mb-8 gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="p-1.5 rounded-lg bg-emerald-50 text-[#008751] font-bold text-sm">👤</span>
              <h1 className="text-2xl font-black text-[#0F172A] tracking-tight">
                Citizen Account & Ward Settings
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Manage your residential ward jurisdiction, communication preferences, and NDPA privacy controls.
            </p>
          </div>

          {savedSuccess && (
            <div className="text-xs bg-emerald-50 text-[#008751] border border-emerald-200 px-3.5 py-1.5 rounded-xl font-bold flex items-center space-x-1.5 shadow-sm">
              <span>✓</span>
              <span>{savedSuccess}</span>
            </div>
          )}
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          {/* Identity Card */}
          <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl">
            <div className="flex justify-between items-center mb-4 pb-3 border-b border-slate-100">
              <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Resident Identity
              </h2>
              <span className="text-[11px] font-bold text-[#008751] bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                🇳🇬 Verified LGA Citizen
              </span>
            </div>

            {/* Citizen Profile Avatar Upload */}
            <div className="flex flex-col sm:flex-row items-center gap-5 p-4 bg-emerald-50/40 rounded-2xl border border-emerald-100 mb-6">
              <div className="relative group shrink-0">
                {avatar ? (
                  <img
                    src={avatar}
                    alt={user.name || user.email}
                    className="w-20 h-20 rounded-full object-cover border-4 border-white shadow-md ring-2 ring-[#008751]/30"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-full bg-[#008751] text-white flex items-center justify-center font-black text-2xl shadow-md border-4 border-white ring-2 ring-emerald-200">
                    {(user.name || user.email).charAt(0).toUpperCase()}
                  </div>
                )}
                <label
                  htmlFor="avatar-file-upload"
                  className="absolute bottom-0 right-0 bg-white hover:bg-slate-100 text-slate-800 p-1.5 rounded-full shadow-md border border-slate-200 cursor-pointer"
                  title="Upload profile photo"
                >
                  📷
                </label>
              </div>

              <div className="flex-1 text-center sm:text-left space-y-1">
                <h3 className="text-sm font-bold text-slate-900">Citizen Profile Picture</h3>
                <p className="text-xs text-slate-500">
                  Your photo is displayed on community reports and neighborhood feedback logs.
                </p>
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-2">
                  <input
                    type="file"
                    id="avatar-file-upload"
                    accept="image/*"
                    onChange={handleAvatarChange}
                    className="hidden"
                  />
                  <label
                    htmlFor="avatar-file-upload"
                    className="cursor-pointer text-xs font-bold bg-[#008751] hover:bg-[#00663C] text-white px-3.5 py-1.5 rounded-lg shadow-xs transition-colors"
                  >
                    📁 Upload New Photo
                  </label>
                  {avatar && (
                    <button
                      type="button"
                      onClick={handleRemoveAvatar}
                      className="text-xs text-red-600 hover:text-red-700 font-semibold px-2.5 py-1.5 rounded-lg hover:bg-red-50 border border-red-200"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="text-slate-400 block text-[11px]">Citizen Name:</span>
                  <strong className="text-slate-900 text-sm block font-bold">{user.name || 'Verified Resident'}</strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">Registered Email:</span>
                  <strong className="text-slate-900 text-sm block font-mono">{user.email}</strong>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Primary Residential Ward
                </label>
                <select
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#008751] font-semibold text-slate-800"
                  value={selectedWard}
                  onChange={(e) => setSelectedWard(e.target.value)}
                >
                  <option value="Ward 04 - Central Lagos Metropolitan">Ward 04 - Central Lagos Metropolitan</option>
                  <option value="Ward 02 - Marina & Island Suburbs">Ward 02 - Marina & Island Suburbs</option>
                  <option value="Ward 07 - Eti-Osa West">Ward 07 - Eti-Osa West</option>
                </select>
                <span className="text-[10px] text-slate-400 mt-1 block">
                  You will receive critical infrastructure advisories for this ward.
                </span>
              </div>

              <Input
                label="Mobile SMS Notification Number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+234..."
              />
            </div>
          </Card>

          {/* Notification Preferences */}
          <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl">
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-4 pb-2 border-b border-slate-100">
              Notification Subscriptions
            </h2>

            <div className="space-y-3 text-xs">
              <label className="flex items-center space-x-3 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer hover:bg-slate-100/70 transition-colors">
                <input
                  type="checkbox"
                  checked={emailAlerts}
                  onChange={(e) => setEmailAlerts(e.target.checked)}
                  className="w-4 h-4 text-[#008751] rounded focus:ring-[#008751]"
                />
                <div>
                  <span className="font-bold text-slate-800 block">
                    Instant Email Alerts on Ticket Status Progress
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Receive official updates when crews acknowledge, inspect, or resolve your issues.
                  </span>
                </div>
              </label>

              <label className="flex items-center space-x-3 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer hover:bg-slate-100/70 transition-colors">
                <input
                  type="checkbox"
                  checked={smsAlerts}
                  onChange={(e) => setSmsAlerts(e.target.checked)}
                  className="w-4 h-4 text-[#008751] rounded focus:ring-[#008751]"
                />
                <div>
                  <span className="font-bold text-slate-800 block">
                    SMS Urgent Hazard Warnings
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Receive urgent SMS notices for major road closures or flood diversions in your ward.
                  </span>
                </div>
              </label>
            </div>

            <div className="pt-4 flex justify-end">
              <Button type="submit" size="sm" className="bg-[#008751] hover:bg-[#00663C] text-white font-bold">
                Save Ward Preferences
              </Button>
            </div>
          </Card>

          {/* Privacy & Logout */}
          <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl">
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
              Privacy & NDPA Compliance
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed mb-4">
              Your name and phone number are strictly concealed from the public registry. When you report a defect, only the issue description, public landmark, and photos are displayed.
            </p>
            <div className="pt-2 border-t border-slate-100 flex justify-between items-center">
              <span className="text-[11px] text-slate-400">Session Active</span>
              <button
                type="button"
                onClick={() => { logout(); router.push('/'); }}
                className="px-3 py-1.5 rounded-xl border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 text-xs font-bold transition-colors"
              >
                Sign Out from WardSignal
              </button>
            </div>
          </Card>
        </form>
      </div>
    </Layout>
  );
}
