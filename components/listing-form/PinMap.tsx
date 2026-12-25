'use client';

// A map with one pin: click, or drag the pin, to say where the home is.
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';

if (typeof window !== 'undefined' && maplibregl.getVersion() === '6.18.0') maplibregl.setWorkerUrl('/maplibre/maplibre-gl-worker-6.18.0.mjs');

export default function PinMap({ lat, lng, onMove }: { lat: number | null; lng: number | null; onMove: (lat: number, lng: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const pin = useRef<maplibregl.Marker | null>(null);
  const moved = useRef(onMove);
  useEffect(() => { moved.current = onMove; }, [onMove]);

  useEffect(() => {
    const key = process.env.NEXT_PUBLIC_MAPTILER_API_KEY;
    if (!box.current || !key) return;
    let m: maplibregl.Map;
    try {
      // Yaoundé until there is an address
      m = new maplibregl.Map({ container: box.current, style: `https://api.maptiler.com/maps/streets-v4/style.json?key=${key}`, center: [lng ?? 11.5021, lat ?? 3.848], zoom: lat === null ? 11 : 15, cooperativeGestures: true, attributionControl: { compact: true } });
    } catch { return; }
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    m.on('click', (e) => moved.current(e.lngLat.lat, e.lngLat.lng));
    map.current = m;
    return () => { pin.current = null; map.current = null; m.remove(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const m = map.current;
    if (!m || lat === null || lng === null) return;
    if (!pin.current) {
      const el = document.createElement('div');
      el.style.cssText = 'width:26px;height:26px;border-radius:50%;background:#222;border:6px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,.35);cursor:grab';
      const p = new maplibregl.Marker({ element: el, draggable: true }).setLngLat([lng, lat]).addTo(m);
      p.on('dragend', () => { const at = p.getLngLat(); moved.current(at.lat, at.lng); });
      pin.current = p;
    } else pin.current.setLngLat([lng, lat]);
    m.easeTo({ center: [lng, lat], zoom: Math.max(m.getZoom(), 14), duration: 500 });
  }, [lat, lng]);

  return <div ref={box} className="h-full w-full" />;
}
