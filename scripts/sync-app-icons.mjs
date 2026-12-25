// Copies the app's icons (../app/components/ui) into components/icons.tsx, only the ones listed
// here. Pages import them by the names on the left:
//   import { Search, Heart } from '@/components/icons'
// To add one: put its name below, then run  node scripts/sync-app-icons.mjs
//   'search'      an AppIcon name from the app (its own drawings and hh- icons included)
//   'I:Bubble'    an Iconsax icon
//   ['M…']        drawn here, in the same style (24 grid, round 1.5 strokes)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICONS = {
  // ── arrows and actions ──
  X: ['M6.5 6.5l11 11', 'M17.5 6.5l-11 11'], XIcon: '=X', Plus: 'plus', PlusIcon: '=Plus', Minus: 'minus',
  Check: ['M5 12.6l4.4 4.4L19 7.4'], CheckIcon: '=Check', CheckCircle: 'check-circle', CheckCircle2: '=CheckCircle', CheckSquare: 'check-square', MinusSquare: 'I:MinusSquare',
  XCircle: 'x-circle', Circle: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z'], CircleIcon: '=Circle', Square: ['M8 3.5h8A4.5 4.5 0 0 1 20.5 8v8a4.5 4.5 0 0 1-4.5 4.5H8A4.5 4.5 0 0 1 3.5 16V8A4.5 4.5 0 0 1 8 3.5Z'],
  ChevronLeft: 'chevron-left', ChevronRight: 'chevron-right', ChevronDown: 'chevron-down', ChevronUp: 'chevron-up',
  ChevronLeftIcon: '=ChevronLeft', ChevronRightIcon: '=ChevronRight', ChevronDownIcon: '=ChevronDown', ChevronUpIcon: '=ChevronUp',
  ArrowLeft: 'arrow-left', ArrowRight: 'arrow-right', ArrowUp: 'arrow-up', ArrowDown: 'arrow-down', ArrowUpIcon: '=ArrowUp', ArrowDownIcon: '=ArrowDown',
  ArrowUpRight: ['M7 17 17 7', 'M9 7h8v8'], ArrowDownRight: ['M7 7l10 10', 'M17 9v8H9'], ArrowDownLeft: ['M17 7 7 17', 'M15 17H7V9'],
  ArrowUpDown: 'I:ArrowSwapVertical', ArrowRightLeft: 'I:ArrowSwapHorizontal',
  Search: 'search', SlidersHorizontal: 'sliders', Filter: 'sliders', ListFilter: 'sliders', Settings: 'settings', Settings2: 'settings',
  MoreHorizontal: 'more-horizontal', Ellipsis: '=MoreHorizontal', MoreVertical: ['M12 4a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z', 'M12 11a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z', 'M12 18a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z'],
  Copy: 'copy', Share2: 'share', ExternalLink: 'external-link', Link: 'link', Link2: '=Link', RefreshCw: 'refresh', RefreshCwIcon: '=RefreshCw',
  RotateCcw: 'rotate-ccw', Undo: 'I:Undo|rotate-ccw', Undo2: '=Undo', Redo: 'I:RotateRight', History: 'I:Refresh2',
  Trash2: 'trash-2', Pencil: 'edit-2', Edit: '=Pencil', Edit2: '=Pencil', Edit3: '=Pencil', Pen: '=Pencil', PenLine: 'I:Edit',
  Send: 'send', Printer: 'printer', LogIn: 'log-in', LogOut: 'log-out', Maximize: 'maximize', Maximize2: '=Maximize', Minimize2: ['M20 9.5h-5.5V4', 'M4 14.5h5.5V20', 'M14.5 9.5 21 3', 'M9.5 14.5 3 21'],
  Eye: 'eye', EyeOff: 'eye-off', List: 'I:Task', LayoutGrid: 'grid', Grid3x3: '=LayoutGrid', Layers: 'layers', Archive: 'archive', FolderOpen: 'I:FolderOpen', Paperclip: 'paperclip',
  Menu: 'I:HambergerMenu', PanelLeft: 'I:SidebarLeft', PanelLeftIcon: '=PanelLeft', Download: 'I:Import', DownloadIcon: '=Download', DownloadCloud: '=Download', Upload: 'I:Export', Save: 'I:Save2',
  Ban: 'slash', Power: 'power', Pin: ['M9 3.5h6', 'M10 3.5v6L7 13.5h10l-3-4v-6', 'M12 13.5V21'], PinOff: ['M9 3.5h6', 'M14 3.5v6l3 4H9', 'M10 7v2.5l-3 4', 'M12 13.5V21', 'M3.5 3.5l17 17'], MousePointer2: 'I:Mouse', Hand: 'greet',
  // ── writing ──
  Bold: 'I:TextBold', Italic: 'I:TextItalic', Underline: 'I:TextUnderline', ListOrdered: ['M10 6h10', 'M10 12h10', 'M10 18h10', 'M4 4.5h1.2V8', 'M4 15.5c1.6-1.4 2.6.3 1.4 1.5L4 18.9h2.4'], Code: 'I:Code1', Hash: 'I:Hashtag',
  Heading1: ['M4 6v12', 'M12 6v12', 'M4 12h8', 'M16.5 10.5 19 9v9'], Heading2: ['M4 6v12', 'M12 6v12', 'M4 12h8', 'M16 11c.4-2.4 4.4-2.2 4 .4-.3 2-4 3.6-4 6.6h4.2'], Heading3: ['M4 6v12', 'M12 6v12', 'M4 12h8', 'M16 9h4l-2.4 3.4c3.6 0 3.4 5.6-.2 5.6-1 0-1.6-.4-2-1'],
  AlignLeft: 'I:TextalignLeft', AlignCenter: 'I:TextalignCenter', Quote: 'I:QuoteUp', Palette: 'I:ColorSwatch',
  // ── places and homes ──
  Home: 'home', MapPin: 'map-pin', Map: 'map', Navigation: 'navigation', Compass: 'compass', Globe: 'globe', Target: 'target', Truck: 'truck', Car: 'car', Bus: 'I:Bus', Train: ['M8.5 3.5h7a3.5 3.5 0 0 1 3.5 3.5v7a3.5 3.5 0 0 1-3.5 3.5h-7A3.5 3.5 0 0 1 5 14V7a3.5 3.5 0 0 1 3.5-3.5Z', 'M5 11.5h14', 'M12 3.5v8', 'M8.5 14.5h.01', 'M15.5 14.5h.01', 'M8 17.5 6 21', 'M16 17.5l2 3.5'],
  Plane: 'airport', Bike: 'hh-moto', Building2: 'apartment', Building: '=Building2', Hotel: 'hotel', Bed: 'bed', BedDouble: '=Bed', Bath: 'bath', Sofa: 'sofa', Armchair: '=Sofa', Lamp: 'I:Lamp', DoorOpen: 'door', Fence: 'hh-gate',
  Ruler: 'area', Landmark: 'place-bank', Hospital: 'place-hospital', School: 'place-school', Church: 'place-church', Fuel: 'place-fuel', SquareParking: 'parking', Accessibility: 'wheelchair', Tv: 'tv', Monitor: 'monitor', Laptop: 'workspace',
  Wifi: 'wifi', WifiOff: 'wifi-off', Wind: 'wind', AirVent: 'ac-unit', Thermometer: 'thermometer', Snowflake: '=AirVent', Droplet: 'droplet', Droplets: '=Droplet', GlassWater: ['M6.5 4h11l-1.300 14.900a1.700 1.700 0 0 1-1.700 1.600h-5a1.700 1.700 0 0 1-1.700-1.600L6.500 4Z', 'M7.100 11h9.800'], Waves: 'pool', Dumbbell: 'gym', WashingMachine: 'washing-machine', Shirt: ['M8.500 3.500 3.500 6l1.700 4.300 2.300-.7v9.400a1.500 1.500 0 0 0 1.500 1.500h6a1.500 1.500 0 0 0 1.500-1.500V9.600l2.300.7L20.500 6l-5-2.500a3.500 3.500 0 0 1-7 0Z'], Utensils: 'knife-fork', UtensilsCrossed: '=Utensils', Coffee: 'coffee', ConciergeBell: 'concierge',
  Trees: 'I:Tree', TreePine: '=Trees', Palmtree: 'vacation', Flower2: 'garden', Zap: 'zap', BatteryCharging: 'I:BatteryCharging', Cctv: 'cctv', FireExtinguisher: 'extinguisher', CloudFog: 'smoke-detector', Cross: 'first-aid', Pill: 'place-pharmacy', SprayCan: 'housekeeping', Toilet: ['M7 3.5h5V11H7Z', 'M5.5 11h13c0 3.5-2.6 6-6 6h-1.4a5.6 5.6 0 0 1-5.6-5.6V11Z', 'M9 17l-.8 3.5h7L14.5 17'], Speaker: 'hh-speaker', Projector: 'hh-stage-light', Presentation: 'I:PresentionChart', Mic2: 'hh-concert',
  Cigarette: 'smoking', CigaretteOff: 'no-smoking', PawPrint: 'paw', Dog: '=PawPrint', Cat: '=PawPrint', Bird: '=PawPrint', Fish: '=PawPrint', Baby: 'baby', Luggage: 'luggage', Package: 'package', ShoppingBag: 'shopping-bag', ShoppingBasket: 'I:ShoppingCart', KeyRound: 'key', Key: '=KeyRound', Lock: 'lock', LockKeyhole: 'smart-lock', Wrench: 'wrench',
  // ── people ──
  User: 'user', User2: '=User', UserCircle2: 'I:ProfileCircle', Users: 'users', Users2: '=Users', UsersRound: '=Users', UserPlus: 'user-plus', UserCheck: 'user-check', UserX: 'user-x', UserCog: 'I:UserEdit', UserSearch: 'I:UserSearch', IdCard: 'id-card', Smile: 'smile', ThumbsUp: 'thumbs-up', ThumbsDown: 'I:Dislike', Footprints: ['M9.2 3.6c1.7.2 2.4 2 2.2 4.2-.1 1.6-.9 2.6-.8 4H6.8c-.4-1.8-1.2-2.8-1-4.6.2-2.2 1.6-3.8 3.4-3.6Z', 'M7 14.3h3.6c.1 1.5-.6 2.4-1.8 2.4S7 15.800 7 14.300Z', 'M15.700 8.600c1.800-.2 3 1.300 3.200 3.400.1 1.600-.6 2.500-.9 4.100h-3.600c.1-1.300-.7-2.200-.8-3.800-.2-2 .5-3.500 2.100-3.700Z', 'M14.300 18.500h3.600c0 1.400-.6 2.300-1.700 2.300s-1.900-.9-1.900-2.300Z'], HeartHandshake: 'handshake',
  // ── talking ──
  MessageCircle: 'message-circle', MessageSquare: 'message-square', MessageSquareWarning: 'I:MessageRemove', Mail: 'mail', Phone: 'phone', PhoneOff: 'I:CallSlash', PhoneIncoming: 'I:CallIncoming', PhoneOutgoing: 'I:CallOutgoing', PhoneMissed: 'I:CallRemove', HeadphonesIcon: 'headphones', Bell: 'bell', BellRing: 'I:NotificationBing', BellOff: 'bell-off', Inbox: 'inbox',
  HelpCircle: 'help-circle', CircleHelp: '=HelpCircle', Info: 'info', AlertCircle: 'alert-circle', AlertTriangle: 'alert-triangle', TriangleAlert: '=AlertTriangle', Languages: 'language', Bot: 'sparkles', Brain: 'I:Lamp1|sparkles', Lightbulb: 'I:LampOn',
  // ── time and money ──
  Calendar: 'calendar', CalendarIcon: '=Calendar', CalendarDays: '=Calendar', CalendarRange: 'I:Calendar2', CalendarCheck: 'I:CalendarTick', CalendarX: 'I:CalendarRemove', CalendarSync: 'I:CalendarEdit', CalendarClock: 'I:CalendarSearch', Clock: 'clock', Timer: 'I:Timer1', CreditCard: 'credit-card', DollarSign: 'I:Coin1', CircleDollarSign: 'dollar-sign', Banknote: 'I:Moneys', Wallet: 'wallet', WalletIcon: '=Wallet', Percent: 'percent', Tag: 'tag', Tags: '=Tag', Gift: 'gift', Calculator: 'I:Calculator', PieChart: 'I:Graph', BarChart2: 'bar-chart-2', BarChart3: '=BarChart2',
  TrendingUp: 'trending-up', TrendingUpIcon: '=TrendingUp', TrendingDown: 'trending-down', Activity: 'activity', FileText: 'file-text', FileSignature: 'I:DocumentFavorite', FileWarning: 'I:DocumentFilter', FileSearch: 'I:SearchStatus', FileImage: 'I:GalleryExport', ClipboardCheck: 'I:ClipboardTick', Scale: 'scale-balance', Gavel: '=Scale', BookOpen: 'book-open', Library: 'book', Newspaper: 'I:Note1', Copyright: 'I:Copyright', Cookie: ['M12 3a9 9 0 1 0 9 9c-2 .4-3.600-.9-3.500-2.700-2.300.3-4-1.300-3.600-3.500C12.500 5.600 11.800 4.400 12 3Z', 'M9 10h.01', 'M8.500 15h.01', 'M13 13h.01', 'M14.500 17h.01'],
  // ── quality and safety ──
  Star: 'star', StarOff: 'I:StarSlash', Heart: 'heart', Award: 'award', Trophy: 'I:Cup', Crown: 'I:Crown1', Shield: 'shield', ShieldCheck: 'shield-checkmark', ShieldX: 'I:ShieldCross', ShieldOff: 'I:ShieldSlash', BadgeCheck: 'I:Verify', BadgePlus: 'I:AddCircle', Sparkles: 'sparkles', Flame: ['M12 3c.6 3.500 5.500 5.300 5.500 10.400A5.600 5.600 0 0 1 12 19.500a5.600 5.600 0 0 1-5.500-6.100c0-2 .9-3.300 2-4.400.3 1.400 1 2.200 1.900 2.500C10.200 8.500 10.300 5.500 12 3Z'], Flag: 'flag', LifeBuoy: 'life-buoy', Bookmark: 'I:ArchiveMinus|I:Archive', BookmarkCheck: 'I:ArchiveTick',
  PartyPopper: 'hh-party', Cake: 'hh-birthday', GraduationCap: 'place-school', Briefcase: 'briefcase', BriefcaseBusiness: '=Briefcase', Music: 'music', Moon: 'moon', MoonStar: '=Moon', Sun: 'sun', Sunrise: 'I:SunFog', Sunset: '=Sunrise',
  // ── pictures, sound, machines ──
  Image: 'image', ImageIcon: '=Image', ImagePlus: 'I:GalleryAdd', Camera: 'camera', Video: 'video', VideoOff: 'I:VideoSlash', Play: 'I:Play', PlaySquare: 'I:VideoPlay', Pause: 'I:Pause', Volume2: 'volume-2', VolumeX: 'volume-x', Mic: 'mic', MicOff: 'mic-off', Smartphone: 'smartphone', Cpu: 'I:Cpu', Server: 'I:Driver', HardDrive: 'I:ExternalDrive|I:Driver2', MemoryStick: 'I:Ram', Database: 'I:Data',
  Youtube: 'I:Youtube', Tiktok: ['M14 3.500v11.200a3.900 3.900 0 1 1-3.900-3.900', 'M14 3.500c.3 2.700 2.100 4.500 4.800 4.700'], Facebook: 'I:Facebook', Instagram: 'I:Instagram', Twitter: ['M4 4l16 16', 'M20 4 4 20'], Linkedin: ['M8 3.500h8a4.500 4.500 0 0 1 4.500 4.500v8a4.500 4.500 0 0 1-4.500 4.500H8A4.500 4.500 0 0 1 3.500 16V8A4.500 4.500 0 0 1 8 3.500Z', 'M8 10.500V16', 'M8 7.700h.01', 'M11.700 16v-5.500', 'M11.700 13c0-3.200 4.600-3.300 4.600 0v3'],
};

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const app = join(root, '../app/components/ui');
const read = (f) => readFileSync(join(app, f), 'utf8');
const js = (text) => new Function(`return (${text})`)();

