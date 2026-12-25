// Language courses: path, lessons, XP, streaks and leagues. Same routes and answer rules as the
// app (app/services/languages.service.ts).
import apiClient from '@/lib/api';

export type Lang = 'fr' | 'en' | 'zh';
export type ExerciseType = 'choice' | 'tiles' | 'type' | 'match' | 'fill' | 'listen' | 'speak';
export type Mode = 'lesson' | 'practice' | 'mistakes' | 'checkpoint' | 'mock' | 'placement';

export interface Exercise {
  _id?: string; type: ExerciseType; instruction?: 'translate' | 'meaning' | 'pairs' | 'complete' | 'listen' | 'speak';
  prompt: string; promptRomanization?: string; promptLang?: Lang; answers: string[]; options: string[];
  optionsRomanization?: string[]; pairs: { left: string; right: string }[]; answerLang?: Lang; explanation?: string;
  unitId?: string;
}
export interface LangProfile {
  streak: number; longestStreak: number; dailyGoal: number; todayXp: number; weekXp: number; totalXp: number; reminders: boolean;
  doneToday: boolean; freezes: number; stars: number; lives: number; livesMax: number; unlimitedLives: boolean; nextLifeAt: string | null;
  division: number; badges: number;
}
export interface CourseSummary { _id: string; slug: string; targetLang: Lang; baseLang: Lang; title: string; description?: string; lessons: number; completed: number; xp: number; started: boolean }
export interface PathLesson { _id: string; title: string; exercises: number; state: 'done' | 'current' | 'locked'; gold?: boolean }
export interface PathUnit {
  _id: string; title: string; level: string; description?: string; tips?: string | null; lessons: PathLesson[];
  stories?: { _id: string; title: string; done: boolean; open: boolean }[]; checkpoint?: { open: boolean; passed: boolean };
}
export interface Badge { id: string; emoji: string; name: string; description: string; earnedAt?: string | null }
export interface LessonResult {
  xpGained: number; perfect: boolean; streak: number; streakGrew: boolean; goalReached: boolean; todayXp: number; dailyGoal: number; capped: boolean;
  starsGained?: number; freezeUsed?: number; gold?: boolean; newBadges?: Badge[]; lives?: number | null; passed?: boolean; score?: number;
}
export interface ExerciseResult { exerciseId: string; correct: boolean; unitId?: string }
export interface ShopState { stars: number; items: { id: 'freeze' | 'refill'; price: number; owned: number; max: number; available: boolean }[] }
export interface Friend { id: string; name: string; picture?: string; weekXp: number; streak: number; activeToday: boolean }
export interface League {
  scope: 'campus' | 'everyone'; campus: string | null; myXp: number; myRank: number | null; division: number; promoteTop: number; relegateBottom: number; groupSize: number;
  people: { id: string; rank: number; name: string; picture?: string; xp: number; streak: number; me: boolean; following: boolean }[];
  campuses: { rank: number; name: string; xp: number; learners: number; mine: boolean }[]; endsAt: string;
}
export type PathData = {
  course: { _id: string; targetLang: Lang; baseLang: Lang; title: string }; units: PathUnit[]; profile: LangProfile;
  dueCount?: number; finished?: number; mistakesCount?: number; bestMock?: number;
};
export type Session = { title: string; exercises: Exercise[]; targetLang: Lang; baseLang: Lang; lives?: number | null; minutes?: number };

const unwrap = (r: any) => (r && !Array.isArray(r) && typeof r === 'object' && r.data !== undefined && Object.keys(r).length <= 3 ? r.data : r);
const call = async (method: string, url: string, data?: any, params?: any) =>
  unwrap(await apiClient.request({ method, url, ...(data !== undefined ? { data } : {}), ...(params ? { params } : {}) }));
const C = (id: string) => `/languages/courses/${id}`;

