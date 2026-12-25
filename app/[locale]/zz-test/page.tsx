'use client';
import { AuthContext } from '@/contexts/AuthContext';
import { adminExtra } from '@/lib/adminExtra';
import Page from '../dashboard/admin/notifications/page';
const at = new Date().toISOString();
const base: any = { message: 'm', target: 'all', channel: 'both', people: 1190, phones: 67, phonesSent: 67, phonesFailed: 0, phonesGone: 0, emails: 1036, emailsSent: 1036, emailsFailed: 0, createdAt: at, status: 'done', stage: 'end' };
const rows: any[] = [
  { ...base, id: '1', title: 'HoroNoël est là !', phonesSent: 63, phonesGone: 3, phonesFailed: 1, phoneWhy: 'MessageRateExceeded', emailsFailed: 2, emailsSent: 1034 },
  { ...base, id: '2', title: 'Besoin d’un logement meublé ?', status: 'waiting', stage: 'email', why: 'daily_limit', resumeAt: at, emailsSent: 90 },
];
const w = (globalThis as any); w.calls = w.calls ?? [];
Object.assign(adminExtra, {
  audience: async (b: any) => { w.calls.push(['audience', b]); return b.target === 'role' ? { people: 40, phones: 1, emails: 38 } : { people: 1190, phones: 67, emails: 1036 }; },
  sentMessages: async () => { const s = rows.find((r) => r.status === 'sending'); if (s) { s.emailsSent = Math.min(1036, s.emailsSent + 300); s.phonesSent = 67; if (s.emailsSent === 1036) s.status = 'done'; } return rows.map((r) => ({ ...r })); },
  stopMessage: async (id: string) => { const r = rows.find((x) => x.id === id); r.status = 'stopped'; return { ...r }; },
  sendNotification: async (b: any) => { w.calls.push(['send', b]); if (w.calls.filter((c: any) => c[0] === 'send').length === 1) throw new Error('Network Error'); const m = { ...base, id: 'n', title: b.title, channel: b.channel, status: 'sending', stage: 'push', phonesSent: 0, emailsSent: 0 }; rows.unshift(m); return { ...m, already: false }; },
});
export default function T() { return <AuthContext.Provider value={{ user: { _id: 'x', role: 'admin', name: 'Test' }, isLoading: false, isAuthenticated: true } as any}><Page /></AuthContext.Provider>; }
