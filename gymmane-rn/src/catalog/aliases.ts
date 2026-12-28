/** Exercise display-name → alias list, from lib/catalog/exercise_aliases.dart. */
import aliases from './data/aliases.json';

export const kExerciseAliases: Readonly<Record<string, string[]>> = aliases as Record<string, string[]>;
