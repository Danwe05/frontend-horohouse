'use client';

// A thin line at the top while the next page loads, so a click never looks ignored. It starts at
// once on a link, or when Next asks for a page (router.push), and ends when the page is there.
import { useEffect, useState } from 'react';

export function NavProgress() {
  const [state, setState] = useState<'off' | 'on' | 'done'>('off');


  useEffect(() => {
    let begin: ReturnType<typeof setTimeout>, end: ReturnType<typeof setTimeout>, giveUp: ReturnType<typeof setTimeout>;
    let running = false, visit = false, pending = 0;
    const start = () => {
      clearTimeout(end); clearTimeout(giveUp);
      giveUp = setTimeout(done, 15_000);
      if (running) return;
      running = true;
      // Pages that open right away don't flash a line
      begin = setTimeout(() => setState('on'), 80);
    };
    const done = () => {
      if (!running) return;
      running = false;
      visit = false;
      clearTimeout(begin); clearTimeout(giveUp);
      setState((s) => (s === 'on' ? 'done' : 'off'));
      end = setTimeout(() => setState('off'), 350);
    };


    const click = (e: MouseEvent) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element)?.closest?.('a');
      // A heart or an arrow on a card isn't a visit
      const b = (e.target as Element)?.closest?.('button, [role="button"]');
      if (b && a?.contains(b)) return;
      if (!a?.href || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      const to = new URL(a.href, location.href);
      if (to.origin !== location.origin || (to.pathname === location.pathname && to.search === location.search)) return;
      start();
      // Nothing followed (the link did something else): don't leave the line hanging
      setTimeout(() => { if (!pending && !visit) done(); }, 2500);
    };

    // The address changes when the new page is shown; if its content is still coming, wait for it
    let here = location.pathname + location.search;
    const watch = setInterval(() => {
      const now = location.pathname + location.search;
      if (now === here) return;
      here = now;
      visit = false;
      done();
    }, 60);
    document.addEventListener('click', click, true);

    const original = window.fetch;
    const wrapped: typeof fetch = (input, init) => {
      const h = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
      if (!h.has('rsc') || h.has('next-router-prefetch') || h.has('next-router-segment-prefetch')) return original(input, init);
      // Asking for the page we are on is a quiet refresh, not a visit
      const to = new URL(input instanceof Request ? input.url : String(input), location.href);
      to.searchParams.delete('_rsc');
      if (to.pathname === location.pathname && to.searchParams.toString() === new URLSearchParams(location.search).toString()) return original(input, init);
      pending++;
      visit = true;
      start();
      // The answer is only half the way: the line ends when the page is shown (see watch)
      const over = () => { pending--; };
      const answer = original(input, init);
      answer.then(over, over);
      return answer;
    };
    window.fetch = wrapped;
    return () => {
      document.removeEventListener('click', click, true);
      clearInterval(watch);
      [begin, end, giveUp].forEach(clearTimeout);
      if (window.fetch === wrapped) window.fetch = original;
    };
  }, []);

  if (state === 'off') return null;
  return (
    <div role="progressbar" aria-label="Loading" className="pointer-events-none fixed inset-x-0 top-0 z-[10000] h-[3px]">
      <div className={state === 'done' ? 'h-full w-full bg-ink opacity-0 transition-opacity duration-300' : 'hh-bar h-full bg-ink'} />
    </div>
  );
}
