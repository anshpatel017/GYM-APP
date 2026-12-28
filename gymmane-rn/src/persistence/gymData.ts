/** Full typed load/save of the gymmane_v1 document (collections + settings). */
import type { Json } from '../models';
import { Collections, loadCollections, saveCollections } from './collections';
import { GymSettings, loadSettings, saveSettings } from './settings';

export interface GymData {
  collections: Collections;
  settings: GymSettings;
}

export function loadGymData(doc: Json): GymData {
  return { collections: loadCollections(doc), settings: loadSettings(doc) };
}

/** Writes both halves onto `doc`; keys owned by neither (e.g. moments) pass through. */
export function saveGymData(doc: Json, data: GymData, systemDark = false): Json {
  return saveSettings(saveCollections(doc, data.collections), data.settings, systemDark);
}
