'use client';

// Password, Google and signed-in devices (app/settings/security.tsx).
import { Loader } from '@/components/brand/Loader';
import { useCallback, useEffect, useState } from 'react';

import { toast } from 'sonner';
import { PillInput } from '@/components/auth/AuthShell';
import { Sheet } from '@/components/brand/Sheet';
import { useAuth } from '@/contexts/AuthContext';
import apiClient from '@/lib/api';
import { useAppText } from '@/lib/app-text';
import { authService } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { errorStatus, useMe } from './me';
import { blackBtn, Confirm, Item, List, quietBtn, Skeleton, smallBtn } from './ui';

interface Session { id: string; device?: string; location?: string; lastActive?: string; current?: boolean }
const LOCAL = { en: { allDesc: 'You’ll stay signed in on this browser.' }, fr: { allDesc: 'Vous resterez connecté sur ce navigateur.' } };

export default function Security() {
  const { t, lang, locale } = useAppText();
  const { refreshAuth } = useAuth();
  const { me } = useMe();
  const [account, setAccount] = useState<{ hasPassword?: boolean; googleId?: string; appleId?: string } | null>(null);
  const [sessions, setSessions] = useState<Session[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const [ask, setAsk] = useState<Session | 'all' | 'google' | 'link' | null>(null);

  const problem = useCallback((e: any) => {
    const s = errorStatus(e);
    return s === 401 ? t('settings.sec_wrong_current') : s === 429 ? t('settings.sec_too_many') : !e?.response ? t('settings.sec_offline') : t('settings.sec_error_generic');
  }, [t]);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const r: any = await apiClient.getSessions();
      const l: Session[] = [...(r?.sessions ?? (Array.isArray(r) ? r : []))];
      setSessions(l.sort((a, b) => (a.current ? -1 : b.current ? 1 : +new Date(b.lastActive ?? 0) - +new Date(a.lastActive ?? 0))));
    } catch { setFailed(true); }
  }, []);
  const loadAccount = useCallback(() => {
    // The session check says whether there is a password (never the password itself)
    apiClient.request({ method: 'GET', url: '/auth/verify-token' }).then((r: any) => setAccount(r?.user ?? {})).catch(() => setAccount({}));
  }, []);
  useEffect(() => { void load(); loadAccount(); }, [load, loadAccount]);

  const device = (s: Session) => {
    const d = (s.device ?? '').trim();
    return !d || /unknown/i.test(d) ? t('settings.sec_unknown_device') : d.replace('Android phone', t('settings.sec_android_phone')).replace('HoroHouse app', t('settings.sec_app'));
  };
  const seen = (s: Session) => (s.current ? t('settings.sec_this_device') : s.lastActive ? t('settings.sec_last_active', { date: new Date(s.lastActive).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }) }) : '');

  const confirm = async () => {
    try {
      if (ask === 'all') {
        await apiClient.terminateAllSessions();
        setSessions((l) => (l ?? []).filter((x) => x.current));
        toast.success(t('settings.sec_others_signed_out'));
      } else if (ask === 'google') {
        await apiClient.request({ method: 'POST', url: '/auth/disconnect/google' });
        loadAccount(); void refreshAuth();
        toast.success(t('settings.sec_google_disconnected'));
      } else if (ask === 'link') {
        await authService.requestPasswordReset(me.email);
        toast.success(t('settings.sec_link_sent'), { description: me.email });
      } else if (ask) {
        await apiClient.terminateSession(ask.id);
        setSessions((l) => (l ?? []).filter((x) => x.id !== ask.id));
      }
      setAsk(null);
    } catch (e) { toast.error(problem(e)); }
  };

  const google = !!account?.googleId;
  const hasPw = account?.hasPassword;
  const askText = ask === 'all' ? { title: t('settings.sec_signout_all_title'), body: LOCAL[lang].allDesc, yes: t('settings.sec_signout') }
    : ask === 'google' ? { title: t('settings.sec_google_disconnect_title'), body: t('settings.sec_google_disconnect_desc'), yes: t('settings.sec_disconnect') }
      : ask === 'link' ? { title: t('settings.sec_set_password'), body: t('settings.sec_set_password_desc', { email: me?.email ?? '' }), yes: t('settings.sec_send_link') }
        : { title: t('settings.sec_signout_device_title'), body: ask ? device(ask) : '', yes: t('settings.sec_signout') };

  return (
    <>
      <List title={t('settings.sec_login')}>
        <Item art="key" title={t('settings.sec_password')} sub={hasPw === undefined ? undefined : hasPw ? t('settings.sec_password_set') : google ? t('settings.sec_password_none') : t('settings.sec_password_none_apple')}>
          {hasPw === false
            ? <button type="button" disabled={!me?.email} onClick={() => setAsk('link')} className={smallBtn}>{t('settings.sec_set')}</button>
            : <button type="button" onClick={() => setPwOpen(true)} className={smallBtn}>{t('settings.sec_update')}</button>}
        </Item>
        {google && (
          <Item art="people" title={t('settings.sec_google')} sub={hasPw ? t('settings.sec_connected') : t('settings.sec_disconnect_blocked_desc')}>
            <button type="button" disabled={!hasPw} onClick={() => setAsk('google')} className={smallBtn}>{t('settings.sec_disconnect')}</button>
          </Item>
        )}
      </List>

      {failed ? (
        <p className="mt-8 text-[15px] text-ink-muted">{t('settings.sec_devices_error')} <button type="button" onClick={() => void load()} className="font-semibold text-ink underline underline-offset-2">{t('trips.retry')}</button></p>
      ) : !sessions ? <div className="mt-8"><Skeleton rows={2} /></div> : sessions.length > 0 && (
        <>
          <List title={t('settings.sec_devices')}>
            {sessions.map((s) => (
              <Item key={s.id} art="phone" title={device(s)} sub={[seen(s), s.location].filter(Boolean).join(' · ')}>
                {!s.current && <button type="button" onClick={() => setAsk(s)} className={smallBtn}>{t('settings.sec_signout')}</button>}
              </Item>
            ))}
          </List>
          {sessions.some((s) => !s.current) && sessions.some((s) => s.current) && <button type="button" onClick={() => setAsk('all')} className="mt-4 text-[15px] font-semibold underline underline-offset-4">{t('settings.sec_signout_all')}</button>}
        </>
      )}

      <Confirm open={!!ask} onClose={() => setAsk(null)} {...askText} onYes={confirm} />
      <PasswordSheet open={pwOpen} onClose={() => setPwOpen(false)} problem={problem} onDone={() => void load()} />
    </>
  );
}

