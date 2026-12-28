/**
 * Platform-neutral contract for the rest-over buzz and sound.
 * buzzer.native.ts / buzzer.web.ts hold the implementations.
 */

/** Dart MainActivity.buzz(): a waveform, in ms — [wait, on, off, on, ...]. */
export const BUZZ_PATTERN = [0, 350, 180, 350, 180, 600];

/** Dart's `gymmane/haptics` channel, method "buzz". */
export async function buzz(): Promise<void> {}

/** Dart HapticFeedback.heavyImpact(), used by the loud style. */
export async function heavyImpact(): Promise<void> {}

export async function playRestOver(_custom?: string | null): Promise<void> {}

export async function stopRestOver(): Promise<void> {}

/** Dart _applyAudioContext: loud plays on the alarm stream. */
export async function setLoudAudio(_loud: boolean): Promise<void> {}
