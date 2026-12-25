'use client';

// Our own "Are you sure?" instead of the browser's:
//   if (!(await confirmAction({ title: 'Delete this room?', yes: 'Delete', danger: true }))) return;
import { useEffect, useState } from 'react';
import { Confirm } from '@/components/account/ui';
import { useAppText } from '@/lib/app-text';

interface Ask { title: string; body?: string; yes?: string; no?: string; danger?: boolean }
type Asked = Ask & { answer: (yes: boolean) => void };
let show: ((a: Asked) => void) | null = null;

export const confirmAction = (ask: Ask): Promise<boolean> =>
  new Promise((answer) => { if (show) show({ ...ask, answer }); else answer(false); });

export function ConfirmHost() {
  const { lang } = useAppText();
  const [ask, setAsk] = useState<Asked | null>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    show = (a) => { setAsk((old) => { old?.answer(false); return a; }); setOpen(true); };
    return () => { show = null; };
  }, []);
  // The text stays while the window closes
  const end = (yes: boolean) => { ask?.answer(yes); setOpen(false); };
  if (!ask) return null;
  return <Confirm open={open} onClose={() => end(false)} title={ask.title} body={ask.body} yes={ask.yes ?? (lang === 'fr' ? 'Confirmer' : 'Confirm')} no={ask.no} danger={ask.danger} onYes={() => end(true)} />;
}
