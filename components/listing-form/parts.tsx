'use client';

// Fields of the listing form.
import { Select } from '@/components/ui/controls';
import { useRef, useState, type ReactNode } from 'react';
import { ImagePlus, Minus, Plus, Star, X, type AppIcon } from '@/components/icons';
import { field, Toggle } from '@/components/account/ui';
import { warn } from '@/components/feedback/notify';
import { useAppText } from '@/lib/app-text';
import { sized } from '@/lib/img';
import { MAX_PHOTOS, type Photo } from '@/lib/listing-form';
import { cn } from '@/lib/utils';
import { FORM } from './texts';

export function Labeled({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return <label className={cn('block', className)}><span className="mb-1.5 flex justify-between gap-3 text-[14px] font-semibold">{label}{hint && <span className="font-normal text-ink-muted">{hint}</span>}</span>{children}</label>;
}
/** A whole number, with its unit */
export function Num({ label, value, onChange, unit, hint, max = 999_999_999, grouped = true, className }: { label: string; value: number; onChange: (n: number) => void; unit?: string; hint?: string; max?: number; grouped?: boolean; className?: string }) {
  return (
    <Labeled label={label} hint={hint} className={className}>
      <span className="flex h-[52px] items-center gap-2 rounded-2xl border border-field bg-white px-4 focus-within:border-ink focus-within:ring-1 focus-within:ring-ink">
        <input inputMode="numeric" value={value ? (grouped ? value.toLocaleString('fr-FR') : String(value)) : ''} placeholder="0" onChange={(e) => onChange(Math.min(max, Number(e.target.value.replace(/\D/g, '')) || 0))} className="h-full w-full min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-ink-faint" />
        {unit && <span className="shrink-0 text-[15px] text-ink-muted">{unit}</span>}
      </span>
    </Labeled>
  );
}
export function Pick({ label, value, onChange, options, empty, hint }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][]; empty?: string; hint?: string }) {
  return (
    <Labeled label={label} hint={hint}>
      <Select value={value} onChange={(e) => onChange(e.target.value)} className={cn(field, !value && 'text-ink-muted')}>
        {empty !== undefined && <option value="">{empty}</option>}
        {options.map(([v, w]) => <option key={v} value={v}>{w}</option>)}
      </Select>
    </Labeled>
  );
}
export function Counter({ label, sub, value, onChange, min = 0, max = 50, text }: { label: string; sub?: string; value: number; onChange: (n: number) => void; min?: number; max?: number; text?: string }) {
  const btn = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-hover transition-colors hover:bg-line disabled:opacity-30';
  return (
    <div className="flex items-center gap-3 border-b border-line py-4 last:border-0">
      <span className="min-w-0 flex-1"><span className="block text-[16px] font-semibold">{label}</span>{sub && <span className="block text-[14px] text-ink-muted">{sub}</span>}</span>
      <button type="button" aria-label={`${label} −1`} disabled={value <= min} onClick={() => onChange(value - 1)} className={btn}><Minus className="h-4 w-4" /></button>
      <span aria-live="polite" className={cn('text-center text-[16px] font-semibold', text ? 'min-w-[72px]' : 'min-w-[26px]')}>{text ?? value}</span>
      <button type="button" aria-label={`${label} +1`} disabled={value >= max} onClick={() => onChange(value + 1)} className={btn}><Plus className="h-4 w-4" /></button>
    </div>
  );
}
export function SwitchRow({ label, sub, on, onChange }: { label: string; sub?: string; on: boolean; onChange: (v: boolean) => void }) {
  return <div className="flex items-center gap-4 border-b border-line py-4 last:border-0"><span className="min-w-0 flex-1"><span className="block text-[16px] font-semibold">{label}</span>{sub && <span className="block text-[14px] leading-5 text-ink-muted">{sub}</span>}</span><Toggle label={label} on={on} onChange={onChange} /></div>;
}
export function Tick({ on, onClick, icon: Icon, children }: { on: boolean; onClick: () => void; icon?: AppIcon; children: ReactNode }) {
  return <button type="button" aria-pressed={on} onClick={onClick} className={cn('inline-flex h-11 items-center gap-2 rounded-full border px-4 text-[15px] transition-colors', on ? 'border-ink bg-ink font-semibold text-white' : 'border-line-strong hover:border-ink')}>{Icon && <Icon className="h-[18px] w-[18px] shrink-0" />}{children}</button>;
}
export const Block = ({ title, children }: { title: string; children: ReactNode }) => <section className="mt-9 first:mt-0"><h2 className="mb-3 text-[18px] font-bold tracking-[-0.01em]">{title}</h2>{children}</section>;

