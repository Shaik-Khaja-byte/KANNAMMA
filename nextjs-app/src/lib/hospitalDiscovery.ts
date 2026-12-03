import { query, execute } from '@/lib/mysql';
import { RowDataPacket } from 'mysql2';

export interface DiscoveredHospital {
  hospital_name: string;
  address: string;
  facility_type: string;
  latitude: number;
  longitude: number;
  distance_km: number;
  source: 'overpass' | 'nominatim' | 'registry';
  matched_doctor_id: number | null;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

const EXCLUDED_KEYWORDS = [
  'pharmacy',
  'chemist',
  'medical store',
  'medicals',
  'drug',
  'dental',
  'dentist',
  'eye ',
  'netralaya',
  'optical',
  'vision',
  'veterinary',
  'vet ',
  'animal',
  'physiotherapy',
  'physio',
  'diagnostic',
  'pathology',
  'scan centre',
  'blood bank',
  'ayurvedic',
  'homeopathy',
];

const MATERNITY_KEYWORDS = [
  'maternity',
  'gynec',
  'gynaec',
  'obstetric',
  'obgyn',
  'women',
  'mother',
  'child',
  'nursing home',
  'prasooti',
  'mahila',
];

function isExcludedName(text: string): boolean {
  const lower = text.toLowerCase();
  return EXCLUDED_KEYWORDS.some((kw) => lower.includes(kw));
}

function isMaternityPriority(text: string): boolean {
  const lower = text.toLowerCase();
  return MATERNITY_KEYWORDS.some((kw) => lower.includes(kw));
}

interface NominatimSearchItem {
  name?: string;
  display_name?: string;
  lat: string;
  lon: string;
  category?: string;
  class?: string;
  type?: string;
}

async function queryNominatimSearch(
  lat: number,
  lng: number,
  radiusKm: number
): Promise<DiscoveredHospital[]> {
  // Approximate degree delta (~1 deg lat = 111 km)
  const dLat = radiusKm / 111;
  const dLng = radiusKm / (111 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));
  const viewbox = `${(lng - dLng).toFixed(5)},${(lat + dLat).toFixed(5)},${(lng + dLng).toFixed(5)},${(lat - dLat).toFixed(5)}`;

  const searchTerms = ['maternity hospital', 'gynecology hospital', 'nursing home', 'hospital'];
  const allResults: DiscoveredHospital[] = [];
  const seen = new Set<string>();

