// Support contact details and opening hours, the same as the app (app/constants/support.ts).
import { useEffect, useState } from 'react';

export { SUPPORT_EMAIL, SUPPORT_PHONE } from './support-contact';

/** Cameroon is on UTC+1 all year. Chat: every day 8–22h. Phone: Mon–Fri 8–18h. */
export function availability(now: number) {
  const d = new Date(now + 3_600_000);
  const h = d.getUTCHours() + d.getUTCMinutes() / 60;
  return { chatOpen: h >= 8 && h < 22, phoneOpen: d.getUTCDay() >= 1 && d.getUTCDay() <= 5 && h >= 8 && h < 18 };
}
/** Null until the page runs in the browser, then checked every minute */
export function useAvailability() {
  const [a, setA] = useState<ReturnType<typeof availability> | null>(null);
  useEffect(() => { const go = () => setA(availability(Date.now())); go(); const i = setInterval(go, 60_000); return () => clearInterval(i); }, []);
  return a;
}