/** Photos: add, drop, remove, choose the cover (the first one) */
export function Photos({ photos, onChange, need = 0, max = MAX_PHOTOS }: { photos: Photo[]; onChange: (p: Photo[]) => void; need?: number; max?: number }) {
  const { lang } = useAppText();
  const T = FORM[lang];
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const add = (list: FileList | null) => {
    const files = Array.from(list ?? []).filter((f) => f.type.startsWith('image/'));
    const ok = files.filter((f) => f.size <= 15 * 1024 * 1024).slice(0, Math.max(0, max - photos.length));
    if (files.some((f) => f.size > 15 * 1024 * 1024)) warn(FORM.en.tooBig, FORM.fr.tooBig);
    if (ok.length) onChange([...photos, ...ok.map((file, i) => ({ id: `${Date.now()}-${i}-${file.name}`, file, url: URL.createObjectURL(file) }))]);
    if (input.current) input.current.value = '';
  };
  const drop = (p: Photo) => { if (p.file) URL.revokeObjectURL(p.url); onChange(photos.filter((x) => x.id !== p.id)); };
  const round = 'flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-soft transition-transform hover:scale-105';
  return (
    <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}>
      <input ref={input} type="file" multiple accept="image/*" className="hidden" onChange={(e) => add(e.target.files)} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {photos.map((p, i) => (
          <div key={p.id} className={cn('relative overflow-hidden rounded-[20px] bg-surface-alt', i === 0 ? 'col-span-2 aspect-[16/10] sm:col-span-3 sm:aspect-[16/8]' : 'aspect-square')}>
            <img src={p.file ? p.url : sized(p.url, i ? 500 : 1100)} alt="" className="h-full w-full object-cover" />
            {i === 0 && <span className="absolute left-3 top-3 rounded-full bg-white px-3 py-1.5 text-[13px] font-semibold shadow-soft">{T.cover}</span>}
            <span className="absolute right-3 top-3 flex gap-2">
              {i > 0 && <button type="button" title={T.makeCover} aria-label={T.makeCover} onClick={() => onChange([p, ...photos.filter((x) => x.id !== p.id)])} className={round}><Star className="h-4 w-4" /></button>}
              {(p.publicId || p.file) && <button type="button" title={T.remove} aria-label={T.remove} onClick={() => drop(p)} className={round}><X className="h-4 w-4" /></button>}
            </span>
          </div>
        ))}
        {photos.length < max && (
          <button type="button" onClick={() => input.current?.click()} className={cn('flex flex-col items-center justify-center gap-1.5 rounded-[20px] border border-dashed text-center transition-colors', over ? 'border-ink bg-surface-hover' : 'border-field hover:border-ink hover:bg-surface-alt', photos.length ? 'aspect-square' : 'col-span-2 min-h-[230px] sm:col-span-3')}>
            <ImagePlus className="h-7 w-7" /><span className="text-[15px] font-semibold">{T.addPhotos}</span><span className="px-3 text-[13px] text-ink-muted">{photos.length && photos.length < need ? T.morePhotos.replace('{n}', String(need - photos.length)) : <span className="max-sm:hidden">{T.dropPhotos}</span>}</span>
          </button>
        )}
      </div>
    </div>
  );
}
