'use client';

// The words learned in a course, weakest first, with how well each is known.
import { Loader } from '@/components/brand/Loader';
import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Volume2 } from '@/components/icons';
import { Empty } from '@/components/account/ui';
import { LangShell } from '@/components/languages/LangShell';
import { langText } from '@/components/languages/langText';
import { langApi, speak, type Lang } from '@/lib/languages';

export default function WordsPage() {
  const { locale, courseId } = useParams<{ locale: string; courseId: string }>();
  const L = langText(locale);
  const [words, setWords] = useState<Awaited<ReturnType<typeof langApi.words>> | null>(null);
  const [lang, setLang] = useState<Lang | undefined>();
  useEffect(() => {
    langApi.words(courseId).then((w) => setWords([...(Array.isArray(w) ? w : [])].sort((a, b) => a.strength - b.strength))).catch(() => setWords([]));
    langApi.path(courseId).then((p) => setLang(p.course.targetLang)).catch(() => undefined);
  }, [courseId]);
  return (
    <LangShell title={L.words} back={`/${locale}/languages/${courseId}`} narrow>
        {!words ? <div className="flex justify-center py-20"><Loader size="large" /></div>
          : !words.length ? <Empty art="chat" title={L.noWords} /> : (
            <ul className="divide-y divide-line">
              {words.map((w, i) => (
                <li key={i} className="py-3 flex items-center gap-4">
                  <button aria-label="Play" onClick={() => speak(w.word, lang)} className="h-10 w-10 rounded-full bg-surface-hover hover:bg-line text-ink flex items-center justify-center shrink-0"><Volume2 className="w-4 h-4" /></button>
                  <div className="flex-1 min-w-0">
                    <p className="text-[16px] font-semibold">{w.word}{w.romanization ? <span className="text-[13px] text-ink-muted font-normal"> · {w.romanization}</span> : null}</p>
                    <p className="text-[14px] text-ink-muted">{w.meaning}</p>
                  </div>
                  <div className="w-24" title={`${L.strength} ${w.strength}/5`}>
                    <div className="h-2 rounded-full bg-line overflow-hidden"><div className="h-full rounded-full bg-ink" style={{ width: `${Math.min(5, Math.max(0, w.strength)) * 20}%` }} /></div>
                  </div>
                </li>
              ))}
            </ul>
          )}
    </LangShell>
  );
}