const iconsax = {};
for (const m of read('iconsax-icons.tsx').matchAll(/^export const (\w+) = mk\((\[.*?\]), (\[.*\])\);?\s*$/gm)) iconsax[m[1]] = js(m[2]);
const drawn = {};
const APP = read('AppIcon.tsx');
for (const m of APP.matchAll(/^const (\w+) = own\((\[.*?\])\);/gm)) drawn[m[1]] = js(m[2]).map((d) => 's' + d);
const horo = {};
const HORO = read('HoroIcons.tsx');
for (const m of HORO.matchAll(/^export const (\w+) = lite\((\[.*?\])\);/gm)) horo[m[1]] = js(m[2]).map((d) => 's' + d);
const hh = Object.fromEntries([...HORO.matchAll(/'(hh-[\w-]+)': (\w+)/g)].map((m) => [m[1], horo[m[2]]]));
const map = {};
for (const m of APP.matchAll(/(?:'([\w-]+)'|\b([a-z]\w*)): (?:I\.(\w+)|HORO_ICONS\['([\w-]+)'\]|([A-Z]\w+Icon)\b)/g)) map[m[1] ?? m[2]] = m[3] ? iconsax[m[3]] : m[4] ? hh[m[4]] : drawn[m[5]];
Object.assign(map, hh);

