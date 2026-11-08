import React, { useState } from 'react';
import { AgencyLayout } from '../components/AgencyLayout';
import { Card, Button, Input } from '@design-system/react';

export default function AgencySettingsPage() {
  const [lgaName, setLgaName] = useState('Lagos Island / Eti-Osa Metropolitan');
  const [activeWard, setActiveWard] = useState('Ward 04 Central & Marina');
  const [triageSlaHours, setTriageSlaHours] = useState('24');
  const [resolutionSlaDays, setResolutionSlaDays] = useState('7');
  const [emergencyPhone, setEmergencyPhone] = useState('+234 1 800 9273');
  const [smsAlertsEnabled, setSmsAlertsEnabled] = useState(true);
  const [autoRouteEnabled, setAutoRouteEnabled] = useState(true);
  const [saveSuccess, setSaveSuccess] = useState('');

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaveSuccess('Agency operational parameters saved successfully.');
    setTimeout(() => setSaveSuccess(''), 4000);
  };

  return (
    <AgencyLayout title="Agency Settings & Governance — WardSignal">
      <div className="space-y-6 max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
          <div>
            <div className="flex items-center space-x-2">
              <span className="p-1.5 rounded-lg bg-emerald-50 text-[#008751] font-bold text-sm">⚙️</span>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                Agency & Municipal Settings
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Configure jurisdiction boundaries, SLA response thresholds, automated routing, and citizen notifications.
            </p>
          </div>

          {saveSuccess && (
            <div className="text-xs bg-emerald-50 text-[#008751] border border-emerald-200 px-3.5 py-1.5 rounded-xl font-bold flex items-center space-x-1.5 shadow-sm">
              <span>✓</span>
              <span>{saveSuccess}</span>
            </div>
          )}
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          {/* Section 1: Jurisdiction & Identity */}
          <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl space-y-4">
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider pb-2 border-b border-slate-100 flex items-center space-x-2">
              <span>🏛️</span>
              <span>LGA & Ward Jurisdiction Parameters</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <Input
                label="Local Government Area (LGA)"
                value={lgaName}
                onChange={(e) => setLgaName(e.target.value)}
                required
              />

              <Input
                label="Primary Designated Ward"
                value={activeWard}
                onChange={(e) => setActiveWard(e.target.value)}
                required
              />
            </div>
          </Card>

          {/* Section 2: SLA Response Targets */}
          <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl space-y-4">
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider pb-2 border-b border-slate-100 flex items-center space-x-2">
              <span>⏱️</span>
              <span>Service Level Agreement (SLA) Targets</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Initial Triage SLA (Hours)
                </label>
                <input
                  type="number"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#008751] font-mono font-bold"
                  value={triageSlaHours}
                  onChange={(e) => setTriageSlaHours(e.target.value)}
                  min="1"
                  max="72"
                  required
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Time allowed before ticket is flagged as Overdue for review.
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Target Resolution Time (Days)
                </label>
                <input
                  type="number"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#008751] font-mono font-bold"
                  value={resolutionSlaDays}
                  onChange={(e) => setResolutionSlaDays(e.target.value)}
                  min="1"
                  max="30"
                  required
                />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Standard contractor SLA for physical field completion.
                </span>
              </div>
            </div>
          </Card>

          {/* Section 3: Automated Routing & Notifications */}
          <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl space-y-4">
            <h2 className="text-xs font-bold text-slate-900 uppercase tracking-wider pb-2 border-b border-slate-100 flex items-center space-x-2">
              <span>🔔</span>
              <span>Automated Routing & Citizen SMS Gateway</span>
            </h2>

            <div className="space-y-3 text-xs">
              <label className="flex items-center space-x-3 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer hover:bg-slate-100/70 transition-colors">
                <input
                  type="checkbox"
                  checked={autoRouteEnabled}
                  onChange={(e) => setAutoRouteEnabled(e.target.checked)}
                  className="w-4 h-4 text-[#008751] rounded focus:ring-[#008751]"
                />
                <div>
                  <span className="font-bold text-slate-800 block">
                    Automatic Department Dispatch by Defect Category
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Immediately routes Pothole reports to Public Works and Drainage reports to Sanitation.
                  </span>
                </div>
              </label>

              <label className="flex items-center space-x-3 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer hover:bg-slate-100/70 transition-colors">
                <input
                  type="checkbox"
                  checked={smsAlertsEnabled}
                  onChange={(e) => setSmsAlertsEnabled(e.target.checked)}
                  className="w-4 h-4 text-[#008751] rounded focus:ring-[#008751]"
                />
                <div>
                  <span className="font-bold text-slate-800 block">
                    Citizen SMS & In-App Status Updates
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Send automated notification alerts to reporting citizens whenever ticket state changes.
                  </span>
                </div>
              </label>
            </div>

            <div className="pt-2 text-xs">
              <Input
                label="Municipal Works Emergency Hotline"
                value={emergencyPhone}
                onChange={(e) => setEmergencyPhone(e.target.value)}
                placeholder="+234..."
              />
            </div>
          </Card>

          <div className="flex justify-end space-x-3 pt-2">
            <Button
              type="submit"
              size="md"
              className="bg-[#008751] hover:bg-[#00663C] text-white font-bold shadow-md px-6"
            >
              Save Configuration Settings →
            </Button>
          </div>
        </form>
      </div>
    </AgencyLayout>
  );
}
