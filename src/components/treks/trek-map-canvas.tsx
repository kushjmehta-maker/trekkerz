'use client';

import 'maplibre-gl/dist/maplibre-gl.css';
import { getVersion, LngLatBounds, Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import { useEffect, useRef } from 'react';
import type { Position } from '@/lib/treks/types';

// Served from public/ by scripts/copy-maplibre-worker.mjs; the default URL breaks once bundled.
setWorkerUrl(`/vendor/maplibre/maplibre-gl-worker-${getVersion()}.mjs`);

const PRIMARY = '#2f6b52';

/** A photo or clip from the trek story, drawn as a thumbnail pin. */
export interface MapPin {
  id: string;
  lngLat: [number, number];
  thumb: string;
  label: string;
  approx: boolean;
}

export interface TrekMapCanvasProps {
  styleUrl: string;
  line: Position[] | null;
  start: [number, number] | null;
  pins?: MapPin[];
  activePinId?: string | null;
  onPinClick?: (id: string) => void;
  onError: () => void;
}

export default function TrekMapCanvas({ styleUrl, line, start, pins, activePinId, onPinClick, onError }: TrekMapCanvasProps) {
  const container = useRef<HTMLDivElement>(null);
  const onErrorRef = useRef(onError);
  const onPinClickRef = useRef(onPinClick);
  const pinElements = useRef(new Map<string, HTMLElement>());

  useEffect(() => {
    onErrorRef.current = onError;
    onPinClickRef.current = onPinClick;
  }, [onError, onPinClick]);

  useEffect(() => {
    if (!container.current) return;
    const points = (line ?? []).map((p) => [p[0], p[1]] as [number, number]);
    const bounds = points.length
      ? points.reduce((b, p) => b.extend(p), new LngLatBounds(points[0], points[0]))
      : null;

    const map = new MapLibreMap({
      container: container.current,
      style: styleUrl,
      ...(bounds ? { bounds, fitBoundsOptions: { padding: 40, maxZoom: 14 } } : { center: start ?? [79, 31], zoom: 11 }),
      cooperativeGestures: true,
      attributionControl: { compact: true },
    });
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');

    let loaded = false;
    map.on('load', () => {
      loaded = true;
      if (points.length < 2) return;
      map.addSource('trek-line', {
        type: 'geojson',
        data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: points } },
      });
      map.addLayer({
        id: 'trek-line-casing',
        type: 'line',
        source: 'trek-line',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 7 },
      });
      map.addLayer({
        id: 'trek-line',
        type: 'line',
        source: 'trek-line',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: { 'line-color': PRIMARY, 'line-width': 4 },
      });
    });
    // Only a failure before the style loads leaves the reader with nothing; later tile errors are tolerable.
    map.on('error', () => {
      if (!loaded) onErrorRef.current();
    });
    if (start) new Marker({ color: PRIMARY }).setLngLat(start).addTo(map);

    const elements = pinElements.current;
    for (const pin of pins ?? []) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = `story-pin block size-9 overflow-hidden rounded-full border-2 bg-white bg-cover bg-center shadow-md ${pin.approx ? 'border-dashed border-white/90' : 'border-white'}`;
      el.style.backgroundImage = `url("${pin.thumb}")`;
      el.setAttribute('aria-label', pin.label);
      el.title = pin.label;
      el.addEventListener('click', (event) => {
        event.stopPropagation();
        onPinClickRef.current?.(pin.id);
      });
      elements.set(pin.id, el);
      new Marker({ element: el }).setLngLat(pin.lngLat).addTo(map);
    }

    return () => {
      elements.clear();
      map.remove();
    };
  }, [styleUrl, line, start, pins]);

  useEffect(() => {
    for (const [id, el] of pinElements.current) {
      el.setAttribute('data-active', String(id === activePinId));
      if (id === activePinId) el.setAttribute('aria-current', 'true');
      else el.removeAttribute('aria-current');
    }
  }, [activePinId, pins]);

  // MapLibre's CSS forces position: relative on the map container, so size it from an absolute wrapper.
  return (
    <div className="absolute inset-0">
      <div ref={container} className="h-full w-full" />
    </div>
  );
}