const missing = [];
const find = (name, src) => {
  if (Array.isArray(src)) return src.map((d) => 's' + d);
  for (const s of src.split('|')) { const hit = s.startsWith('I:') ? iconsax[s.slice(2) + 'Icon'] ?? iconsax['Iconsax' + s.slice(2) + 'Icon'] : map[s]; if (hit) return hit; }
  missing.push(`${name}: ${src}`);
  return [];
};
const attr = { strokeWidth: null, strokeLinecap: null, strokeLinejoin: null, strokeMiterlimit: null };
const shape = (s) => {
  if (typeof s === 'string') return s;
  if (s.fill === '$') return 'f' + s.d;
  // A stroke with its own ends: ours are round everywhere, so only the line itself matters
  if (s.stroke === '$') return 's' + s.d;
  return Object.keys(s).every((k) => k === 'd' || k in attr) ? 's' + s.d : 'f' + s.d;
};
const lines = Object.entries(ICONS).map(([name, src]) => typeof src === 'string' && src[0] === '='
  ? `export const ${name} = ${src.slice(1)};`
  : `export const ${name} = mk('${name}', ${JSON.stringify(find(name, src).map(shape))});`);
// "=" names need theirs first
lines.sort((a, b) => Number(/ = \w+;$/.test(a)) - Number(/ = \w+;$/.test(b)));

