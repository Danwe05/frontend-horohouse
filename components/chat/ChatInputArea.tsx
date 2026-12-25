'use client';

// Text, photos or files (5 at most) and voice messages.
import { Loader } from '@/components/brand/Loader';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUp, FileText, Mic, Plus, Square, Trash2, X } from '@/components/icons';
import { toast } from 'sonner';
import { useChatContext } from '@/contexts/ChatContext';
import { useAppText } from '@/lib/app-text';
import { cn } from '@/lib/utils';
import { QuickReplies } from './QuickReplies';
import { CHAT } from './text';

const ACCEPT = 'image/*,video/*,audio/*,application/pdf';
const MAX_FILES = 5;
const MAX_BYTES = 15 * 1024 * 1024;
const round = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-40';
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function ChatInputArea({ conversationId, text, setText, onSend, quick }: { /** Hosts: their saved answers, for this guest */ quick?: { guestId?: string; propertyId?: string }; conversationId: string; text: string; setText: (s: string) => void; onSend: (s: string) => void }) {
  const { t, lang } = useAppText();
  const C = CHAT[lang];
  const { sendFiles, startTyping, stopTyping } = useChatContext();
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [voice, setVoice] = useState<File | null>(null);
  const [seconds, setSeconds] = useState<number | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const typing = useRef<ReturnType<typeof setTimeout> | null>(null);

  const previews = useMemo(() => files.map((f) => (f.type.startsWith('image/') ? URL.createObjectURL(f) : null)), [files]);
  useEffect(() => () => previews.forEach((u) => u && URL.revokeObjectURL(u)), [previews]);
  const voiceUrl = useMemo(() => (voice ? URL.createObjectURL(voice) : null), [voice]);
  useEffect(() => () => { if (voiceUrl) URL.revokeObjectURL(voiceUrl); }, [voiceUrl]);
  // Grows with the text, up to about five lines
  useEffect(() => { const a = area.current; if (a) { a.style.height = 'auto'; a.style.height = `${Math.min(a.scrollHeight, 140)}px`; } }, [text]);
  useEffect(() => {
    if (seconds === null) return;
    const i = setInterval(() => setSeconds((s) => (s === null ? s : s + 1)), 1000);
    return () => clearInterval(i);
  }, [seconds === null]); // eslint-disable-line react-hooks/exhaustive-deps
  // Leaving the conversation: microphone off, "typing" off
  useEffect(() => () => {
    if (typing.current) { clearTimeout(typing.current); stopTyping(conversationId); }
    const r = recorder.current;
    if (r) { r.onstop = null; if (r.state !== 'inactive') r.stop(); r.stream.getTracks().forEach((x) => x.stop()); }
  }, [conversationId, stopTyping]);

  const change = (v: string) => {
    setText(v);
    if (typing.current) clearTimeout(typing.current); else startTyping(conversationId);
    typing.current = setTimeout(() => { typing.current = null; stopTyping(conversationId); }, 1500);
  };
  const pick = (l: FileList | null) => {
    const all = [...files, ...Array.from(l ?? [])];
    const good = all.filter((f) => f.size <= MAX_BYTES && /^(image|video|audio)\/|^application\/pdf$/.test(f.type)).slice(0, MAX_FILES);
    if (good.length < all.length) toast.error(C.tooBig);
    setFiles(good);
  };
  const record = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      const parts: Blob[] = [];
      r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
      r.onstop = () => {
        const type = (r.mimeType || 'audio/webm').split(';')[0];
        stream.getTracks().forEach((x) => x.stop());
        recorder.current = null;
        setSeconds(null);
        setVoice(new File(parts, `voice.${type.includes('mp4') ? 'm4a' : type.includes('ogg') ? 'ogg' : 'webm'}`, { type }));
      };
      recorder.current = r;
      r.start();
      setSeconds(0);
    } catch { toast.error(C.micDenied); }
  };
  const send = async () => {
    const content = text.trim();
    if (busy) return;
    if (!files.length && !voice) { if (content) { setText(''); onSend(content); } return; }
    setBusy(true);
    try {
      await sendFiles(conversationId, voice ? [voice] : files, content || undefined);
      setFiles([]); setVoice(null); setText('');
    } catch (e: any) { toast.error(e?.response?.data?.message ?? C.filesFailed); } finally { setBusy(false); }
  };
  const ready = !!text.trim() || files.length > 0 || !!voice;

  return (
    <div className="shrink-0 border-t border-line bg-white px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 md:px-6">
      {files.length > 0 && (
        <div className="mb-3 flex gap-3 overflow-x-auto pt-2">
          {files.map((f, i) => (
            <div key={`${f.name}-${i}`} className="relative h-[72px] w-[72px] shrink-0">
              {previews[i] ? <img src={previews[i]!} alt="" className="h-full w-full rounded-2xl object-cover" /> : <span className="flex h-full w-full flex-col items-center justify-center gap-1 rounded-2xl bg-surface-hover px-1 text-[10px]"><FileText className="h-5 w-5" /><span className="w-full truncate text-center">{f.name}</span></span>}
              <button type="button" onClick={() => setFiles(files.filter((_, n) => n !== i))} aria-label={C.removeFile} className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-white"><X className="h-3.5 w-3.5" /></button>
            </div>
          ))}
        </div>
      )}
      <div className="flex items-end gap-2">
        {seconds !== null ? (
          <><span className="flex h-11 flex-1 items-center gap-3 rounded-full bg-surface-hover px-5 text-[15px] font-semibold tabular-nums"><span className="h-2.5 w-2.5 animate-pulse rounded-full bg-destructive" />{clock(seconds)}</span>
            <button type="button" onClick={() => recorder.current?.stop()} aria-label={C.stop} title={C.stop} className={cn(round, 'bg-ink text-white')}><Square className="h-4 w-4 fill-current" /></button></>
        ) : (
          <>
            {voice ? (
              <><button type="button" onClick={() => setVoice(null)} disabled={busy} aria-label={C.discard} title={C.discard} className={cn(round, 'bg-surface-hover hover:bg-line')}><Trash2 className="h-[18px] w-[18px]" /></button>
                <audio src={voiceUrl!} controls className="h-11 min-w-0 flex-1" /></>
            ) : (
              <>
                <input ref={picker} type="file" multiple accept={ACCEPT} className="hidden" onChange={(e) => { pick(e.target.files); e.target.value = ''; }} />
                <button type="button" onClick={() => picker.current?.click()} disabled={busy} aria-label={C.attach} title={C.attach} className={cn(round, 'bg-surface-hover hover:bg-line')}><Plus className="h-5 w-5" /></button>
                {quick && <QuickReplies {...quick} className={cn(round, 'bg-surface-hover hover:bg-line')} onPick={(s) => { setText(text.trim() ? `${text.trimEnd()}\n${s}` : s); area.current?.focus(); }} />}
                <textarea
                  ref={area} rows={1} value={text} maxLength={5000} onChange={(e) => change(e.target.value)} placeholder={t('chat.placeholder')} aria-label={t('chat.input_a11y')}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); } }}
                  className="max-h-[140px] min-h-11 flex-1 resize-none rounded-[22px] border border-line-strong bg-white px-4 py-[10px] text-[16px] leading-[22px] outline-none placeholder:text-ink-faint focus:border-ink"
                />
              </>
            )}
            {ready ? <button type="button" onClick={() => void send()} disabled={busy} aria-label={t('chat.send')} className={cn(round, 'bg-ink text-white hover:bg-black')}>{busy ? <Loader className="text-current" /> : <ArrowUp className="h-5 w-5" />}</button>
              : <button type="button" onClick={() => void record()} aria-label={C.record} title={C.record} className={cn(round, 'bg-surface-hover hover:bg-line')}><Mic className="h-5 w-5" /></button>}
          </>
        )}
      </div>
    </div>
  );
}
