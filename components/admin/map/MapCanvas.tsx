'use client';

// The map itself: bubbles that count the listings of a place, and one pin per listing once close
// enough. Filters, lists and actions are in ListingsMap.
import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { ArtIcon } from '@/components/brand/ArtIcon';
import { Loader } from '@/components/brand/Loader';
import { useAppText } from '@/lib/app-text';
import { inCameroon } from '@/lib/geocode';
import type { Placed } from '@/lib/admin-map';
import { DOT, KIND_ART } from './look';

// See MapView: the map's worker is served from this site
if (typeof window !== 'undefined' && maplibregl.getVersion() === '6.18.0') maplibregl.setWorkerUrl('/maplibre/maplibre-gl-worker-6.18.0.mjs');

export type View = 'map' | 'satellite' | 'heat';
export type Spot = { lat: number; lng: number };
export type Box = { w: number; s: number; e: number; n: number };
const MAX = 19;
const styleOf = (v: View) => `https://api.maptiler.com/maps/${v === 'satellite' ? 'hybrid-v4' : 'streets-v4'}/style.json?key=${process.env.NEXT_PUBLIC_MAPTILER_API_KEY}`;

interface Props {
  pins: Placed[];
  /** Changes with each filter: the map then frames its listings */
  frame: string;
  picked: string | null; onPick: (id: string | null) => void;
  /** Several listings on the very same spot */
  onSame: (ids: string[]) => void;
  onBox: (b: Box) => void;
  view: View; full: boolean;
  /** Bring this place in view */
  go: (Spot & { n: number; zoom?: number }) | null;
  /** The pin being placed by hand */
  moving: boolean; spot: Spot | null; onSpot: (s: Spot) => void;
}

