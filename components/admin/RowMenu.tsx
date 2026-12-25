'use client';

// The "…" button of a row in an admin list, with what can be done to it.
import { Loader } from '@/components/brand/Loader';
import { MoreHorizontal, type AppIcon } from '@/components/icons';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

export interface RowAction { icon: AppIcon; text: string; run: () => void; danger?: boolean }

const row = 'gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium';

export function RowMenu({ label, items, busy }: { label: string; items: RowAction[]; busy?: boolean }) {
  const show = ({ icon: Icon, text, run, danger }: RowAction) => (
    <DropdownMenuItem key={text} onSelect={run} className={danger ? `${row} text-destructive focus:text-destructive` : row}>
      <Icon className={danger ? 'h-[18px] w-[18px] text-destructive' : 'h-[18px] w-[18px] text-ink'} />{text}
    </DropdownMenuItem>
  );
  const plain = items.filter((x) => !x.danger);
  const danger = items.filter((x) => x.danger);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger disabled={busy} aria-label={label} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-hover transition-colors hover:bg-line">
        {busy ? <Loader className="text-current" /> : <MoreHorizontal className="h-5 w-5" />}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60 rounded-[20px] border-line p-2 shadow-float">
        {plain.map(show)}
        {plain.length > 0 && danger.length > 0 && <DropdownMenuSeparator className="mx-1 bg-line" />}
        {danger.map(show)}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
