'use client';

// The site's own list, tick box, date and time pickers. Each takes the same settings as the
// browser's field it replaces (value, onChange with e.target.value, min, max, <option> inside…),
// works with the keyboard and screen readers, and looks the same in every browser.
import { Children, isValidElement, useId, useState, type ComponentProps, type ReactNode } from 'react';
import { enGB, fr as frDates } from 'date-fns/locale';
import { Calendar as CalendarIcon, Check } from '@/components/icons';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Select as Root, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger } from '@/components/ui/select';
import { useAppText } from '@/lib/app-text';
import { dayKey, keyDate } from '@/lib/stay-booking';
import { cn } from '@/lib/utils';

type Change = (e: { target: { value: string } }) => void;
type Opt = { value: string; label: ReactNode; disabled?: boolean; group?: string };

/** The <option>s inside, also through lists, conditions and <optgroup> */
function options(children: ReactNode, group?: string): Opt[] {
  return Children.toArray(children).flatMap((c): Opt[] => {
    if (!isValidElement(c)) return [];
    const p = c.props as any;
    if (c.type === 'option') return [{ value: String(p.value ?? p.children ?? ''), label: p.children, disabled: p.disabled, group }];
    return options(p.children, c.type === 'optgroup' ? p.label : group);
  });
}

const base = 'inline-flex min-w-0 items-center justify-between gap-2 text-left outline-none transition-colors disabled:cursor-not-allowed disabled:opacity-50';
const NONE = '__none'; // the list can't hold an empty value

export function Select({ value, onChange, children, className, placeholder, disabled, id, required, name, bare, ...rest }: {
  value: string | number | undefined; onChange: Change; children: ReactNode; className?: string; placeholder?: string; disabled?: boolean; id?: string; required?: boolean; name?: string;
  /** No arrow: when it sits in a box that already has one */
  bare?: boolean; 'aria-label'?: string; 'aria-invalid'?: boolean; title?: string;
}) {
  const all = options(children);
  const now = String(value ?? '');
  const chosen = all.find((o) => o.value === now);
  const groups = [...new Set(all.map((o) => o.group))];
  const item = (o: Opt) => <SelectItem key={o.value} value={o.value || NONE} disabled={o.disabled}>{o.label}</SelectItem>;
  return (
    <Root value={chosen ? now || NONE : ''} onValueChange={(v) => { if (v) onChange({ target: { value: v === NONE ? '' : v } }); }} disabled={disabled} required={required} name={name}>
      <SelectTrigger id={id} arrow={!bare} className={cn(base, className)} {...rest}>
        <span className={cn('min-w-0 truncate', !now && 'text-ink-muted')}>{chosen?.label ?? placeholder ?? '\u00a0'}</span>
      </SelectTrigger>
      <SelectContent>
        {groups.map((g) => (g ? <SelectGroup key={g}><SelectLabel>{g}</SelectLabel>{all.filter((o) => o.group === g).map(item)}</SelectGroup> : all.filter((o) => !o.group).map(item)))}
      </SelectContent>
    </Root>
  );
}

type Native = Omit<ComponentProps<'input'>, 'type' | 'size'>;
/** The browser's own box stays underneath, invisible: labels, forms and the keyboard work as usual */
export function CheckBox({ className, ...props }: Native) {
  return (
    <span className={cn('relative inline-flex h-6 w-6 shrink-0', className)}>
      <input type="checkbox" {...props} className="peer absolute inset-0 z-10 m-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed" />
      <span aria-hidden className="flex h-full w-full items-center justify-center rounded-[8px] border-[1.5px] border-field bg-white text-white transition-colors peer-checked:border-ink peer-checked:bg-ink peer-focus-visible:ring-2 peer-focus-visible:ring-ink peer-focus-visible:ring-offset-2 peer-disabled:opacity-40 [&>svg]:scale-50 [&>svg]:opacity-0 [&>svg]:transition-[transform,opacity] peer-checked:[&>svg]:scale-100 peer-checked:[&>svg]:opacity-100">
        <Check className="h-4 w-4" strokeWidth={3} />
      </span>
    </span>
  );
}

const two = (n: number) => String(n).padStart(2, '0');
const toMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };

type When = { value: string | undefined; onChange: Change; min?: string; max?: string; className?: string; disabled?: boolean; required?: boolean; id?: string; placeholder?: string; 'aria-label'?: string; 'aria-invalid'?: boolean };

