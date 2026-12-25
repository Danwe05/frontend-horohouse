// The answer to "may we count your visit?", kept in this browser only.
export type VisitsChoice = 'yes' | 'no';
const KEY = 'hh_count_visits';
const EVENT = 'hh:count-visits';

/** null: not asked yet */
export function visitsChoice(): VisitsChoice | null {
  try { const v = localStorage.getItem(KEY); return v === 'yes' || v === 'no' ? v : null; } catch { return 'no'; }
}

export function saveVisitsChoice(v: VisitsChoice) {
  const had = visitsChoice();
  try { localStorage.setItem(KEY, v); } catch { /* private window: asked again next time */ }
  if (v === 'no') {
    // Google's own cookies go with the refusal, on this address and on horohouse.com
    const root = location.hostname.split('.').slice(-2).join('.');
    for (const c of document.cookie.split(';').map((x) => x.split('=')[0].trim()).filter((n) => /^_ga/.test(n))) {
      for (const at of ['', `; domain=${location.hostname}`, `; domain=.${root}`]) document.cookie = `${c}=; path=/; max-age=0${at}`;
    }
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: v }));
  // Its script can't be unloaded: a fresh page is the only way to stop it
  if (had === 'yes' && v === 'no') location.reload();
}

export function onVisitsChoice(f: (v: VisitsChoice) => void): () => void {
  const h = (e: Event) => f((e as CustomEvent<VisitsChoice>).detail);
  window.addEventListener(EVENT, h);
  return () => window.removeEventListener(EVENT, h);
}