  for (const term of searchTerms) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
        term
      )}&viewbox=${viewbox}&bounded=1&addressdetails=1&limit=10`;
      const resp = await fetch(url, {
        headers: { 'User-Agent': 'KannammaMaternalHealth/1.0' },
        signal: controller.signal,
      });
      if (!resp.ok) continue;
      const items: NominatimSearchItem[] = await resp.json();

      for (const item of items) {
        const rawName = (item.name || item.display_name?.split(',')[0] || '').trim();
        if (!rawName || rawName.length < 3) continue;
        if (isExcludedName(`${rawName} ${item.type || ''}`)) continue;

        const elLat = parseFloat(item.lat);
        const elLng = parseFloat(item.lon);
        if (isNaN(elLat) || isNaN(elLng)) continue;

        const dist = haversineKm(lat, lng, elLat, elLng);
        if (dist > radiusKm + 1.5) continue;

        const key = rawName.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);

        const isMat = isMaternityPriority(`${rawName} ${term}`);
        allResults.push({
          hospital_name: rawName,
          address: item.display_name || `${lat.toFixed(4)}, ${lng.toFixed(4)} area`,
          facility_type: isMat
            ? 'Maternity / Nursing Home (OpenStreetMap)'
            : 'Hospital / Referral Center (OpenStreetMap)',
          latitude: Number(elLat.toFixed(6)),
          longitude: Number(elLng.toFixed(6)),
          distance_km: dist,
          source: 'nominatim',
          matched_doctor_id: null,
        });
      }
    } catch {
      // Continue remaining search terms
    } finally {
      clearTimeout(timer);
    }
  }

  // Sort: maternity/nursing home priority first if within reasonable distance, then closest distance
  return allResults.sort((a, b) => {
    const aMat = isMaternityPriority(a.hospital_name) ? 0 : 1;
    const bMat = isMaternityPriority(b.hospital_name) ? 0 : 1;
    if (aMat !== bMat && Math.abs(a.distance_km - b.distance_km) <= 2.0) {
      return aMat - bMat;
    }
    return a.distance_km - b.distance_km;
  });
}

async function queryOverpass(lat: number, lng: number, radiusMeters: number): Promise<DiscoveredHospital[]> {
  const overpassQuery = `
    [out:json][timeout:8];
    (
      node["amenity"="hospital"](around:${radiusMeters},${lat},${lng});
      way["amenity"="hospital"](around:${radiusMeters},${lat},${lng});
      node["healthcare"="hospital"](around:${radiusMeters},${lat},${lng});
      way["healthcare"="hospital"](around:${radiusMeters},${lat},${lng});
      node["name"~"maternity|gynec|gynaec|women|mother|nursing home|obstetric",i]["amenity"~"hospital|clinic"](around:${radiusMeters},${lat},${lng});
    );
    out center 25;
  `;

  const mirrors = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
  ];

  for (const endpoint of mirrors) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'KannammaMaternalHealth/1.0',
        },
        body: `data=${encodeURIComponent(overpassQuery)}`,
        signal: controller.signal,
      });
      if (!resp.ok) continue;
      const data = await resp.json();
      const elements = Array.isArray(data?.elements) ? data.elements : [];

      const seen = new Set<string>();
      const results: DiscoveredHospital[] = [];

      for (const el of elements) {
        const tags: Record<string, string> = el.tags || {};
        const name = (tags.name || tags['name:en'] || '').trim();
        if (!name || name.length < 3) continue;
        if (isExcludedName(`${name} ${tags.healthcare || ''} ${tags['healthcare:speciality'] || ''}`)) {
          continue;
        }

        const elLat = el.lat ?? el.center?.lat;
        const elLng = el.lon ?? el.center?.lon;
        if (typeof elLat !== 'number' || typeof elLng !== 'number') continue;

        const key = name.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);

        const addrParts = [
          tags['addr:housenumber'],
          tags['addr:street'],
          tags['addr:suburb'] || tags['addr:neighbourhood'],
          tags['addr:city'] || tags['addr:town'] || tags['addr:village'],
        ].filter(Boolean);

        const isMat = isMaternityPriority(`${name} ${tags['healthcare:speciality'] || ''}`);
        results.push({
          hospital_name: name,
          address: tags['addr:full'] || addrParts.join(', ') || `${lat.toFixed(4)}, ${lng.toFixed(4)} area`,
          facility_type: isMat ? 'Maternity & Gynecology Care (OSM)' : 'Hospital / Referral Center (OSM)',
          latitude: Number(elLat.toFixed(6)),
          longitude: Number(elLng.toFixed(6)),
          distance_km: haversineKm(lat, lng, elLat, elLng),
          source: 'overpass',
          matched_doctor_id: null,
        });
      }

      if (results.length > 0) {
        return results.sort((a, b) => a.distance_km - b.distance_km);
      }
    } catch {
      // Try next mirror
    } finally {
      clearTimeout(timer);
    }
  }

  return [];
}

export async function discoverAndStoreNearbyHospitals(
  motherId: number,
  lat: number,
  lng: number
): Promise<DiscoveredHospital[]> {
  // 1. Discover REAL local hospitals around (lat, lng) within 5 km via Nominatim + Overpass
  const [nom5, osm5] = await Promise.all([
    queryNominatimSearch(lat, lng, 5),
    queryOverpass(lat, lng, 5000),
  ]);

  let discovered: DiscoveredHospital[] = [];
  const seen = new Set<string>();
  for (const h of [...nom5, ...osm5].sort((a, b) => a.distance_km - b.distance_km)) {
    const k = h.hospital_name.toLowerCase();
    if (!seen.has(k)) {
      seen.add(k);
      discovered.push(h);
    }
  }

  // Expand radius once for rural areas (up to 12 km) only if fewer than 4 real results found within 5 km
  if (discovered.length < 4) {
    const [nom12, osm12] = await Promise.all([
      queryNominatimSearch(lat, lng, 12),
      queryOverpass(lat, lng, 12000),
    ]);
    for (const h of [...nom12, ...osm12].sort((a, b) => a.distance_km - b.distance_km)) {
      const k = h.hospital_name.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        discovered.push(h);
      }
    }
  }

  // Re-sort so maternity hospitals / nursing homes nearby appear at the top, strictly real local facilities
  discovered.sort((a, b) => {
    const aMat = isMaternityPriority(a.hospital_name) ? 0 : 1;
    const bMat = isMaternityPriority(b.hospital_name) ? 0 : 1;
    if (aMat !== bMat && Math.abs(a.distance_km - b.distance_km) <= 2.5) {
      return aMat - bMat;
    }
    return a.distance_km - b.distance_km;
  });

  // 2. Match discovered local hospitals ONLY against doctors genuinely in the same region (within 30 km)
  const doctorRows = await query<RowDataPacket[]>(
    `SELECT id, name, gender, specialization, hospital_name, hospital_address, latitude, longitude
     FROM doctors
     ORDER BY FIELD(gender, 'female', 'other', 'male'), id ASC`
  );

  for (const hosp of discovered) {
    const hName = hosp.hospital_name.toLowerCase();
    const matchingDoc = doctorRows.find((d) => {
      const dHosp = String(d.hospital_name || '').toLowerCase();
      const sameName = dHosp === hName || (dHosp.length > 5 && hName.includes(dHosp.split(' ')[0]));
      if (!sameName) return false;
      if (d.latitude != null && d.longitude != null) {
        return haversineKm(hosp.latitude, hosp.longitude, Number(d.latitude), Number(d.longitude)) <= 30;
      }
      return true;
    });
    if (matchingDoc) {
      hosp.matched_doctor_id = Number(matchingDoc.id);
    }
  }

  // Only include nearby partner registry hospitals if they are ACTUALLY within 25 km of the mother (never 250km away!)
  if (discovered.length < 5) {
    const nearbyRegistry: DiscoveredHospital[] = [];
    for (const d of doctorRows) {
      if (d.latitude == null || d.longitude == null) continue;
      const dist = haversineKm(lat, lng, Number(d.latitude), Number(d.longitude));
      if (dist <= 25) {
        const hName = String(d.hospital_name);
        if (!seen.has(hName.toLowerCase())) {
          seen.add(hName.toLowerCase());
          nearbyRegistry.push({
            hospital_name: hName,
            address: String(d.hospital_address || ''),
            facility_type: 'Maternity & Gynecology Care (Partner Hospital)',
            latitude: Number(d.latitude),
            longitude: Number(d.longitude),
            distance_km: dist,
            source: 'registry',
            matched_doctor_id: Number(d.id),
          });
        }
      }
    }
    discovered = [...discovered, ...nearbyRegistry].sort((a, b) => a.distance_km - b.distance_km);
  }

  const finalHospitals = discovered.slice(0, 5);

  // Persist to mother_nearby_hospitals cleanly
  await execute('DELETE FROM mother_nearby_hospitals WHERE mother_id = ?', [motherId]);
  for (const h of finalHospitals) {
    await execute(
      `INSERT INTO mother_nearby_hospitals (
        mother_id, hospital_name, address, facility_type, latitude, longitude,
        distance_km, source, matched_doctor_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        motherId,
        h.hospital_name,
        h.address,
        h.facility_type,
        h.latitude,
        h.longitude,
        h.distance_km,
        h.source,
        h.matched_doctor_id,
      ]
    );
  }

  return finalHospitals;
}