/** value, min and max as "2027-01-31" */
export function DateInput({ value, onChange, min, max, className, disabled, required, id, placeholder, bare, ...rest }: When & { bare?: boolean }) {
  const { lang, locale } = useAppText();
  const fr = lang === 'fr';
  const [open, setOpen] = useState(false);
  const v = value || '';
  const low = min?.slice(0, 10), high = max?.slice(0, 10);
  const set = (k: string) => { onChange({ target: { value: k } }); setOpen(false); };
  return (
    <span className="relative block min-w-0">
      <Popover open={open} onOpenChange={setOpen} modal>
        <PopoverTrigger id={id} type="button" disabled={disabled} className={cn(base, 'w-full', className)} {...rest}>
          <span className={cn('min-w-0 truncate', !v && 'text-ink-muted')}>{v ? keyDate(v).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' }) : placeholder ?? (fr ? 'Choisir une date' : 'Choose a date')}</span>
          {!bare && <CalendarIcon className="h-[18px] w-[18px] shrink-0 text-ink-muted" />}
        </PopoverTrigger>
        <PopoverContent align="start" collisionPadding={12} className="w-auto p-3">
          <Calendar
            mode="single" autoFocus locale={fr ? frDates : enGB} showOutsideDays={false}
            defaultMonth={keyDate(v || low || dayKey(new Date()))} selected={v ? keyDate(v) : undefined}
            startMonth={low ? keyDate(low) : undefined} endMonth={high ? keyDate(high) : undefined}
            disabled={(d) => { const k = dayKey(d); return (!!low && k < low) || (!!high && k > high); }}
            onSelect={(d) => { if (d) set(dayKey(d)); }}
            className="p-0 [--cell-size:42px]"
          />
          {v && !required && <button type="button" onClick={() => set('')} className="mt-2 w-full rounded-full py-2 text-[14px] font-semibold underline underline-offset-4">{fr ? 'Effacer la date' : 'Clear the date'}</button>}
        </PopoverContent>
      </Popover>
      {/* Lets the form say "fill this in" like any other field */}
      {required && !disabled && <input tabIndex={-1} aria-hidden required value={v} onChange={() => undefined} className="pointer-events-none absolute inset-x-0 bottom-0 h-px w-full opacity-0" />}
    </span>
  );
}

/** value, min and max as "14:30"; `step` in minutes */
export function TimeInput({ value, onChange, min, max, step = 30, required, placeholder, ...rest }: When & { step?: number }) {
  const { lang } = useAppText();
  const v = value?.slice(0, 5) ?? '';
  const times: string[] = [];
  for (let m = 0; m < 1440; m += step) times.push(`${two(Math.floor(m / 60))}:${two(m % 60)}`);
  if (v && !times.includes(v)) { times.push(v); times.sort(); }
  const shown = times.filter((t) => t === v || ((!min || toMin(t) >= toMin(min)) && (!max || toMin(t) <= toMin(max))));
  return (
    <Select value={v} onChange={onChange} required={required} placeholder={placeholder ?? (lang === 'fr' ? 'Heure' : 'Time')} {...rest}>
      {!required && <option value="">{lang === 'fr' ? 'Aucune heure' : 'No time'}</option>}
      {shown.map((t) => <option key={t} value={t}>{t}</option>)}
    </Select>
  );
}

/** A day and a time, as "2027-01-31T14:30" */
export function DateTimeInput({ value, onChange, min, max, step = 15, className, id, required, disabled, ...rest }: When & { step?: number }) {
  const { lang } = useAppText();
  const own = useId();
  const [day = '', time = ''] = (value ?? '').split('T');
  const [low = '', from = ''] = (min ?? '').split('T');
  const first = (d: string) => { // the first time still possible that day, 10:00 on an ordinary one
    const t = d === low && from ? Math.max(600, Math.ceil((toMin(from) + 1) / step) * step) : 600;
    return `${two(Math.floor(Math.min(t, 1440 - step) / 60))}:${two(Math.min(t, 1440 - step) % 60)}`;
  };
  const send = (d: string, t: string) => onChange({ target: { value: d ? `${d}T${t || first(d)}` : '' } });
  return (
    <span className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-2.5">
      <DateInput id={id ?? own} value={day} min={min} max={max} required={required} disabled={disabled} className={className} {...rest}
        onChange={(e) => send(e.target.value, e.target.value === low && from && time && toMin(time) < toMin(from) ? '' : time.slice(0, 5))} />
      <TimeInput value={time} step={step} min={day && day === low ? from : undefined} required disabled={disabled || !day} className={cn('w-full', className)} aria-label={lang === 'fr' ? 'Heure' : 'Time'} onChange={(e) => send(day, e.target.value)} />
    </span>
  );
}
