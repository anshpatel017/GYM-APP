/** React binding for the vanilla store (kept out of the Node-tested core). */
import { useStore as useZustand } from 'zustand';
import { store, type GymStore } from './store';

export function useStore<T>(selector: (s: GymStore) => T): T {
  return useZustand(store, selector);
}

export { store };
