/** openGym source-id → GymMane exercise-id map, from lib/catalog/opengym_ids.dart. */
import map from './data/opengym.json';

export const kOpenGymIds: Readonly<Record<string, string>> = map as Record<string, string>;
