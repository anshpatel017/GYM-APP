import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Dumbbell,
  Edit3,
  Loader2,
  LogOut,
  Plus,
  Power,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import { checkInMember, fetchMembers, updateMember } from '../lib/api';
import { formatExpiryDate, getExpiryState } from '../lib/dates';
import type { Member, StatusFilter } from '../types';
import { AddMemberModal } from './AddMemberModal';
import { EditMemberModal } from './EditMemberModal';

interface MembersDashboardProps {
  admin: Member;
  onLogout: () => void;
}

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error';
}

export function MembersDashboard({ admin, onLogout }: MembersDashboardProps) {
  const [members, setMembers] = useState<Member[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, message, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3500);
  }, []);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchMembers({ search, status: statusFilter });
      setMembers(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load members');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadMembers();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadMembers]);

  const stats = useMemo(() => {
    const total = members.length;
    let active = 0;
    let inactiveOrExpired = 0;

    for (const m of members) {
      const expired = getExpiryState(m.membership_expires_at) === 'expired';
      if (m.is_active === 1 && !expired) {
        active += 1;
      } else {
        inactiveOrExpired += 1;
      }
    }

    return { total, active, inactiveOrExpired };
  }, [members]);

  async function handleCheckIn(member: Member) {
    setBusyId(member.id);
    try {
      await checkInMember(member.id);
      showToast(`Checked in ${member.name}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Check-in failed', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleActive(member: Member) {
    setBusyId(member.id);
    const nextActive: 0 | 1 = member.is_active === 1 ? 0 : 1;
    try {
      await updateMember(member.id, { is_active: nextActive });
      showToast(
        `${member.name} ${nextActive === 1 ? 'activated' : 'deactivated'}`,
        'success'
      );
      await loadMembers();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed', 'error');
    } finally {
      setBusyId(null);
    }
  }

  function renderExpiry(expiresAt: string | null) {
    const state = getExpiryState(expiresAt);
    const label = formatExpiryDate(expiresAt);

    if (state === 'expired') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-400">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          {label} (Expired)
        </span>
      );
    }

    if (state === 'expiring_soon') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400">
          <CalendarClock className="h-3.5 w-3.5 shrink-0" />
          {label} (Soon)
        </span>
      );
    }

    return <span className="text-sm text-slate-300">{label}</span>;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-900/85 backdrop-blur-md">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
              <Dumbbell className="h-5 w-5 text-emerald-400" />
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-100">
              GymMane Admin
            </span>
          </div>

          <div className="flex items-center gap-4">
            <span className="hidden sm:inline text-sm text-slate-400">
              Signed in as <span className="font-medium text-slate-200">{admin.name}</span>
            </span>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 hover:bg-slate-800 px-3 py-1.5 text-sm font-medium text-slate-200 transition-colors cursor-pointer"
            >
              <LogOut className="h-4 w-4 text-slate-400" />
              Logout
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Stats Row */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Total Members
              </p>
              <p className="mt-1.5 text-3xl font-bold text-slate-100">{stats.total}</p>
            </div>
            <div className="h-11 w-11 rounded-lg bg-slate-800 flex items-center justify-center">
              <Users className="h-5 w-5 text-slate-300" />
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Active Members
              </p>
              <p className="mt-1.5 text-3xl font-bold text-emerald-400">{stats.active}</p>
            </div>
            <div className="h-11 w-11 rounded-lg bg-emerald-500/15 flex items-center justify-center">
              <UserCheck className="h-5 w-5 text-emerald-400" />
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Inactive / Expired
              </p>
              <p className="mt-1.5 text-3xl font-bold text-amber-400">
                {stats.inactiveOrExpired}
              </p>
            </div>
            <div className="h-11 w-11 rounded-lg bg-amber-500/15 flex items-center justify-center">
              <AlertTriangle className="h-5 w-5 text-amber-400" />
            </div>
          </div>
        </section>

        {/* Toolbar */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
            <div className="relative flex-1 max-w-md">
              <Search className="h-4 w-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name or phone..."
                className="w-full rounded-lg border border-slate-800 bg-slate-900 pl-10 pr-4 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            <div className="inline-flex rounded-lg border border-slate-800 bg-slate-900 p-1 self-start">
              {(['all', 'active', 'inactive'] as StatusFilter[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                    statusFilter === tab
                      ? 'bg-slate-800 text-slate-100 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Add Member
          </button>
        </section>

        {/* Error Banner */}
        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {/* Members List */}
        <section className="rounded-xl border border-slate-800 bg-slate-900/70 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-slate-400 gap-2">
              <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
              <span className="text-sm">Loading members...</span>
            </div>
          ) : members.length === 0 ? (
            <div className="py-16 text-center px-4">
              <p className="text-sm text-slate-400">No members match your current filter.</p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      <th className="px-5 py-3.5">Name</th>
                      <th className="px-5 py-3.5">Phone</th>
                      <th className="px-5 py-3.5">Plan</th>
                      <th className="px-5 py-3.5">Expiry Date</th>
                      <th className="px-5 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 text-sm">
                    {members.map((member) => {
                      const isBusy = busyId === member.id;
                      const isActive = member.is_active === 1;
                      return (
                        <tr key={member.id} className="hover:bg-slate-800/40 transition-colors">
                          <td className="px-5 py-4 font-medium text-slate-100">{member.name}</td>
                          <td className="px-5 py-4 text-slate-300 font-mono text-xs">
                            {member.phone}
                          </td>
                          <td className="px-5 py-4 text-slate-300">
                            {member.membership_plan || (
                              <span className="text-slate-500">—</span>
                            )}
                          </td>
                          <td className="px-5 py-4">{renderExpiry(member.membership_expires_at)}</td>
                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                                isActive
                                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                  : 'bg-slate-800 text-slate-400 border border-slate-700'
                              }`}
                            >
                              {isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleCheckIn(member)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-1.5 text-xs font-medium text-emerald-300 disabled:opacity-50 cursor-pointer"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Check-In
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => void handleToggleActive(member)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 disabled:opacity-50 cursor-pointer"
                              >
                                <Power className="h-3.5 w-3.5" />
                                {isActive ? 'Deactivate' : 'Activate'}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setEditingMember(member)}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-200 disabled:opacity-50 cursor-pointer"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="md:hidden divide-y divide-slate-800">
                {members.map((member) => {
                  const isBusy = busyId === member.id;
                  const isActive = member.is_active === 1;
                  return (
                    <div key={member.id} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-slate-100">{member.name}</p>
                          <p className="text-xs font-mono text-slate-400 mt-0.5">{member.phone}</p>
                        </div>
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            isActive
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                              : 'bg-slate-800 text-slate-400 border border-slate-700'
                          }`}
                        >
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                        <span>Plan: {member.membership_plan || '—'}</span>
                        <span>{renderExpiry(member.membership_expires_at)}</span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleCheckIn(member)}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1.5 text-xs font-medium text-emerald-300"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Check-In
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleActive(member)}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs font-medium text-slate-200"
                        >
                          <Power className="h-3.5 w-3.5" />
                          {isActive ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setEditingMember(member)}
                          className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1.5 text-xs font-medium text-slate-200"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </main>

      {/* Modals */}
      {showAddModal && (
        <AddMemberModal
          onClose={() => setShowAddModal(false)}
          onSuccess={() => {
            setShowAddModal(false);
            showToast('Member created successfully', 'success');
            void loadMembers();
          }}
        />
      )}

      {editingMember && (
        <EditMemberModal
          member={editingMember}
          onClose={() => setEditingMember(null)}
          onSuccess={() => {
            setEditingMember(null);
            showToast('Member updated successfully', 'success');
            void loadMembers();
          }}
        />
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-xl ${
            toast.tone === 'success'
              ? 'border-emerald-500/30 bg-slate-900 text-emerald-300'
              : 'border-red-500/30 bg-slate-900 text-red-300'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
