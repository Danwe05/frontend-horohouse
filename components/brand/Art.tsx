// The app's 3D illustrations, unchanged (public/illustrations, copied from app/assets/images/host).
// Only for empty screens, onboarding, success and error screens, and marketing visuals.
// Everywhere else the interface uses the line icons: ArtIcon.
import { cn } from '@/lib/utils';

export const ART_NAMES = ['balloons', 'bed', 'bell', 'bolt', 'box', 'briefcase', 'building', 'calendar', 'camera', 'cap', 'chart', 'chat', 'clipboard', 'clock', 'coins', 'gift', 'globe', 'grid', 'headset', 'heart', 'hotel', 'house-day', 'house-evening', 'house-night', 'house', 'idcard', 'key', 'laurel', 'lock', 'mail', 'moon', 'palm', 'people', 'phone', 'pin', 'plane', 'school', 'search', 'shield', 'shop', 'sofa', 'spray', 'star', 'suitcase', 'tag', 'target', 'trip-map', 'trophy', 'wifi'] as const;
export type ArtName = (typeof ART_NAMES)[number];

export function Art({ name, size = 64, className, alt = '', priority = false }: { name: ArtName; size?: number; className?: string; alt?: string; priority?: boolean }) {
  return (
    <img
      src={`/illustrations/${name}.svg`}
      width={size}
      height={size}
      alt={alt}
      aria-hidden={alt ? undefined : true}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      className={cn('select-none object-contain shrink-0', className)}
    />
  );
}
