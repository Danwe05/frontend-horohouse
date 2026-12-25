'use client';

// One home-page row: a title that opens the full list, round arrows, and a sideways list of cards.
// Native scroll-snap scroller: swipes on phones, arrows on computers, no carousel library.
// The next card always shows a little at the edge, so it is clear that there is more to swipe.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from '@/components/icons';
import PropertyCard, { PropertyCardSkeleton } from '@/components/property/PropertyCard';
import { useLanguage } from '@/contexts/LanguageContext';
import { getLocalizedHref } from '@/lib/i18n';
import { toCard, type Card } from '@/lib/listing-card';
import { sized } from '@/lib/img';
import { cn } from '@/lib/utils';

export type RowCard = Card;
export const toRowCard = toCard;

type Props = {
  title: string;
  subtitle?: string;
  seeAllHref?: string;
  seeAllLabel?: string;
  items: RowCard[];
  loading: boolean;
  /** Shown between the title and the cards (city chips, for example) */
  toolbar?: ReactNode;
  /** Shown instead of the cards when loading is done and there are none; without it the row hides */
  empty?: ReactNode;
  /** Inside a page that already has its own margins */
  flush?: boolean;
  /** Bigger cards, for a row that should stand out */
  large?: boolean;
};

// How wide a card is: a whole number of cards plus about a third of the next one
const PEEK = 'auto-cols-[42%] sm:auto-cols-[calc((100%-56px)/4.35)] md:auto-cols-[calc((100%-80px)/4.35)] lg:auto-cols-[calc((100%-120px)/6.35)] 2xl:auto-cols-[calc((100%-140px)/7.35)]';
const LARGE = 'auto-cols-[80%] sm:auto-cols-[calc((100%-28px)/2.35)] md:auto-cols-[calc((100%-60px)/3.35)] lg:auto-cols-[calc((100%-80px)/4.35)]';
// One or two cards fill a phone's width, as in the app: nothing to swipe
const FEW = ['', 'auto-cols-[100%]', 'auto-cols-[calc((100%-14px)/2)]'];
const FEW_WIDE = 'sm:auto-cols-[calc((100%-28px)/2.35)] md:auto-cols-[calc((100%-60px)/3.35)] lg:auto-cols-[calc((100%-80px)/4.35)]';

const ARROW =
  'flex h-8 w-8 items-center justify-center rounded-full border border-line-strong bg-white text-ink transition-[box-shadow,opacity] hover:shadow-soft disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:shadow-none';

export default function ListingRow({ title, subtitle, seeAllHref, seeAllLabel, items, loading, toolbar, empty, flush, large }: Props) {
  const { language } = useLanguage();
  const rtl = language === 'ar';
  const scroller = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(true);

  const measure = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    const x = Math.abs(el.scrollLeft); // negative in right-to-left pages
    setAtStart(x < 4);
    setAtEnd(x + el.clientWidth >= el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    measure();
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure, items.length, loading]);

  const page = (dir: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollBy({ left: dir * (rtl ? -1 : 1) * el.clientWidth * 0.8, behavior: 'smooth' });
  };

  if (!loading && items.length === 0 && !empty) return null;

  const fr = language === 'fr';
  const few = !loading && items.length <= 2;
  const showAll = seeAllLabel ?? (fr ? 'Tout afficher' : 'Show all');

  return (
    <section className={cn('w-full py-6 md:py-8', !flush && 'px-5 md:px-10')} dir={rtl ? 'rtl' : 'ltr'}>
      <div className="mx-auto max-w-[1440px]">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-[20px] font-semibold leading-[26px] tracking-[-0.01em] text-ink md:text-[22px] md:leading-[28px]">
              {seeAllHref && items.length > 0 ? (
                <Link href={getLocalizedHref(seeAllHref, language)} title={showAll} className="group/title inline-flex max-w-full items-center gap-2">
                  <span className="min-w-0">{title}</span><span className="sr-only"> : {showAll}</span>
                  <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-hover transition-transform group-hover/title:translate-x-0.5">
                    <ChevronRight className={cn('h-4 w-4', rtl && 'rotate-180')} strokeWidth={2.5} />
                  </span>
                </Link>
              ) : title}
            </h2>
            {subtitle && <p className="mt-0.5 text-[14px] text-ink-muted md:text-[15px]">{subtitle}</p>}
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {!(atStart && atEnd) && (
              <div className="hidden items-center gap-2 md:flex">
                <button type="button" aria-label={fr ? 'Précédent' : 'Previous'} onClick={() => page(-1)} disabled={atStart} className={ARROW}>
                  <ChevronLeft className={cn('h-4 w-4', rtl && 'rotate-180')} strokeWidth={2.25} />
                </button>
                <button type="button" aria-label={fr ? 'Suivant' : 'Next'} onClick={() => page(1)} disabled={atEnd} className={ARROW}>
                  <ChevronRight className={cn('h-4 w-4', rtl && 'rotate-180')} strokeWidth={2.25} />
                </button>
              </div>
            )}
          </div>
        </div>

        {toolbar}

        {!loading && items.length === 0 ? (
          empty
        ) : (
          <div
            ref={scroller}
            onScroll={measure}
            className={cn(
              '-mx-5 grid snap-x snap-mandatory scroll-px-5 grid-flow-col gap-3.5 overflow-x-auto overscroll-x-contain px-5 pb-2 [scrollbar-width:none] md:scroll-px-0 md:gap-5 [&::-webkit-scrollbar]:hidden',
              // The cut card runs to the edge of the screen instead of stopping at the margin
              flush ? 'md:mx-0 md:px-0' : 'md:ml-0 md:-mr-10 md:pl-0 md:pr-10 rtl:md:-ml-10 rtl:md:mr-0 rtl:md:pl-10 rtl:md:pr-0',
              few ? cn(FEW[items.length], FEW_WIDE) : large ? LARGE : PEEK,
            )}
          >
            {loading
              ? Array.from({ length: 7 }).map((_, i) => (
                  <div key={i} className="snap-start">
                    <PropertyCardSkeleton />
                  </div>
                ))
              : items.map((card) => (
                  <div key={card.id} className="snap-start">
                    <PropertyCard card={card} single />
                  </div>
                ))}
            {!loading && seeAllHref && items.length >= 6 && (
              <Link href={getLocalizedHref(seeAllHref, language)} className="group/all block snap-start">
                <span className="flex aspect-[1/0.88] w-full items-center justify-center rounded-[18px] border border-line bg-white transition-shadow group-hover/all:shadow-soft">
                  <span className="relative h-[62%] w-[62%]">
                    {items.filter((c) => c.images[0]).slice(-3).map((c, i) => (
                      <img key={c.id} src={sized(c.images[0], 240)} alt="" loading="lazy" decoding="async"
                        className={cn('absolute h-[68%] w-[68%] rounded-xl border-2 border-white bg-line object-cover shadow-card', ['left-0 top-[6%] -rotate-[10deg]', 'right-0 top-0 rotate-[9deg]', 'bottom-0 left-[16%]'][i])} />
                    ))}
                  </span>
                </span>
                <span className="block pt-2.5 text-center text-[14px] font-bold text-ink">{showAll}</span>
              </Link>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
