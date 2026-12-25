// Short messages after an action, in the page's language:
//   done('Tenant added', 'Locataire ajouté');   failed(e);
import { toast } from 'sonner';

const say = (en: string, fr: string) => (typeof document !== 'undefined' && document.documentElement.lang === 'fr' ? fr : en);

export const done = (en: string, fr: string) => { toast.success(say(en, fr)); };
export const warn = (en: string, fr: string) => { toast.warning(say(en, fr)); };

/** Says why it failed when the server gave a reason, else that it didn't work */
export function failed(e?: unknown, en = "That didn't work. Please try again.", fr = "Ça n'a pas marché. Réessayez.") {
  const res = (e as any)?.response;
  const m = res?.data?.message;
  const why = Array.isArray(m) ? m.find((x) => typeof x === 'string') : m;
  toast.error(typeof why === 'string' && why && !(res?.status >= 500) ? why : say(en, fr));
}
