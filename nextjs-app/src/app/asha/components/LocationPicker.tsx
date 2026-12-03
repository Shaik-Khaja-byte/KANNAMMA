'use client';

import React, { useState, useEffect, useRef } from 'react';
import { MapPin, Navigation, Search, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

export interface ResolvedLocation {
  address: string;
  village: string;
  district: string;
  latitude: number | null;
  longitude: number | null;
}

interface LocationPickerProps {
  address: string;
  village: string;
  district: string;
  latitude: number | null;
  longitude: number | null;
  onChange: (loc: ResolvedLocation) => void;
}

interface NominatimResult {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  address?: {
    village?: string;
    hamlet?: string;
    suburb?: string;
    town?: string;
    city?: string;
    state_district?: string;
    county?: string;
  };
}

const DEFAULT_CENTER: [number, number] = [12.9141, 77.6101];

export default function LocationPicker({
  address,
  village,
  district,
  latitude,
  longitude,
  onChange,
}: LocationPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const markerRef = useRef<import('leaflet').Marker | null>(null);

  const [locating, setLocating] = useState(false);
  const [searching, setSearching] = useState(false);
  const [suggestions, setSuggestions] = useState<NominatimResult[]>([]);
  const [geoMessage, setGeoMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const reverseGeocodeLatLng = async (lat: number, lng: number) => {
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1`
      );
      if (resp.ok) {
        const data = await resp.json();
        const addrObj = data.address || {};
        const resolvedVillage =
          addrObj.village ||
          addrObj.hamlet ||
          addrObj.suburb ||
          addrObj.town ||
          addrObj.city ||
          village ||
          '';
        const resolvedDistrict =
          addrObj.state_district || addrObj.county || district || 'Bengaluru Rural';

        onChange({
          address: data.display_name || address,
          village: resolvedVillage,
          district: resolvedDistrict,
          latitude: Number(lat.toFixed(6)),
          longitude: Number(lng.toFixed(6)),
        });
        setGeoMessage({ type: 'ok', text: 'Street/village address resolved from GPS coordinates.' });
        return;
      }
    } catch {
      // Fallback below
    }

    onChange({
      address,
      village,
      district,
      latitude: Number(lat.toFixed(6)),
      longitude: Number(lng.toFixed(6)),
    });
    setGeoMessage({
      type: 'err',
      text: 'Coordinates captured, but address lookup was unreachable. Please type street/village.',
    });
  };

  // Initialize Leaflet map
  useEffect(() => {
    let active = true;
    (async () => {
      if (!containerRef.current || mapRef.current) return;
      const L = (await import('leaflet')).default;
      if (!active || !containerRef.current) return;

      const initialCenter: [number, number] =
        latitude != null && longitude != null ? [latitude, longitude] : DEFAULT_CENTER;

      const map = L.map(containerRef.current, {
        center: initialCenter,
        zoom: latitude != null ? 15 : 11,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 19,
      }).addTo(map);

      map.on('click', (e: import('leaflet').LeafletMouseEvent) => {
        reverseGeocodeLatLng(e.latlng.lat, e.latlng.lng);
      });

      mapRef.current = map;
    })();

    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        markerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update draggable pin when lat/lng changes
  useEffect(() => {
    let active = true;
    (async () => {
      const L = (await import('leaflet')).default;
      if (!active || !mapRef.current) return;
      const map = mapRef.current;

      if (latitude == null || longitude == null) {
        if (markerRef.current) {
          markerRef.current.remove();
          markerRef.current = null;
        }
        return;
      }

      const pinIcon = L.divIcon({
        className: 'kannamma-pin-icon',
        html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:#C8877A;transform:rotate(-45deg);border:3px solid #2A1525;box-shadow:0 3px 8px rgba(0,0,0,0.3);"></div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 28],
      });

      if (!markerRef.current) {
        const m = L.marker([latitude, longitude], { draggable: true, icon: pinIcon }).addTo(map);
        m.on('dragend', () => {
          const pos = m.getLatLng();
          reverseGeocodeLatLng(pos.lat, pos.lng);
        });
        markerRef.current = m;
      } else {
        markerRef.current.setLatLng([latitude, longitude]);
      }

      map.setView([latitude, longitude], Math.max(map.getZoom(), 14));
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latitude, longitude]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGeoMessage({ type: 'err', text: 'Geolocation is not supported by your browser.' });
      return;
    }

    setLocating(true);
    setGeoMessage(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await reverseGeocodeLatLng(pos.coords.latitude, pos.coords.longitude);
        setLocating(false);
      },
      (err) => {
        setLocating(false);
        setGeoMessage({
          type: 'err',
          text: err.message || 'Unable to access GPS location. Please allow location permission.',
        });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSearchAddress = async () => {
    const q = address.trim();
    if (!q) return;
    setSearching(true);
    setGeoMessage(null);
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(q)}&countrycodes=in&addressdetails=1&limit=5`
      );
      if (resp.ok) {
        const results: NominatimResult[] = await resp.json();
        setSuggestions(results);
        if (results.length === 0) {
          setGeoMessage({
            type: 'err',
            text: 'No matching places found. Try entering village + district, or click on the map.',
          });
        }
      }
    } catch {
      setGeoMessage({ type: 'err', text: 'Address search failed. You can click on the map to drop a pin.' });
    } finally {
      setSearching(false);
    }
  };

  const selectSuggestion = (item: NominatimResult) => {
    const addrObj = item.address || {};
    const resolvedVillage =
      addrObj.village || addrObj.hamlet || addrObj.suburb || addrObj.town || addrObj.city || village || '';
    const resolvedDistrict =
      addrObj.state_district || addrObj.county || district || 'Bengaluru Rural';

    onChange({
      address: item.display_name,
      village: resolvedVillage,
      district: resolvedDistrict,
      latitude: Number(parseFloat(item.lat).toFixed(6)),
      longitude: Number(parseFloat(item.lon).toFixed(6)),
    });
    setSuggestions([]);
    setGeoMessage({ type: 'ok', text: 'Location selected and pinned on OpenStreetMap.' });
  };

  return (
    <div className="space-y-3">
      {/* Address Search / Input + Search + Current Location Pin Button */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1 flex gap-1.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#8A7A82] absolute left-3.5 top-3.5 pointer-events-none" />
            <input
              type="text"
              value={address}
              onChange={(e) => {
                setSuggestions([]);
                onChange({ address: e.target.value, village, district, latitude, longitude });
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSearchAddress();
                }
              }}
              placeholder="Search street, hamlet, or village (e.g. Ramapura, Bengaluru)..."
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#C8877A]/20 bg-[#FEFAF8] text-sm focus:outline-none focus:border-[#C8877A]"
            />
          </div>
          <button
            type="button"
            onClick={handleSearchAddress}
            disabled={searching || !address.trim()}
            className="px-3.5 py-3 rounded-xl bg-[#F5E8E6] text-[#2A1525] text-xs font-semibold hover:bg-[#ead4d0] transition-all shrink-0 cursor-pointer disabled:opacity-50"
          >
            {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Find'}
          </button>
        </div>

        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={locating}
          className="px-4 py-3 rounded-xl bg-[#2A1525] text-white text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#3d2136] transition-all shrink-0 cursor-pointer disabled:opacity-60"
        >
          {locating ? (
            <Loader2 className="w-4 h-4 animate-spin text-[#D8A48F]" />
          ) : (
            <Navigation className="w-4 h-4 text-[#D8A48F]" />
          )}
          <span>{locating ? 'Locating...' : 'Use Current Location'}</span>
        </button>
      </div>

      {/* Nominatim Search Suggestions */}
      {suggestions.length > 0 && (
        <div className="bg-white border border-[#C8877A]/25 rounded-2xl shadow-lg divide-y divide-[#C8877A]/10 overflow-hidden">
          {suggestions.map((s) => (
            <button
              key={s.place_id}
              type="button"
              onClick={() => selectSuggestion(s)}
              className="w-full text-left px-3.5 py-2.5 text-xs hover:bg-[#FEFAF8] flex items-start gap-2 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 text-[#C8877A] shrink-0 mt-0.5" />
              <span className="text-[#2A1525]">{s.display_name}</span>
            </button>
          ))}
        </div>
      )}

      {/* Feedback Banner */}
      {geoMessage && (
        <div
          className={`flex items-center gap-2 text-xs px-3 py-2 rounded-xl border ${
            geoMessage.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          {geoMessage.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{geoMessage.text}</span>
        </div>
      )}

      {/* Coordinates Badge */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {latitude != null && longitude != null ? (
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono bg-[#F5E8E6]/60 text-[#2A1525] px-3 py-1 rounded-full border border-[#C8877A]/20">
            <MapPin className="w-3 h-3 text-[#C8877A]" />
            <span>
              Pinned: {latitude.toFixed(5)}, {longitude.toFixed(5)}
            </span>
          </div>
        ) : (
          <span className="text-[11px] text-[#8A7A82]">
            Click anywhere on the map or use Current Location to drop a pin.
          </span>
        )}
      </div>

      {/* Interactive OpenStreetMap */}
      <div
        ref={containerRef}
        className="h-[200px] w-full rounded-2xl overflow-hidden border border-[#C8877A]/20 z-0"
      />
    </div>
  );
}
