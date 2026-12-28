import { useState, type FormEvent } from 'react';
import { Loader2, X } from 'lucide-react';
import { updateMember } from '../lib/api';
import { addMonthsToDateInput, dateInputToIso, toDateInputValue } from '../lib/dates';
import type { Member, UpdateMemberPayload } from '../types';

interface EditMemberModalProps {
  member: Member;
  onClose: () => void;
  onSuccess: () => void;
}

const PLAN_PRESETS = ['Monthly', 'Quarterly', 'Yearly', 'Custom'] as const;

export function EditMemberModal({ member, onClose, onSuccess }: EditMemberModalProps) {
  const initialPlan = member.membership_plan || '';
  const isPreset = (['Monthly', 'Quarterly', 'Yearly'] as string[]).includes(initialPlan);

  const [name, setName] = useState(member.name);
  const [planPreset, setPlanPreset] = useState<string>(
    initialPlan ? (isPreset ? initialPlan : 'Custom') : 'Monthly'
  );
  const [customPlan, setCustomPlan] = useState(isPreset ? '' : initialPlan);
  const [expiryDate, setExpiryDate] = useState(() =>
    toDateInputValue(member.membership_expires_at)
  );
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Name cannot be empty.');
      return;
    }

    if (newPassword && newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }

    const resolvedPlan =
      planPreset === 'Custom' ? customPlan.trim() || null : planPreset;

    const payload: UpdateMemberPayload = {
      name: trimmedName,
      membership_plan: resolvedPlan,
      membership_expires_at: dateInputToIso(expiryDate),
    };

    if (newPassword) {
      payload.password = newPassword;
    }

    setLoading(true);
    try {
      await updateMember(member.id, payload);
      onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update member');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-100">Edit / Extend Member</h2>
            <p className="text-xs text-slate-400 mt-0.5">{member.phone}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-200 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-sm text-red-300">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={loading}
              className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">
              Membership Plan
            </label>
            <div className="grid grid-cols-4 gap-2">
              {PLAN_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setPlanPreset(preset)}
                  className={`rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    planPreset === preset
                      ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300'
                      : 'border-slate-700 bg-slate-950/60 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
            {planPreset === 'Custom' && (
              <input
                type="text"
                value={customPlan}
                onChange={(e) => setCustomPlan(e.target.value)}
                placeholder="Enter custom plan name"
                disabled={loading}
                className="mt-2.5 w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-sm font-medium text-slate-300">Expiry Date</label>
              <div className="flex gap-1.5">
                {[
                  { label: '+1M', months: 1 },
                  { label: '+3M', months: 3 },
                  { label: '+1Y', months: 12 },
                ].map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setExpiryDate(addMonthsToDateInput(expiryDate, opt.months))}
                    className="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-0.5 text-xs font-medium text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300 cursor-pointer"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              disabled={loading}
              className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">
              Reset Password <span className="text-slate-500 font-normal">(optional)</span>
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Leave blank to keep current password"
              disabled={loading}
              className="w-full rounded-lg border border-slate-700 bg-slate-950/80 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-4 py-2 text-sm font-semibold text-slate-950 disabled:opacity-60 cursor-pointer"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
