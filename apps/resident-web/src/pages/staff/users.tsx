import React, { useState, useEffect } from 'react';
import { AgencyLayout } from '../../components/AgencyLayout';
import { Card, Button, Input, Badge } from '@design-system/react';
import { api } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { Icon } from '../../components/Icon';

export default function StaffUsersPage() {
  const { user } = useAuth();
  const [members, setMembers] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitePassword, setInvitePassword] = useState('Welcome2026!');
  const [inviteRole, setInviteRole] = useState('STAFF');
  const [inviteDeptId, setInviteDeptId] = useState('');
  const [invitePosition, setInvitePosition] = useState('Field Officer');
  const [inviteLoading, setInviteLoading] = useState(false);
  const [inviteSuccess, setInviteSuccess] = useState('');
  const [inviteError, setInviteError] = useState('');

  const loadTeamData = async () => {
    try {
      setLoading(true);
      const [staffData, deptData] = await Promise.all([
        api.users.listStaff().catch(() => ({ staff: [] })),
        api.meta.getDepartments().catch(() => ({ departments: [] }))
      ]);

      setMembers(staffData.staff || []);
      setDepartments(deptData.departments || []);
      if (deptData.departments && deptData.departments.length > 0) {
        setInviteDeptId(deptData.departments[0].id);
      }
    } catch (err) {
      console.error('Failed to load team data', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTeamData();
  }, []);

  const handleCommissionOfficer = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteError('');
    if (!inviteName || !inviteEmail || !invitePassword) {
      setInviteError('All required fields must be filled');
      return;
    }

    setInviteLoading(true);
    try {
      await api.users.createStaff({
        email: inviteEmail.trim(),
        password: invitePassword,
        name: inviteName.trim(),
        role: inviteRole,
        departmentId: inviteDeptId || undefined,
        position: invitePosition.trim() || undefined
      });

      setInviteSuccess(`Officer credentials commissioned for ${inviteEmail}`);
      setShowInviteModal(false);
      setInviteName('');
      setInviteEmail('');
      setInvitePassword('Welcome2026!');
      await loadTeamData();
      setTimeout(() => setInviteSuccess(''), 5000);
    } catch (err: any) {
      setInviteError(err.response?.data?.error || err.message || 'Failed to commission officer');
    } finally {
      setInviteLoading(false);
    }
  };

  const isAdmin = user ? ['ADMIN', 'SUPERADMIN'].includes(user.role) : false;

  return (
    <AgencyLayout title="Staff Directory & Access Governance — Fix9ja Admin" adminOnly={true}>
      <div className="space-y-6 max-w-6xl mx-auto p-4 sm:p-6 lg:p-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm">
          <div>
            <div className="flex items-center space-x-2">
              <span className="p-2 rounded-xl bg-emerald-50 text-[#008751]"><Icon name="users" className="w-4 h-4" /></span>
              <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                Agency Team &amp; Access Governance
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Fix9ja local staff, field inspectors, and supervisors managing community reports.
            </p>
          </div>

          {isAdmin ? (
            <Button
              size="md"
              className="bg-[#008751] hover:bg-[#00663C] text-white font-bold shadow-md"
              onClick={() => {
                setInviteError('');
                setShowInviteModal(true);
              }}
            >
              + Commission New Officer (Admin Only)
            </Button>
          ) : (
            <div className="text-xs text-amber-800 bg-amber-50 px-3.5 py-2 rounded-xl border border-amber-200 font-bold flex items-center space-x-2">
              <Icon name="lock" className="w-3.5 h-3.5 shrink-0" />
              <span>Anti-Fraud Policy: Staff cannot create or remove Staff/User accounts (Admin Only)</span>
            </div>
          )}
        </div>

        {inviteSuccess && (
          <div className="text-xs bg-emerald-50 text-[#008751] border border-emerald-200 px-4 py-2.5 rounded-xl font-bold flex items-center space-x-2 shadow-sm">
            <Icon name="checkCircle" className="w-4 h-4 shrink-0" />
            <span>{inviteSuccess}</span>
          </div>
        )}

        {/* Modal for adding officer (Restricted to Administrator) */}
        {showInviteModal && isAdmin && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
            <Card className="w-full max-w-md p-6 bg-white border border-slate-200 shadow-2xl rounded-2xl space-y-4">
              <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                <div className="flex items-center space-x-2">
                  <span className="w-2 h-2 rounded-full bg-[#008751]" />
                  <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                    Add Local Staff Member
                  </h2>
                </div>
                <button
                  onClick={() => setShowInviteModal(false)}
                  className="text-slate-400 hover:text-slate-600 text-sm font-bold"
                >
                  <Icon name="x" className="w-4 h-4" />
                </button>
              </div>

              {inviteError && (
                <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-700 rounded-xl font-medium flex items-center space-x-2">
                  <Icon name="alert" className="w-4 h-4 shrink-0" />
                  <span>{inviteError}</span>
                </div>
              )}

              <form onSubmit={handleCommissionOfficer} className="space-y-4 text-xs">
                <Input
                  label="Officer Full Name"
                  placeholder="e.g. Engr. Adeola Balogun"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  required
                />

                <Input
                  label="Official Government Email"
                  type="email"
                  placeholder="adeola.balogun@fix9ja.gov.ng"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  required
                />

                <Input
                  label="Initial Password"
                  type="password"
                  placeholder="At least 6 characters"
                  value={invitePassword}
                  onChange={(e) => setInvitePassword(e.target.value)}
                  required
                />

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Department Assignment
                  </label>
                  <select
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#008751] font-semibold"
                    value={inviteDeptId}
                    onChange={(e) => setInviteDeptId(e.target.value)}
                  >
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>

                <Input
                  label="Position / Designation"
                  placeholder="e.g. Senior Drainage Inspector"
                  value={invitePosition}
                  onChange={(e) => setInvitePosition(e.target.value)}
                />

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    Account Role
                  </label>
                  <select
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#008751] font-semibold"
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                  >
                    <option value="STAFF">Field Staff / Inspector (Review, Notes, Status update)</option>
                    <option value="SUPERVISOR">Agency Supervisor (Department Lead, Reassignment)</option>
                    <option value="MODERATOR">Content Moderator (Duplicate Consolidation &amp; Spam Filter)</option>
                    <option value="ADMIN">Admin (Full Access &amp; Settings)</option>
                  </select>
                </div>

                <div className="pt-2 flex justify-end space-x-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowInviteModal(false)}
                    disabled={inviteLoading}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    size="sm"
                    className="bg-[#008751] hover:bg-[#00663C] text-white font-bold"
                    loading={inviteLoading}
                  >
                    Commission Officer Credentials →
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}

        {/* Team Members Table */}
        <Card className="overflow-hidden bg-white border border-slate-200 shadow-sm rounded-2xl">
          <div className="overflow-x-auto">
            {loading ? (
              <div className="py-20 text-center text-xs text-slate-400">Loading local staff list...</div>
            ) : members.length === 0 ? (
              <div className="py-20 text-center text-xs text-slate-400">No officers found.</div>
            ) : (
              <table className="min-w-full divide-y divide-slate-100 text-left text-xs">
                <thead className="bg-slate-50/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-6 py-4">Officer Identity</th>
                    <th className="px-6 py-4">Department</th>
                    <th className="px-6 py-4">Designation</th>
                    <th className="px-6 py-4">Role</th>
                    <th className="px-6 py-4">Commissioned</th>
                    <th className="px-6 py-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {members.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center space-x-3">
                          <div className="w-9 h-9 rounded-full bg-[#008751]/10 text-[#008751] font-bold text-xs flex items-center justify-center border border-[#008751]/20">
                            {(m.name || m.email).charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-slate-900 text-xs">{m.name || 'Staff Officer'}</div>
                            <div className="text-[10px] text-slate-400 font-mono">{m.email}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-700 font-medium">
                        {m.departmentName || 'General Operations'}
                      </td>
                      <td className="px-6 py-4 text-slate-500">
                        {m.position || 'Field Inspector'}
                      </td>
                      <td className="px-6 py-4">
                        <Badge status={m.role} />
                      </td>
                      <td className="px-6 py-4 text-slate-400 font-mono text-[11px]">
                        {new Date(m.createdAt).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-[#008751] border border-emerald-200">
                          ● ACTIVE
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Card>

        {/* Role Matrix Explanation */}
        <Card className="p-6 bg-white border border-slate-200 shadow-sm rounded-2xl">
          <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">
            Civic Role Permissions Matrix
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs text-slate-600">
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
              <strong className="text-slate-900 block font-bold mb-1">FIELD STAFF</strong>
              Conduct on-site inspections, log photo evidence, append confidential internal crew notes, and transition ticket status up to &ldquo;IN_PROGRESS&rdquo;.
            </div>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
              <strong className="text-slate-900 block font-bold mb-1">MODERATOR</strong>
              Identify and consolidate duplicate citizen submissions, filter spam or invalid reports, and manage public remarks.
            </div>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
              <strong className="text-slate-900 block font-bold mb-1">SUPERVISOR</strong>
              Authorize contractor work orders, re-route incidents across departments, publish public broadcast statements, and certify &ldquo;RESOLVED&rdquo;.
            </div>
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
              <strong className="text-slate-900 block font-bold mb-1">ADMINISTRATOR</strong>
              Commission new staff credentials, manage SLA targets, oversee LGA boundary configurations, and export full immutable audit trails.
            </div>
          </div>
        </Card>
      </div>
    </AgencyLayout>
  );
}