function PasswordSheet({ open, onClose, problem, onDone }: { open: boolean; onClose: () => void; problem: (e: any) => string; onDone: () => void }) {
  const { t } = useAppText();
  const [v, setV] = useState({ current: '', next: '', again: '' });
  const [bad, setBad] = useState('');
  const [busy, setBusy] = useState(false);
  const close = () => { if (busy) return; setV({ current: '', next: '', again: '' }); setBad(''); onClose(); };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!v.current || !v.next || !v.again) return setBad(t('settings.sec_error_fields'));
    if (v.next !== v.again) return setBad(t('settings.sec_error_confirm'));
    if (v.next.length < 8) return setBad(t('settings.sec_error_length'));
    if (v.next === v.current) return setBad(t('settings.sec_error_same'));
    setBusy(true);
    try {
      await apiClient.changePassword({ currentPassword: v.current, newPassword: v.next });
      toast.success(t('settings.sec_password_changed'), { description: t('settings.sec_others_signed_out') });
      setV({ current: '', next: '', again: '' }); setBad(''); onClose(); onDone();
    } catch (err) { setBad(problem(err)); } finally { setBusy(false); }
  };
  const input = (k: keyof typeof v, label: string, auto: string) => <PillInput id={`pw-${k}`} secret showLabel label={label} placeholder="••••••••" autoComplete={auto} value={v[k]} onChange={(e) => { setV({ ...v, [k]: e.target.value }); setBad(''); }} />;
  return (
    <Sheet open={open} onClose={close} title={t('settings.sec_password')}>
      <form onSubmit={save} className="space-y-4" noValidate>
        {input('current', t('settings.sec_current_password'), 'current-password')}
        {input('next', t('settings.sec_new_password'), 'new-password')}
        {input('again', t('settings.sec_confirm_password'), 'new-password')}
        {bad && <p role="alert" className="text-[14px] text-destructive">{bad}</p>}
        <div className="flex gap-3 pt-2">
          <button type="button" onClick={close} className={cn(quietBtn, 'flex-1')}>{t('settings.cancel')}</button>
          <button disabled={busy} className={cn(blackBtn, 'flex-1')}>{busy && <Loader className="text-current" />}{t('settings.sec_update')}</button>
        </div>
      </form>
    </Sheet>
  );
}
