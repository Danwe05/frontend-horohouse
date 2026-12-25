// The line icon that stands for a subject (house, key, coins…). This is what the interface uses:
// menus, rows, tiles, section titles, buttons. The 3D illustrations (Art) are kept for empty
// screens, onboarding, success and error screens, and marketing visuals.
import {
  Award, BarChart2, Bath, Bed, Bell, Briefcase, Building2, Calendar, Camera, ClipboardCheck, Clock, Eye, Flag, Gift, Globe, GraduationCap, HeadphonesIcon,
  Heart, Home, Hotel, IdCard, KeyRound, LayoutGrid, Lock, Luggage, Mail, Map, MapPin, MessageCircle, Moon, Package, Palmtree, PartyPopper, Phone, Plane, School,
  Search, ShieldCheck, ShoppingBag, SlidersHorizontal, Smartphone, Sofa, SprayCan, Star, Sun, Sunset, Tag, Target, Trophy, Users, Utensils, Wallet, Wifi, Zap, type AppIcon,
} from '@/components/icons';
import { cn } from '@/lib/utils';
import type { ArtName } from './Art';

const ICONS = {
  balloons: PartyPopper, bed: Bed, bell: Bell, bolt: Zap, box: Package, briefcase: Briefcase, building: Building2, calendar: Calendar, camera: Camera, cap: GraduationCap,
  chart: BarChart2, chat: MessageCircle, clipboard: ClipboardCheck, clock: Clock, coins: Wallet, gift: Gift, globe: Globe, grid: LayoutGrid, headset: HeadphonesIcon,
  heart: Heart, hotel: Hotel, 'house-day': Home, 'house-evening': Home, 'house-night': Home, house: Home, idcard: IdCard, key: KeyRound, laurel: Award, lock: Lock, mail: Mail,
  moon: Moon, palm: Palmtree, people: Users, phone: Smartphone, pin: MapPin, plane: Plane, school: School, search: Search, shield: ShieldCheck, shop: ShoppingBag, sofa: Sofa,
  spray: SprayCan, star: Star, suitcase: Luggage, tag: Tag, target: Target, 'trip-map': Map, trophy: Trophy, wifi: Wifi,
  // Subjects with an icon but no illustration
  bath: Bath, call: Phone, eye: Eye, flag: Flag, sliders: SlidersHorizontal, sun: Sun, sunset: Sunset, utensils: Utensils,
} satisfies Record<ArtName, AppIcon> & Record<string, AppIcon>;
export type IconName = keyof typeof ICONS;

/** `size` is the room the illustration took there: a line icon reads well much smaller */
const drawn = (room: number) => (room <= 20 ? 16 : room <= 30 ? 20 : room <= 38 ? 24 : room <= 46 ? 26 : room <= 56 ? 28 : room <= 76 ? 32 : 40);

export function ArtIcon({ name, size = 48, className }: { name: IconName; size?: number; className?: string }) {
  const Icon = ICONS[name];
  return <Icon size={drawn(size)} className={cn('shrink-0', className)} />;
}