if (missing.length) { console.error('Not found:\n' + missing.join('\n')); process.exit(1); }
writeFileSync(join(root, 'components/icons.tsx'), `// GENERATED by scripts/sync-app-icons.mjs from the app's icons (Iconsax, MIT, and HoroHouse's own).
// Don't edit by hand: change the list in the script and run it again.
import { forwardRef, type ForwardRefExoticComponent, type RefAttributes, type SVGProps } from 'react';

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'ref'> { size?: number | string }
export type AppIcon = ForwardRefExoticComponent<IconProps & RefAttributes<SVGSVGElement>>;

/** 's…' is a line, 'f…' a filled shape. Colour is the text's; a fill-… class fills the lines' inside. */
function mk(name: string, shapes: string[]): AppIcon {
  const Icon = forwardRef<SVGSVGElement, IconProps>(function Icon({ size = 24, color = 'currentColor', strokeWidth = 1.5, ...rest }, ref) {
    return (
      <svg ref={ref} xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={Math.min(Number(strokeWidth) || 1.5, 2)}
        strokeLinecap="round" strokeLinejoin="round" aria-hidden={rest['aria-label'] ? undefined : true} {...rest}>
        {shapes.map((s, i) => (s[0] === 'f' ? <path key={i} d={s.slice(1)} fill={color} stroke="none" /> : <path key={i} d={s.slice(1)} />))}
      </svg>
    );
  });
  Icon.displayName = name;
  return Icon;
}

${lines.join('\n')}
`);
console.log(Object.keys(ICONS).length, 'icons');
