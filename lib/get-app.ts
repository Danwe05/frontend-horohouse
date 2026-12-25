// Where people get the HoroHouse app, and which phone they hold.
export type Device = 'ios' | 'android';
export const STORES: Record<Device, string> = {
  ios: 'https://apps.apple.com/app/id6821951355',
  android: 'https://play.google.com/store/apps/details?id=com.horohouse.app',
};

/** An iPad says it is a Mac: only its touch screen gives it away, so the server can't tell */
export function deviceOf(agent: string, touchPoints = 0): Device | null {
  if (/android/i.test(agent)) return 'android';
  if (/iPhone|iPad|iPod/i.test(agent) || (/Macintosh/i.test(agent) && touchPoints > 1)) return 'ios';
  return null;
}
