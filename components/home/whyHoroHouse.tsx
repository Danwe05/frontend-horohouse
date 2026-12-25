'use client';

// Three short reasons to book here, each with an icon.
import { useLanguage } from '@/contexts/LanguageContext';
import type { ArtName } from '@/components/brand/Art';
import { ArtIcon } from '@/components/brand/ArtIcon';

const ITEMS: { art: ArtName; en: [string, string]; fr: [string, string] }[] = [
  { art: 'shield', en: ['Checked listings', 'Look for the shield: our team has checked that listing.'], fr: ['Logements vérifiés', 'Repérez le bouclier : notre équipe a vérifié ce logement.'] },
  { art: 'coins', en: ['Pay by Mobile Money', 'MTN MoMo or Orange Money, right from the listing.'], fr: ['Payez par Mobile Money', 'MTN MoMo ou Orange Money, directement depuis l’annonce.'] },
  { art: 'headset', en: ['Help when you need it', 'Write to us from the app or the site, in French or English.'], fr: ['De l’aide quand il faut', 'Écrivez-nous depuis l’appli ou le site, en français ou en anglais.'] },
];

export default function WhyHoroHouse() {
  const { language } = useLanguage();
  const fr = language === 'fr';
  return (
    <section className="w-full px-5 py-10 md:px-10 md:py-14">
      <div className="mx-auto grid grid-cols-1 max-w-[1440px] gap-4 md:grid-cols-3 md:gap-6">
        {ITEMS.map(({ art, en, fr: frText }) => {
          const [title, body] = fr ? frText : en;
          return (
            <div key={art} className="flex items-start gap-4 rounded-3xl border border-line bg-white p-6">
              <ArtIcon name={art} size={56} />
              <div>
                <h3 className="text-[16px] font-semibold text-ink">{title}</h3>
                <p className="mt-1 text-[14px] leading-relaxed text-ink-muted">{body}</p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
