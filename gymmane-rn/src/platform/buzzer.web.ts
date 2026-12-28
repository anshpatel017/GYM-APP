/** Web: a no-op, as Dart's channel and audioplayers are unavailable there. */
export { BUZZ_PATTERN } from './buzzer';

export async function buzz(): Promise<void> {}
export async function heavyImpact(): Promise<void> {}
export async function playRestOver(_custom?: string | null): Promise<void> {}
export async function stopRestOver(): Promise<void> {}

export async function setLoudAudio(_loud: boolean): Promise<void> {}
