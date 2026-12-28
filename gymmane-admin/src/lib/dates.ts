export type ExpiryState = 'none' | 'expired' | 'expiring_soon' | 'active';

export function toDateInputValue(isoOrDate: string | null | undefined): string {
  if (!isoOrDate) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) return isoOrDate;
  const parsed = new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return '';
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function dateInputToIso(dateStr: string): string | null {
  const trimmed = dateStr.trim();
  if (!trimmed) return null;
  const [y, m, d] = trimmed.split('-').map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(Date.UTC(y, m - 1, d, 23, 59, 59));
  return dt.toISOString();
}

export function addMonthsToDateInput(currentValue: string, months: number): string {
  const now = new Date();
  let base = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (currentValue) {
    const parsed = new Date(`${currentValue}T00:00:00`);
    if (!Number.isNaN(parsed.getTime()) && parsed > base) {
      base = parsed;
    }
  }

  const target = new Date(base.getFullYear(), base.getMonth() + months, base.getDate());
  const year = target.getFullYear();
  const month = String(target.getMonth() + 1).padStart(2, '0');
  const day = String(target.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getExpiryState(expiresAt: string | null | undefined): ExpiryState {
  if (!expiresAt) return 'none';
  const expMs = Date.parse(expiresAt);
  if (Number.isNaN(expMs)) return 'none';

  const nowMs = Date.now();
  if (expMs < nowMs) return 'expired';

  const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
  if (expMs - nowMs <= sevenDaysMs) return 'expiring_soon';

  return 'active';
}

export function formatExpiryDate(expiresAt: string | null | undefined): string {
  if (!expiresAt) return 'No expiry';
  const parsed = new Date(expiresAt);
  if (Number.isNaN(parsed.getTime())) return expiresAt;
  return parsed.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
