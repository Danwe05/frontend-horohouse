'use client';

// Whether to offer the app to someone on the website with a phone. Closing it is remembered in this
// browser, so it doesn't come back on every page. The cookie card waits until it is gone.
import { useCallback, useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { deviceOf, type Device } from '@/lib/get-app';

const KEY = 'hh_app_prompt'; // the time until which it stays away
const DAY = 86_400_000;
// In the middle of signing in, paying, writing or a lesson, it would only be in the way
const BUSY = /^\/(en|fr|ar)\/(auth|onboarding|payment|reserve|dashboard\/message|dashboard\/propertyForm|dashboard\/hall-form|languages\/[^/]+\/(play|story)|delete-account)(\/|$)/;
const heard = new Set<() => void>();
let closed = false; // for browsers that refuse to remember

function wanted(): Device | null {
  if (closed) return null;
  try { if (Number(localStorage.getItem(KEY) ?? 0) > Date.now()) return null; } catch { /* private window */ }
  if (window.matchMedia?.('(display-mode: standalone)').matches) return null;
  return deviceOf(navigator.userAgent, navigator.maxTouchPoints);
}

/** undefined until the browser was asked, then the phone to offer the app for, or null */
export function useAppPrompt() {
  const path = usePathname() ?? '';
  const [device, setDevice] = useState<Device | null | undefined>(undefined);
  useEffect(() => {
    const read = () => setDevice(wanted());
    read();
    heard.add(read);
    return () => { heard.delete(read); };
  }, []);
  /** Two weeks after "not now", two months after going to the store */
  const close = useCallback((went: boolean) => {
    closed = true;
    try { localStorage.setItem(KEY, String(Date.now() + (went ? 60 : 14) * DAY)); } catch { /* private window */ }
    heard.forEach((f) => f());
  }, []);
  return { device: device && BUSY.test(path) ? null : device, close };
}
