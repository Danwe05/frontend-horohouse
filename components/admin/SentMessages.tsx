'use client';

// The last messages sent to many people: how far each one is, and what didn't arrive and why.
import { adminExtra, type SentMessage } from '@/lib/adminExtra';
import { Act, Tag, card, useTx, type Tone, type Tx } from './kit';
import { rolesName } from './words';

function reason(m: SentMessage, tx: Tx, time: (d?: string | null) => string): string {
  const next = m.resumeAt ? tx(` Next try: ${time(m.resumeAt)}.`, ` Prochain essai : ${time(m.resumeAt)}.`) : '';
  if (m.why === 'daily_limit') return tx('The email plan reached its limit for today. The rest goes out by itself as soon as it allows.', 'Le forfait e-mail a atteint sa limite du jour. Le reste partira tout seul dès que possible.') + next;
  if (m.why === 'monthly_limit') return tx('The email plan reached its limit for the month. Raise the plan, and the rest goes out by itself.', 'Le forfait e-mail a atteint sa limite du mois. Augmentez le forfait et le reste partira tout seul.') + next;
  if (m.why === 'too_late') return tx('It waited too long, so the rest wasn’t sent.', 'L’attente a été trop longue : le reste n’a pas été envoyé.');
  if (m.status === 'failed') return tx('The sending service kept refusing it, so the rest wasn’t sent.', 'Le service d’envoi l’a refusé à chaque essai : le reste n’a pas été envoyé.') + (m.why && m.why !== 'provider' ? ` (${m.why})` : '');
  return tx('The sending service isn’t answering. The rest goes out by itself.', 'Le service d’envoi ne répond pas. Le reste partira tout seul.') + next;
}

function Line({ label, sent, all, locale }: { label: string; sent: number; all: number; locale: string }) {
  const n = (x: number) => x.toLocaleString(locale);
  return (
    <div>
      <p className="flex justify-between gap-3 text-[14px]"><span className="text-ink-muted">{label}</span><span className="font-semibold tabular-nums">{n(sent)} / {n(all)}</span></p>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-ink transition-[width]" style={{ width: `${all ? Math.min(100, (sent / all) * 100) : 0}%` }} /></div>
    </div>
  );
}

export function SentMessages({ items, onStopped }: { items: SentMessage[]; onStopped: (m: SentMessage) => void }) {
  const { tx, time, locale } = useTx();
  if (!items.length) return null;
  const state: Record<SentMessage['status'], [Tone, string]> = {
    sending: ['wait', tx('Sending', 'Envoi en cours')], waiting: ['wait', tx('Waiting', 'En attente')], done: ['good', tx('Sent', 'Envoyé')], stopped: ['plain', tx('Stopped', 'Arrêté')], failed: ['bad', tx('Not finished', 'Inachevé')],
  };
  const s = (n: number) => (n > 1 ? 's' : '');
  return (
    <section className="mt-10">
      <h2 className="mb-4 text-[20px] font-bold">{tx('Sent messages', 'Messages envoyés')}</h2>
      <ul className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {items.map((m) => {
          const [tone, word] = state[m.status] ?? state.sending;
          const who = m.target === 'all' ? tx('Everyone', 'Tout le monde') : m.target === 'role' ? rolesName(m.role ?? '', tx) : tx(`${m.people} chosen`, `${m.people} choisi${s(m.people)}`);
          return (
            <li key={m.id} className={card}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0"><p className="truncate text-[16px] font-semibold">{m.title}</p><p className="mt-0.5 text-[13px] text-ink-muted">{who} · {time(m.createdAt)}</p></div>
                <Tag tone={tone}>{word}</Tag>
              </div>
              <div className="mt-4 space-y-3">
                {m.channel !== 'email' && <Line label={tx('Phones', 'Téléphones')} sent={m.phonesSent} all={m.phones} locale={locale} />}
                {m.channel !== 'push' && <Line label={tx('Emails', 'E-mails')} sent={m.emailsSent} all={m.emails} locale={locale} />}
              </div>
              <div className="mt-3 space-y-1 text-[13px] leading-5 text-ink-muted">
                {m.phonesGone > 0 && <p>{tx(`${m.phonesGone} ${m.phonesGone === 1 ? 'phone no longer has' : 'phones no longer have'} the app.`, `${m.phonesGone} téléphone${s(m.phonesGone)} n’${m.phonesGone > 1 ? 'ont' : 'a'} plus l’app.`)}</p>}
                {m.phonesFailed > 0 && <p>{tx(`${m.phonesFailed} ${m.phonesFailed === 1 ? 'phone' : 'phones'} couldn’t be reached`, `${m.phonesFailed} téléphone${s(m.phonesFailed)} injoignable${s(m.phonesFailed)}`)}{m.phoneWhy ? ` (${m.phoneWhy})` : ''}.</p>}
                {m.emailsFailed > 0 && <p>{tx(`${m.emailsFailed} ${m.emailsFailed === 1 ? 'address was' : 'addresses were'} refused.`, `${m.emailsFailed} adresse${s(m.emailsFailed)} refusée${s(m.emailsFailed)}.`)}</p>}
                {(m.status === 'waiting' || m.status === 'failed') && <p>{reason(m, tx, time)}</p>}
              </div>
              {(m.status === 'sending' || m.status === 'waiting') && m.stage !== 'check' && <div className="mt-4"><Act run={async () => onStopped(await adminExtra.stopMessage(m.id))}>{tx('Stop the rest', 'Arrêter la suite')}</Act></div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
