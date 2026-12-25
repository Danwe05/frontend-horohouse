// Copies the app's own words (web/app/locales) for the texts the website's listing and booking
// pages use, so both always say the same thing. Run after changing one of them or a key:
//   node scripts/sync-app-text.mjs
import { existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
// Every page and component, subfolders included
const DIRS = ['app', 'components', 'lib', 'contexts', 'hooks'];
const NS = 'legal|student_explore|property|property_types|auth|register|referral|reserve|property_details|things_to_know|house_rules|reviews_ui|nearby|amenities|student_form|campus|agent_review|hall_page|hall_wizard|viewings|hotel|explore|plans|user_profile|profile|payment|payments|settings|trips|booking|favorites|wishlists|messages|chat|leases|leads|boost|subscription|essentials|hall_book|nav|guide|common|today|insights|host_dashboard|admin|team|for_host|booking_issues|scholarships|report_listing|admin_students|admin_scholarships|admin_ess|admin_languages|withdraw|support|help_faq|host_calendar|host_booking|host_messages|host_reviews|ambassador|student';
// Keys built at run time: every key that starts like this
const PREFIXES = ['legal.privacy_s', 'host_calendar.', 'admin_ess.', 'booking_issues.cat_', 'property_types.', 'help_faq.', 'amenities.', 'reviews_ui.topic_', 'reviews_ui.how_', 'house_rules.line_', 'house_rules.task_', 'house_rules.safety_', 'nearby.many_', 'nearby.one_',
  'hall_wizard.eq_', 'hall_wizard.slot_', 'hall_wizard.kind_', 'hall_wizard.setting_', 'student_form.water_', 'student_form.power_', 'student_form.furnish_', 'student_form.gender_', 'property_details.cancel_'];

const used = new Set();
// `ns.some_${x}_end`: every key with that shape. A bare `ns.${x}` would copy everything, so it isn't allowed
const shapes = [];
const bare = new Set();
for (const dir of DIRS) {
  if (!existsSync(join(root, dir))) continue;
  for (const f of readdirSync(join(root, dir), { recursive: true })) {
    if (!/\.tsx?$/.test(f)) continue;
    const src = readFileSync(join(root, dir, f), 'utf8');
    for (const m of src.matchAll(new RegExp(`['"\`]((?:${NS})\\.[a-z0-9_]+)['"\`]`, 'g'))) used.add(m[1]);
    for (const m of src.matchAll(new RegExp(`\`((?:${NS})\\.)([^\`\\s]*\\$\\{[^\`]*)\``, 'g'))) {
      const shape = m[2].replace(/\$\{[^}]*\}/g, '*');
      if (PREFIXES.includes(m[1]) && !shape.replace(/\*/g, '')) continue;
      if (!shape.replace(/\*/g, '')) bare.add(`${f}: ${m[0]}`);
      else shapes.push(new RegExp(`^${m[1].replace('.', '\\.')}${shape.replace(/\*/g, '[a-z0-9_]+')}(_one|_other)?$`));
    }
  }
}

const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? flat(v, `${p}${k}.`) : [[p + k, String(v)]]));
const base = (k) => k.replace(/_(one|other|many|zero)$/, '');
const missing = new Set();
for (const lang of ['en', 'fr']) {
  const all = Object.fromEntries(flat(JSON.parse(readFileSync(join(root, '../app/locales', `${lang}.json`), 'utf8'))));
  const out = {};
  for (const k of Object.keys(all).sort()) {
    if (used.has(k) || used.has(base(k)) || shapes.some((s) => s.test(k)) || PREFIXES.some((p) => k.startsWith(p))) out[k] = all[k];
  }
  for (const k of used) if (!(k in all) && !(`${k}_other` in all)) missing.add(`${lang}:${k}`);
  writeFileSync(join(root, 'lib/app-text', `${lang}.json`), `${JSON.stringify(out, null, 1)}\n`);
  console.log(lang, Object.keys(out).length, 'texts');
}
if (bare.size) { console.log('Write these keys in full:', [...bare].join(' | ')); process.exitCode = 1; }
if (missing.size) { console.log('Not in the app:', [...missing].join(', ')); process.exitCode = 1; }
