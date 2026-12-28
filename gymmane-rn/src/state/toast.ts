/**
 * The toast bus, split out of the host so the timing rule can be tested and
 * so anything — the store included — can raise one without importing React.
 * Ported from showNotchToast in lib/widgets/liquid_notch.dart.
 */
export interface ToastRequest {
  title: string;
  subtitle?: string;
  /** Phosphor icon name; typed loosely here to keep this file React-free. */
  icon?: string;
  iconWeight?: 'regular' | 'fill' | 'bold';
  /** Theme colour name, resolved at render so it follows light/dark. */
  accent?: 'accent' | 'sage' | 'warn' | 'brass' | 'danger';
  action?: string;
  onPress?: () => void;
  durationMs?: number;
}

type Listener = (r: ToastRequest) => void;
const listeners = new Set<Listener>();

/** Raise a toast. No-op when no host is mounted. */
export function showToast(request: ToastRequest): void {
  for (const l of listeners) l(request);
}

/** The host subscribes; returns the unsubscribe. */
export function onToast(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Dart's own dwell time: longer messages stay up longer. */
export function toastDuration(r: ToastRequest): number {
  if (r.durationMs != null) return r.durationMs;
  const words = `${r.title} ${r.subtitle ?? ''}`.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(2200, 900 + words * 330);
}