export default function MapCanvas(props: Props) {
  const { pins, frame, picked, view, full, go, moving, spot } = props;
  const { lang } = useAppText();
  const box = useRef<HTMLDivElement>(null);
  const icons = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const shown = useRef(new Map<string, maplibregl.Marker>());
  const hand = useRef<maplibregl.Marker | null>(null);
  const turn = useRef(0);
  const now = useRef(props);
  now.current = props;
  const [ready, setReady] = useState(0); // counts styles loaded: the layers are put back after each
  const [failed, setFailed] = useState(false);
  const styled = useRef<'map' | 'satellite'>(view === 'satellite' ? 'satellite' : 'map');

  useEffect(() => {
    if (!box.current || !process.env.NEXT_PUBLIC_MAPTILER_API_KEY) { setFailed(true); return; }
    let m: maplibregl.Map;
    try {
      m = new maplibregl.Map({ container: box.current, style: styleOf(now.current.view), center: [12.35, 5.7], zoom: 5, maxZoom: MAX, attributionControl: { compact: true }, cooperativeGestures: true });
    } catch { setFailed(true); return; }
    map.current = m;
    const all = shown.current;
    m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    m.on('style.load', () => setReady((n) => n + 1));
    m.on('click', (e) => { if (now.current.moving) now.current.onSpot({ lat: e.lngLat.lat, lng: e.lngLat.lng }); else now.current.onPick(null); });
    const tell = () => { const b = m.getBounds(); now.current.onBox({ w: b.getWest(), s: b.getSouth(), e: b.getEast(), n: b.getNorth() }); };
    m.on('moveend', tell);
    m.once('load', tell);

    const bubble = (id: number, count: number, wait: number, at: [number, number]) => {
      const b = document.createElement('button');
      const size = count < 10 ? 42 : count < 50 ? 52 : 62;
      b.type = 'button';
      b.className = 'relative flex cursor-pointer items-center justify-center rounded-full border-[3px] border-white bg-ink font-sans text-[15px] font-bold text-white shadow-float transition-colors hover:bg-black';
      b.style.width = b.style.height = `${size}px`;
      b.textContent = String(count);
      const fr = lang === 'fr';
      b.setAttribute('aria-label', `${count} ${fr ? 'annonces' : 'listings'}${wait ? `, ${wait} ${fr ? 'à examiner' : 'to review'}` : ''}`);
      if (wait) {
        const w = document.createElement('span');
        w.className = 'absolute -right-1.5 -top-1.5 flex h-[22px] min-w-[22px] items-center justify-center rounded-full border-2 border-white px-1 text-[11px] font-bold text-white';
        w.style.background = DOT.pending; w.textContent = String(wait);
        b.append(w);
      }
      b.addEventListener('click', async (e) => {
        e.stopPropagation();
        if (now.current.moving) return;
        const src = m.getSource('pins') as maplibregl.GeoJSONSource | undefined;
        if (!src) return;
        try {
          const zoom = await src.getClusterExpansionZoom(id);
          if (zoom <= MAX) { m.easeTo({ center: at, zoom: zoom + 0.3, duration: 500 }); return; }
          now.current.onSame((await src.getClusterLeaves(id, 200, 0)).map((f) => String(f.properties?.id)));
        } catch { /* the bubble changed meanwhile */ }
      });
      return b;
    };
    const pin = (p: Record<string, any>) => {
      const b = document.createElement('button');
      b.type = 'button'; b.title = p.title; b.setAttribute('aria-label', p.title);
      b.className = 'relative flex h-[42px] w-[42px] cursor-pointer items-center justify-center rounded-full border border-black/10 bg-white shadow-card';
      const art = icons.current?.querySelector(`[data-kind="${p.kind}"] svg`)?.cloneNode(true);
      const dot = document.createElement('span');
      dot.className = 'absolute -bottom-0.5 -right-0.5 h-[14px] w-[14px] rounded-full border-2 border-white';
      dot.style.background = DOT[p.state as keyof typeof DOT];
      b.append(...(art ? [art] : []), dot);
      b.addEventListener('click', (e) => { e.stopPropagation(); if (!now.current.moving) now.current.onPick(p.id); });
      return b;
    };
    const draw = () => {
      if (!m.getSource('pins')) return;
      const want = new Set<string>();
      if (now.current.view !== 'heat') {
        for (const f of m.querySourceFeatures('pins')) {
          const p = f.properties as Record<string, any>;
          if (p.turn !== turn.current) continue; // from before the last filter
          const key = p.cluster ? `c${turn.current}-${p.cluster_id}` : p.id;
          if (want.has(key)) continue;
          want.add(key);
          if (all.has(key)) continue;
          const at = (f.geometry as any).coordinates as [number, number];
          const el = document.createElement('div');
          el.append(p.cluster ? bubble(p.cluster_id, p.point_count, p.wait, at) : pin(p));
          if (p.id && p.id === now.current.picked) el.style.zIndex = '3';
          all.set(key, new maplibregl.Marker({ element: el }).setLngLat(at).addTo(m));
          if (p.id && p.id === now.current.picked) light(all.get(key)!, true);
        }
        if (!want.size && now.current.pins.length && !m.isSourceLoaded('pins')) return; // still counting: keep what is shown
      }
      all.forEach((v, key) => { if (!want.has(key)) { v.remove(); all.delete(key); } });
    };
    m.on('render', draw);
    return () => { all.clear(); hand.current = null; m.remove(); map.current = null; };
  }, [lang]);

  // The listings, put back after each change of style
  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    turn.current += 1;
    const data: any = { type: 'FeatureCollection', features: pins.map((p) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [p.lng, p.lat] }, properties: { id: p.id, title: p.title, kind: p.kind, state: p.state, wait: p.state === 'pending' ? 1 : 0, turn: turn.current } })) };
    shown.current.forEach((v) => v.remove()); shown.current.clear();
    const src = m.getSource('pins') as maplibregl.GeoJSONSource | undefined;
    if (src) { src.setData(data); (m.getSource('all') as maplibregl.GeoJSONSource).setData(data); return; }
    m.addSource('pins', { type: 'geojson', data, cluster: true, clusterRadius: 56, clusterMaxZoom: MAX, maxzoom: MAX + 1, clusterProperties: { wait: ['+', ['get', 'wait']], turn: ['max', ['get', 'turn']] } });
    // Drawn by nobody: it only makes the map work out the bubbles, which are buttons on the page
    m.addLayer({ id: 'pins', type: 'circle', source: 'pins', paint: { 'circle-radius': 1, 'circle-opacity': 0 } });
    m.addSource('all', { type: 'geojson', data });
    m.addLayer({
      id: 'heat', type: 'heatmap', source: 'all', layout: { visibility: now.current.view === 'heat' ? 'visible' : 'none' },
      paint: {
        'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 4, 22, 12, 44, 18, 70], 'heatmap-opacity': 0.8,
        'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(255,214,150,0)', 0.2, '#FFE2AE', 0.45, '#FFB75E', 0.7, '#F07B3F', 1, '#B3261E'],
      },
    });
  }, [pins, ready]);

  useEffect(() => {
    const m = map.current;
    if (!m || !ready) return;
    const want = view === 'satellite' ? 'satellite' : 'map';
    if (want !== styled.current) { styled.current = want; m.setStyle(styleOf(view), { diff: false }); return; }
    if (m.getLayer('heat')) m.setLayoutProperty('heat', 'visibility', view === 'heat' ? 'visible' : 'none');
    m.triggerRepaint();
  }, [view, ready]);

  // Frame what a filter found. A listing abroad doesn't zoom everything out.
  const drawn = ready > 0;
  useEffect(() => {
    const m = map.current;
    const l = now.current.pins;
    if (!m || !drawn || !l.length) return;
    const home = l.filter((p) => inCameroon(p.lat, p.lng));
    const b = new maplibregl.LngLatBounds();
    (home.length ? home : l).forEach((p) => b.extend([p.lng, p.lat]));
    m.fitBounds(b, { padding: { top: 70, bottom: 80, left: 60, right: 60 }, maxZoom: 14, duration: 600 });
  }, [frame, drawn]);

  useEffect(() => { if (go && map.current) map.current.easeTo({ center: [go.lng, go.lat], zoom: go.zoom ?? Math.max(map.current.getZoom(), 16), duration: 700 }); }, [go]);

  useEffect(() => { shown.current.forEach((v, key) => light(v, key === picked)); }, [picked]);

  // On the page, one finger scrolls the page; full screen, it moves the map
  useEffect(() => { const g = map.current?.cooperativeGestures; if (full) g?.disable(); else g?.enable(); }, [full, drawn]);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (!moving || !spot) { hand.current?.remove(); hand.current = null; return; }
    if (hand.current) { hand.current.setLngLat([spot.lng, spot.lat]); return; }
    const el = document.createElement('div');
    el.style.cssText = 'width:30px;height:30px;border-radius:50%;background:#222;border:7px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,.45);cursor:grab;z-index:5';
    const h = new maplibregl.Marker({ element: el, draggable: true }).setLngLat([spot.lng, spot.lat]).addTo(m);
    h.on('dragend', () => { const at = h.getLngLat(); now.current.onSpot({ lat: at.lat, lng: at.lng }); });
    hand.current = h;
  }, [moving, spot]);

  return (
    <div className="absolute inset-0 bg-surface-hover">
      {/* The pins are drawn outside React: they copy these */}
      <div ref={icons} hidden>{Object.entries(KIND_ART).map(([k, name]) => <span key={k} data-kind={k}><ArtIcon name={name} size={30} /></span>)}</div>
      <div ref={box} role="region" aria-label={lang === 'fr' ? 'Carte des annonces' : 'Map of listings'} className={moving ? 'h-full w-full [&_.maplibregl-canvas]:cursor-crosshair [&_.maplibregl-marker>button]:opacity-30' : 'h-full w-full'} />
      {!ready && <div className="absolute inset-0 flex items-center justify-center text-[14px] text-ink-muted">{failed ? (lang === 'fr' ? 'La carte n’est pas disponible.' : 'The map isn’t available.') : <Loader size="large" />}</div>}
    </div>
  );
}

function light(v: maplibregl.Marker, on: boolean) {
  const el = v.getElement(); const b = el.firstElementChild as HTMLElement | null;
  el.style.zIndex = on ? '3' : '';
  if (b) b.style.boxShadow = on ? '0 0 0 3px #222, 0 6px 20px rgba(0,0,0,.3)' : '';
}