export const langApi = {
  courses: (): Promise<{ profile: LangProfile; courses: CourseSummary[] }> => call('GET', '/languages/courses'),
  path: (courseId: string): Promise<PathData> => call('GET', C(courseId)),
  updateMe: (body: { dailyGoal?: number; reminders?: boolean }): Promise<LangProfile> => call('PATCH', '/languages/me', body),
  words: (courseId: string): Promise<{ word: string; romanization?: string; meaning: string; strength: number }[]> => call('GET', `${C(courseId)}/words`),
  story: (courseId: string, storyId: string): Promise<{ _id: string; title: string; level: string; targetLang: Lang; baseLang: Lang; lines: { speaker: string; text: string; romanization?: string; translation: string }[]; questions: Exercise[] }> =>
    call('GET', `${C(courseId)}/stories/${storyId}`),
  completeStory: (courseId: string, storyId: string, body: { correct: number; total: number }): Promise<LessonResult> => call('POST', `${C(courseId)}/stories/${storyId}/complete`, body),
  shop: (): Promise<ShopState> => call('GET', '/languages/shop'),
  buy: (item: 'freeze' | 'refill'): Promise<ShopState> => call('POST', '/languages/shop/buy', { item }),
  spendLives: (count: number) => call('POST', '/languages/lives/spend', { count }),
  badges: (): Promise<Badge[]> => call('GET', '/languages/badges'),
  friends: (): Promise<{ friends: Friend[]; quest: { target: number; total: number; done: boolean }; myXp: number }> => call('GET', '/languages/friends'),
  follow: (userId: string) => call('POST', `/languages/follow/${userId}`, {}),
  unfollow: (userId: string) => call('DELETE', `/languages/follow/${userId}`),
  explain: (body: { targetLang: Lang; baseLang: Lang; prompt: string; expected: string; given?: string }): Promise<{ text: string }> => call('POST', '/languages/explain', body),
  league: (): Promise<League> => call('GET', '/languages/league'),

  /** The exercises for one session, whatever the mode */
  async session(mode: Mode, courseId: string, ids: { lessonId?: string; unitId?: string }): Promise<Session> {
    if (mode === 'practice' || mode === 'mistakes') {
      const r = await call('GET', `${C(courseId)}/practice`, undefined, mode === 'mistakes' ? { kind: 'mistakes' } : undefined);
      return { ...r, title: '' };
    }
    if (mode === 'placement') {
      const r = await call('GET', `${C(courseId)}/placement`);
      return { targetLang: r.targetLang, baseLang: r.baseLang, title: '', exercises: Array.isArray(r.questions) ? r.questions : [] };
    }
    if (mode === 'checkpoint') return call('GET', `${C(courseId)}/units/${ids.unitId}/checkpoint`);
    if (mode === 'mock') return { ...(await call('GET', `${C(courseId)}/mock`)), title: '' };
    return call('GET', `${C(courseId)}/lessons/${ids.lessonId}`);
  },
  /** Hands in a session; placement answers with how far it moves you */
  finish(mode: Mode, courseId: string, ids: { lessonId?: string; unitId?: string }, body: { results: ExerciseResult[]; mistakes: number; total: number; livesLost: number }):
    Promise<LessonResult | { unitsPassed: number; lessonsOpened: number; totalUnits: number; levelReached?: string | null }> {
    const { results } = body;
    if (mode === 'practice' || mode === 'mistakes') return call('POST', `${C(courseId)}/practice/complete`, { results });
    if (mode === 'placement') return call('POST', `${C(courseId)}/placement`, { results });
    if (mode === 'checkpoint') return call('POST', `${C(courseId)}/units/${ids.unitId}/checkpoint`, { results });
    if (mode === 'mock') return call('POST', `${C(courseId)}/mock`, { results });
    return call('POST', `${C(courseId)}/lessons/${ids.lessonId}/complete`, body);
  },
};

// ── Answer checking (same rules as the app) ─────────────────────────────────
export function normalize(s: string, lang?: Lang, loose = false): string {
  let v = String(s ?? '').toLowerCase().replace(/[’`´]/g, "'").replace(/[.,!?¿¡;:"«»()…]/g, ' ').replace(/'/g, ' ');
  if (loose) v = v.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  v = v.replace(/\s+/g, ' ').trim();
  return lang === 'zh' ? v.replace(/\s+/g, '') : v;
}
function distance(a: string, b: string): number {
  const m = a.length, n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n];
}
const similarity = (a: string, b: string) => (!a || !b ? 0 : 1 - distance(a, b) / Math.max(a.length, b.length));

export function checkAnswer(ex: Exercise, given: string): 'correct' | 'typo' | 'wrong' {
  const lang = ex.answerLang;
  if (ex.type === 'speak') {
    const guesses = String(given ?? '').split('\n').map((g) => normalize(g, lang, true)).filter(Boolean);
    const target = ex.answers.map((a) => normalize(a, lang, true));
    if (guesses.some((g) => target.includes(g))) return 'correct';
    const best = Math.max(0, ...guesses.flatMap((g) => target.map((t) => similarity(g, t))));
    return best >= 0.8 ? 'correct' : best >= 0.65 ? 'typo' : 'wrong';
  }
  const typed = ex.type === 'type' || (ex.type === 'listen' && !ex.options.length);
  const g = normalize(given, lang, typed);
  if (!g) return 'wrong';
  if (ex.answers.some((a) => normalize(a, lang, typed) === g)) return 'correct';
  if (typed && lang !== 'zh') {
    for (const a of ex.answers) {
      const n = normalize(a, lang, true);
      if (n.length >= 6 && Math.abs(n.length - g.length) <= 2 && distance(n, g) === 1) return 'typo';
    }
  }
  return 'wrong';
}

// ── Voice: the browser reads aloud and, where it can, listens ──────────────
export const VOICE: Record<Lang, string> = { fr: 'fr-FR', en: 'en-GB', zh: 'zh-CN' };
export function speak(text: string, lang?: Lang, slow = false) {
  if (!text || !lang || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/___/g, ' '));
  u.lang = VOICE[lang]; u.rate = slow ? 0.55 : 0.9;
  window.speechSynthesis.speak(u);
}
export const stopSpeaking = () => { if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel(); };
export const canListen = () => typeof window !== 'undefined' && !!((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition);
export function listen(lang: Lang, onResult: (guesses: string[]) => void, onEnd: () => void) {
  const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  if (!SR) { onEnd(); return () => undefined; }
  const r = new SR();
  r.lang = VOICE[lang]; r.maxAlternatives = 5; r.interimResults = false;
  r.onresult = (e: any) => onResult(Array.from(e.results[0] ?? []).map((a: any) => String(a.transcript ?? '')));
  r.onend = onEnd; r.onerror = onEnd;
  r.start();
  return () => { try { r.stop(); } catch { /* already stopped */ } };
}
