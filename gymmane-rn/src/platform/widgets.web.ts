/** Web: no home screen to put a widget on. */
export type {
  TodayWidget,
  WeekWidget,
  StatsWidget,
  HeatmapWidget,
  BodyWidget,
  WidgetPayload,
} from './widgets';
export function updateWidgets(): void {}

export { PINNABLE_WIDGETS } from './widgets';

/** Web has no home screen to pin to. */
export async function requestPinWidget(): Promise<boolean> {
  return false;
}
