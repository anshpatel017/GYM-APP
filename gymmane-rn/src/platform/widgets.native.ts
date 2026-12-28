/** Native bridge to WidgetStore, standing in for Dart's HomeWidgetBridge. */
import { NativeModules, Platform } from 'react-native';

import type { WidgetPayload } from './widgets';

export type {
  TodayWidget,
  WeekWidget,
  StatsWidget,
  HeatmapWidget,
  BodyWidget,
  WidgetPayload,
} from './widgets';

type Native = {
  updateWidgets(v: WidgetPayload): void;
  isPinWidgetSupported(): Promise<boolean>;
  requestPinWidget(provider: string): Promise<boolean>;
};

const native: Native | undefined = (NativeModules as Record<string, unknown>)[
  'GymManeLiveWorkout'
] as Native | undefined;

export function updateWidgets(v: WidgetPayload): void {
  if (Platform.OS !== 'android' || native == null) return;
  try {
    native.updateWidgets(v);
  } catch {
    // a widget must never break the app
  }
}

export { PINNABLE_WIDGETS } from './widgets';

/**
 * Dart _addWidget: refresh the widget's data first so it is not placed blank,
 * then ask the launcher to offer it.
 */
export async function requestPinWidget(provider: string): Promise<boolean> {
  if (Platform.OS !== 'android' || native == null) return false;
  try {
    if (!(await native.isPinWidgetSupported())) return false;
    return await native.requestPinWidget(provider);
  } catch {
    return false;
  }
}
