'use client';

// Home hero: short heading, the app's categories with its icons, and the search bar.
// The category chosen here decides every row below it (HomePage).
import { useEffect, useRef, useState } from 'react';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Search } from '@/components/icons';
import SearchForm from '@/components/search/SearchForm';
import { useLanguage } from '@/contexts/LanguageContext';
import { MODES, type Mode } from '@/lib/listing-search';
import { cn } from '@/lib/utils';

const TEXT: Record<'en' | 'fr', Record<Mode, [string, string]>> = {
  en: {
    short_term: ['Stay somewhere you’ll love', 'Book a place by the night: apartments, guesthouses and more.'],
    hotel: ['Find the right hotel', 'Rooms by the night, booked in a few taps.'],
    rent: ['Find your next home', 'Apartments, studios and rooms to rent across Cameroon, from people you can trust.'],
    event_hall: ['The right hall for your event', 'Weddings, dowries, birthdays, meetings: book a hall by the slot.'],
    student: ['A home near your campus', 'Rooms and studios that suit students.'],
  },
  fr: {
    short_term: ['Séjournez dans un lieu qui vous plaît', 'Réservez un logement à la nuit : appartements, maisons d’hôtes et plus.'],
    hotel: ['Trouvez le bon hôtel', 'Des chambres à la nuit, réservées en quelques clics.'],
    rent: ['Trouvez votre prochain chez-vous', 'Appartements, studios et chambres à louer partout au Cameroun, auprès de gens de confiance.'],
    event_hall: ['La salle qu’il faut pour votre fête', 'Mariages, dots, anniversaires, réunions : réservez une salle par créneau.'],
    student: ['Un logement près de votre campus', 'Des chambres et studios qui conviennent aux étudiants.'],
  },
};

const PILL: Record<Mode, [en: string, fr: string]> = {
  short_term: ['Dates · Guests', 'Dates · Voyageurs'], hotel: ['Dates · Guests', 'Dates · Voyageurs'], rent: ['Type · Budget', 'Type · Budget'], event_hall: ['Budget', 'Budget'], student: ['Budget', 'Budget'],
};

type Props = { mode: Mode; onMode: (m: Mode) => void; /** Starts loading a category before it is chosen */ onNear: (m: Mode) => void; /** The tabs went out of sight, or came back */ onTabsSeen: (seen: boolean) => void };

export default function HeroSection({ mode, onMode, onNear, onTabsSeen }: Props) {
  const { language } = useLanguage();
  const fr = language === 'fr';
  // On phones the search is one line until it is touched, so the homes show right away
  const [open, setOpen] = useState(false);
  const tabs = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = tabs.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => onTabsSeen(e.isIntersecting), { rootMargin: '-80px 0px 0px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, [onTabsSeen]);
  const [title, sub] = TEXT[fr ? 'fr' : 'en'][mode];
  return (
    <section className="relative px-5 pb-3 pt-[96px] md:px-10 md:pb-8 md:pt-[128px]">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-gradient-to-b from-surface-alt to-white" />
      <div className="relative mx-auto max-w-[1040px] text-center">
        <p className="text-[13px] font-semibold tracking-wide text-ink-muted">Votre toit, notre mission.</p>
        <h1 className="mx-auto mt-2 max-w-[760px] text-balance text-[28px] md:mt-3 font-bold leading-[1.1] tracking-[-0.02em] text-ink md:text-[52px]">{title}</h1>
        <p className="mx-auto mt-2.5 max-w-[560px] text-balance text-[15px] leading-relaxed text-ink-muted md:mt-4 md:text-[18px]">{sub}</p>

        <div ref={tabs} role="tablist" aria-label={fr ? 'Que cherchez-vous ?' : 'What are you looking for?'} className="-mx-5 mt-4 flex md:mt-7 gap-1 overflow-x-auto overscroll-x-contain px-3 [scrollbar-width:none] sm:mx-0 justify-center-safe [&::-webkit-scrollbar]:hidden">
          {MODES.map((m) => (
            <button key={m.key} type="button" role="tab" aria-selected={m.key === mode} aria-controls="home-rows" onClick={(e) => { onMode(m.key); e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); }} onPointerEnter={() => onNear(m.key)} onFocus={() => onNear(m.key)}
              className={cn('relative flex h-12 shrink-0 items-center gap-2 whitespace-nowrap px-3.5 text-[14px] transition-colors md:px-4 md:text-[15px]', m.key === mode ? 'font-bold text-ink' : 'font-medium text-ink-muted hover:text-ink')}>
              <ArtIcon name={m.art} size={30} />{fr ? m.fr : m.en}
              {m.key === mode && <span className="absolute inset-x-3.5 bottom-0.5 h-[2px] md:inset-x-4 rounded-full bg-ink" />}
            </button>
          ))}
        </div>

        {!open && (
          <button type="button" onClick={() => setOpen(true)} aria-expanded={false} className="mt-4 flex h-[60px] w-full items-center gap-3.5 rounded-full border border-line bg-white pl-5 pr-2 text-left shadow-float md:hidden">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-semibold text-ink">{fr ? 'Où cherchez-vous ?' : 'Where are you looking?'}</span>
              <span className="block truncate text-[13px] text-ink-muted">{PILL[mode][fr ? 1 : 0]}</span>
            </span>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink text-white"><Search className="h-[18px] w-[18px]" strokeWidth={2.5} /></span>
          </button>
        )}
        <div className={cn('mx-auto mt-4 max-w-[900px] md:mt-5', !open && 'max-md:hidden')}><SearchForm key={mode} mode={mode} /></div>
      </div>
    </section>
  );
}
