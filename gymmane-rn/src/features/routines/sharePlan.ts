/**
 * Dart `sharePlan(routines, {title})` from lib/screens/plan_import_sheet.dart:
 * write the plan document to a file and hand it to the OS.
 *
 * Shared by the three places Flutter shares a plan from — the routine editor,
 * the routine menu and the share menu — so the filename rule and the document
 * cannot drift between them.
 *
 * One difference, and it is the platform's: Dart also sends
 * `planSummaryText(routines)` and `shareMessage(name)` as the share *text*
 * beside the file. `expo-sharing`'s `shareAsync` takes a URI and a dialog
 * title and nothing else, so only the file travels. The document itself is
 * identical, which is what the receiving app reads.
 */
import type { GymData } from '../../persistence/gymData';
import type { Routine } from '../../models/workout';
import { exportPlanJson, planShareName } from '../../services/planExport';
import { downloadBytes } from '../../platform/backupFiles';

/** True when the file was handed over; the caller names it in the toast. */
export async function sharePlan(
  data: GymData,
  routines: readonly Routine[],
  fallbackName: string,
  title?: string,
): Promise<string | null> {
  if (routines.length === 0) return null;
  const name = planShareName(routines, fallbackName, title);
  const json = exportPlanJson(data, [...routines], true, fallbackName);
  const ok = await downloadBytes(name, new TextEncoder().encode(json), 'application/json');
  return ok ? name : null;
}

export { planShareName } from '../../services/planExport';
