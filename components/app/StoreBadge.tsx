// The stores' own badges, unchanged (public/stores: from Apple's and Google's badge pages).
import { STORES, type Device } from '@/lib/get-app';
import { cn } from '@/lib/utils';

// Google's files have a clear border of their own, a different one per language: cut off here, so
// both badges show at the same height. [height of the badge in the file, its left and top edge]
const PLAY = { en: { h: 167, x: 41, y: 41, w: 563 }, fr: { h: 192, x: 0, y: 29, w: 646 } };

export function StoreBadge({ store, lang, height = 48, className, onClick }: { store: Device; lang: 'en' | 'fr'; height?: number; className?: string; onClick?: () => void }) {
  const ios = store === 'ios';
  const label = ios ? (lang === 'fr' ? 'Télécharger dans l’App Store' : 'Download on the App Store') : lang === 'fr' ? 'Disponible sur Google Play' : 'Get it on Google Play';
  const p = PLAY[lang]; const k = height / p.h;
  return (
    <a href={STORES[store]} target="_blank" rel="noopener noreferrer" aria-label={label} onClick={onClick} className={cn('inline-block shrink-0 rounded-lg transition-opacity hover:opacity-85', className)}>
      {ios ? <img src={`/stores/app-store-${lang}.svg`} alt="" height={height} style={{ height, width: 'auto' }} /> : (
        <span className="relative block overflow-hidden" style={{ height, width: p.w * k }}>
          <img src={`/stores/google-play-${lang}.png`} alt="" className="absolute max-w-none" style={{ width: 646 * k, height: 250 * k, left: -p.x * k, top: -p.y * k }} />
        </span>
      )}
    </a>
  );
}
