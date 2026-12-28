/** Muscles, ported from lib/models/exercise.dart (kMuscles). */
import type { Muscle } from '../models/exercise';

export const kMuscles: readonly Muscle[] = [
  { id: 'chest', label: 'Chest', view: 'front' },
  { id: 'shoulders', label: 'Shoulders', view: 'front' },
  { id: 'biceps', label: 'Biceps', view: 'front' },
  { id: 'abdomen', label: 'Abdomen', view: 'front' },
  { id: 'obliques', label: 'Obliques', view: 'front' },
  { id: 'quads', label: 'Quads', view: 'front' },
  { id: 'forearm', label: 'Forearm', view: 'front' },
  { id: 'trapezius', label: 'Trapezius', view: 'back' },
  { id: 'back', label: 'Back', view: 'back' },
  { id: 'lowerback', label: 'Lower back', view: 'back' },
  { id: 'triceps', label: 'Triceps', view: 'back' },
  { id: 'glutes', label: 'Glutes', view: 'back' },
  { id: 'hamstrings', label: 'Hamstrings', view: 'back' },
  { id: 'calves', label: 'Calves', view: 'back' },
];

export const kMuscleIds: readonly string[] = kMuscles.map((m) => m.id);
