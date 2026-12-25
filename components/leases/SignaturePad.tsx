'use client';

// Sign with a finger or the mouse. Gives a PNG the server keeps on the lease.
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { useAppText } from '@/lib/app-text';

export interface SignatureHandle { toDataUrl: () => string | null }

export const SignaturePad = forwardRef<SignatureHandle, { onChange: (hasInk: boolean) => void }>(function SignaturePad({ onChange }, ref) {
  const { t } = useAppText();
  const canvas = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [ink, setInk] = useState(false);

  // As many dots as the box is wide, at most two per point: the server takes 100,000 characters
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const r = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(c.clientWidth * r);
    c.height = Math.round(c.clientHeight * r);
    const g = c.getContext('2d');
    if (g) { g.scale(r, r); g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#222222'; }
  }, []);
  useImperativeHandle(ref, () => ({ toDataUrl: () => (ink ? canvas.current?.toDataURL('image/png') ?? null : null) }), [ink]);

  const at = (e: React.PointerEvent) => { const b = canvas.current!.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
  const line = (to: { x: number; y: number }) => {
    const g = canvas.current?.getContext('2d');
    if (!g || !last.current) return;
    g.beginPath(); g.moveTo(last.current.x, last.current.y); g.lineTo(to.x, to.y); g.stroke();
    last.current = to;
  };
  const clear = () => {
    const c = canvas.current;
    const g = c?.getContext('2d');
    if (c && g) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.restore(); }
    setInk(false); onChange(false);
  };

  return (
    <div>
      <div className="relative h-[210px] overflow-hidden rounded-[20px] border border-field bg-surface-alt">
        {!ink && <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-[17px] text-ink-faint">{t('leases.sign_here')}</span>}
        <span className="pointer-events-none absolute inset-x-6 bottom-12 border-b border-line-strong" />
        <canvas ref={canvas} role="img" aria-label={t('leases.sign_here')} className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); const p = at(e); last.current = p; line({ x: p.x + 0.1, y: p.y + 0.1 }); if (!ink) { setInk(true); onChange(true); } }}
          onPointerMove={(e) => { if (last.current) line(at(e)); }} onPointerUp={() => { last.current = null; }} onPointerCancel={() => { last.current = null; }} />
      </div>
      <button type="button" onClick={clear} disabled={!ink} className="ml-auto mt-2 block text-[15px] font-semibold underline underline-offset-4 disabled:opacity-30">{t('leases.sign_clear')}</button>
    </div>
  );
});
