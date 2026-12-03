'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle } from 'lucide-react';
import 'leaflet/dist/leaflet.css';
import { Mother } from '../data';

interface MotherMapViewProps {
  mothers: Mother[];
  height?: string;
}

const DEFAULT_CENTER: [number, number] = [12.9141, 77.6101];

function riskColor(risk: Mother['riskLevel']) {
  if (risk === 'red') return '#EF4444';
  if (risk === 'yellow') return '#F59E0B';
  return '#10B981';
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function MotherMapView({ mothers, height = '340px' }: MotherMapViewProps) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const layerGroupRef = useRef<import('leaflet').LayerGroup | null>(null);

  const [villageFilter, setVillageFilter] = useState<string>('all');

  const villages = useMemo(() => {
    const set = new Set<string>();
    for (const m of mothers) {
      if (m.village) set.add(m.village);
    }
    return Array.from(set).sort();
  }, [mothers]);

  const mappedMothers = useMemo(() => {
    return mothers.filter(
      (m) =>
        m.latitude != null &&
        m.longitude != null &&
        !isNaN(Number(m.latitude)) &&
        !isNaN(Number(m.longitude)) &&
        (villageFilter === 'all' || m.village === villageFilter)
    );
  }, [mothers, villageFilter]);

  // Initialize Leaflet map once on mount
  useEffect(() => {
    let active = true;
    (async () => {
      if (!containerRef.current || mapRef.current) return;
      const L = (await import('leaflet')).default;
      if (!active || !containerRef.current) return;

      const map = L.map(containerRef.current, {
        center: DEFAULT_CENTER,
        zoom: 11,
        zoomControl: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      const group = L.layerGroup().addTo(map);
      mapRef.current = map;
      layerGroupRef.current = group;
    })();

    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
      }
    };
  }, []);

  // Sync markers dynamically whenever mappedMothers changes
  useEffect(() => {
    let active = true;
    (async () => {
      const L = (await import('leaflet')).default;
      if (!active || !mapRef.current || !layerGroupRef.current) return;

      const group = layerGroupRef.current;
      const map = mapRef.current;
      group.clearLayers();

      if (mappedMothers.length === 0) {
        map.setView(DEFAULT_CENTER, 10);
        return;
      }

      const bounds: [number, number][] = [];

      for (const mother of mappedMothers) {
        const lat = Number(mother.latitude);
        const lng = Number(mother.longitude);
        bounds.push([lat, lng]);

        const color = riskColor(mother.riskLevel);
        const marker = L.circleMarker([lat, lng], {
          radius: mother.riskLevel === 'red' ? 10 : 8,
          fillColor: color,
          color: '#FFFFFF',
          weight: 2.5,
          opacity: 1,
          fillOpacity: 0.95,
        });

        const riskLabel =
          mother.riskLevel === 'red'
            ? 'High Risk'
            : mother.riskLevel === 'yellow'
            ? 'Moderate'
            : 'Normal';

        const popupEl = document.createElement('div');
        popupEl.style.minWidth = '195px';
        popupEl.style.fontFamily = 'inherit';
        popupEl.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
            <strong style="font-size:13px;color:#2A1525;">${escapeHtml(mother.name)}</strong>
            <span style="font-size:10px;padding:2px 7px;border-radius:999px;font-weight:700;background:${color}22;color:${color};text-transform:uppercase;">
              ${riskLabel}
            </span>
          </div>
          <div style="font-size:11px;color:#555;margin-bottom:4px;">
            Week ${mother.week} &bull; ${escapeHtml(mother.village || 'Area N/A')}
          </div>
          ${
            mother.address
              ? `<div style="font-size:11px;color:#777;margin-bottom:6px;">${escapeHtml(mother.address)}</div>`
              : ''
          }
          <div style="font-size:11px;font-family:monospace;background:#f7f3f2;padding:4px 6px;border-radius:6px;margin-bottom:6px;display:flex;justify-content:space-between;">
            <span>BP: ${escapeHtml(mother.bp || '120/80')}</span>
            <span>Hb: ${mother.hbLevel} g/dL</span>
          </div>
          <button type="button" data-open-mother="${escapeHtml(mother.id)}"
            style="background:none;border:none;padding:0;color:#C8877A;font-weight:700;font-size:11px;cursor:pointer;text-decoration:underline;">
            Open Mother Profile &rarr;
          </button>
        `;

        const btn = popupEl.querySelector('[data-open-mother]');
        if (btn) {
          btn.addEventListener('click', () => {
            router.push(`/asha/mothers?select=${mother.id}`);
          });
        }

        marker.bindPopup(popupEl);
        marker.addTo(group);
      }

      if (bounds.length === 1) {
        map.setView(bounds[0], 13);
      } else {
        map.fitBounds(bounds, { padding: [30, 30], maxZoom: 13 });
      }
    })();

    return () => {
      active = false;
    };
  }, [mappedMothers, router]);

  return (
    <div className="space-y-2.5">
      {/* Village Filter Pills */}
      {villages.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setVillageFilter('all')}
            className={`px-2.5 py-1 rounded-full text-[10px] font-semibold transition-all cursor-pointer ${
              villageFilter === 'all'
                ? 'bg-[#C8877A] text-white'
                : 'bg-white/10 text-white/70 hover:bg-white/20'
            }`}
          >
            All Areas ({mothers.filter((m) => m.latitude != null).length})
          </button>
          {villages.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setVillageFilter(v)}
              className={`px-2.5 py-1 rounded-full text-[10px] font-semibold transition-all cursor-pointer ${
                villageFilter === v
                  ? 'bg-[#C8877A] text-white'
                  : 'bg-white/10 text-white/70 hover:bg-white/20'
              }`}
            >
              {v}
            </button>
          ))}
        </div>
      )}

      {/* OpenStreetMap + Leaflet Map */}
      <div
        ref={containerRef}
        className="rounded-2xl overflow-hidden border border-white/10 z-0"
        style={{ height, width: '100%' }}
      />

      {mappedMothers.length === 0 && (
        <div className="flex items-center gap-1.5 text-[11px] text-amber-300">
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>No mothers with saved GPS coordinates in this filter.</span>
        </div>
      )}
    </div>
  );
}
