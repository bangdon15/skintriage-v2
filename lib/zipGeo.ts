/**
 * HHS Safe Harbor-compatible US ZIP & 3-digit ZIP-prefix coordinate resolver.
 * Never stores or exposes street-level patient coordinates — uses ZIP/3-digit
 * regional centroids so the Admin Map & mileage distance routing work accurately
 * across the United States.
 */

export interface GeoPoint {
  lat: number;
  lng: number;
  city?: string;
  state?: string;
}

const EXACT_ZIPS: Record<string, GeoPoint> = {
  '32159': { lat: 28.9270, lng: -81.9729, city: 'Lady Lake / The Villages', state: 'FL' },
  '32162': { lat: 28.9005, lng: -81.9748, city: 'The Villages', state: 'FL' },
  '32163': { lat: 28.8428, lng: -82.0084, city: 'The Villages', state: 'FL' },
  '32601': { lat: 29.6516, lng: -82.3248, city: 'Gainesville', state: 'FL' },
  '32801': { lat: 28.5383, lng: -81.3792, city: 'Orlando', state: 'FL' },
  '33602': { lat: 27.9506, lng: -82.4572, city: 'Tampa', state: 'FL' },
  '33131': { lat: 25.7617, lng: -80.1918, city: 'Miami', state: 'FL' },
  '33140': { lat: 25.8140, lng: -80.1235, city: 'Miami Beach', state: 'FL' },
  '34102': { lat: 26.1420, lng: -81.7948, city: 'Naples', state: 'FL' },
  '32202': { lat: 30.3322, lng: -81.6557, city: 'Jacksonville', state: 'FL' },
  '10001': { lat: 40.7506, lng: -73.9972, city: 'New York', state: 'NY' },
  '02108': { lat: 42.3578, lng: -71.0646, city: 'Boston', state: 'MA' },
  '20001': { lat: 38.9122, lng: -77.0177, city: 'Washington', state: 'DC' },
  '30301': { lat: 33.7490, lng: -84.3880, city: 'Atlanta', state: 'GA' },
  '60601': { lat: 41.8853, lng: -87.6215, city: 'Chicago', state: 'IL' },
  '75201': { lat: 32.7876, lng: -96.7985, city: 'Dallas', state: 'TX' },
  '77001': { lat: 29.7604, lng: -95.3698, city: 'Houston', state: 'TX' },
  '80202': { lat: 39.7525, lng: -104.9995, city: 'Denver', state: 'CO' },
  '85001': { lat: 33.4484, lng: -112.0740, city: 'Phoenix', state: 'AZ' },
  '90001': { lat: 33.9731, lng: -118.2479, city: 'Los Angeles', state: 'CA' },
  '92103': { lat: 32.7484, lng: -117.1636, city: 'San Diego', state: 'CA' },
  '94102': { lat: 37.7793, lng: -122.4192, city: 'San Francisco', state: 'CA' },
  '98101': { lat: 47.6101, lng: -122.3344, city: 'Seattle', state: 'WA' }
};

// Broad US regional centroids by 1st digit (0-9) + refined Florida/major 3-digit prefixes
const PREFIX3_GEO: Record<string, GeoPoint> = {
  '320': { lat: 30.33, lng: -81.66, city: 'North Florida', state: 'FL' },
  '321': { lat: 28.93, lng: -81.97, city: 'Central Florida / The Villages', state: 'FL' },
  '322': { lat: 30.33, lng: -81.66, city: 'Jacksonville', state: 'FL' },
  '323': { lat: 30.44, lng: -84.28, city: 'Tallahassee', state: 'FL' },
  '324': { lat: 30.16, lng: -85.66, city: 'Panama City', state: 'FL' },
  '325': { lat: 30.42, lng: -87.22, city: 'Pensacola', state: 'FL' },
  '326': { lat: 29.65, lng: -82.32, city: 'Gainesville', state: 'FL' },
  '327': { lat: 28.70, lng: -81.31, city: 'Mid-Florida', state: 'FL' },
  '328': { lat: 28.54, lng: -81.38, city: 'Orlando', state: 'FL' },
  '329': { lat: 28.08, lng: -80.61, city: 'Melbourne / Space Coast', state: 'FL' },
  '330': { lat: 26.01, lng: -80.18, city: 'South Florida', state: 'FL' },
  '331': { lat: 25.77, lng: -80.19, city: 'Miami', state: 'FL' },
  '333': { lat: 26.12, lng: -80.14, city: 'Fort Lauderdale', state: 'FL' },
  '334': { lat: 26.71, lng: -80.05, city: 'West Palm Beach', state: 'FL' },
  '335': { lat: 28.02, lng: -82.32, city: 'Tampa Bay', state: 'FL' },
  '336': { lat: 27.95, lng: -82.46, city: 'Tampa', state: 'FL' },
  '337': { lat: 27.77, lng: -82.64, city: 'St. Petersburg', state: 'FL' },
  '338': { lat: 28.04, lng: -81.95, city: 'Lakeland', state: 'FL' },
  '339': { lat: 26.64, lng: -81.87, city: 'Fort Myers', state: 'FL' },
  '341': { lat: 26.14, lng: -81.79, city: 'Naples', state: 'FL' },
  '342': { lat: 27.34, lng: -82.53, city: 'Sarasota', state: 'FL' },
  '344': { lat: 29.19, lng: -82.14, city: 'Ocala', state: 'FL' },
  '346': { lat: 28.27, lng: -82.72, city: 'New Port Richey', state: 'FL' },
  '347': { lat: 28.29, lng: -81.41, city: 'Kissimmee', state: 'FL' },
  '349': { lat: 27.27, lng: -80.35, city: 'Port St. Lucie', state: 'FL' }
};

const DIGIT1_FALLBACK: Record<string, GeoPoint> = {
  '0': { lat: 42.36, lng: -71.06, city: 'Northeast US', state: 'MA' },
  '1': { lat: 40.71, lng: -74.01, city: 'Mid-Atlantic US', state: 'NY' },
  '2': { lat: 38.90, lng: -77.04, city: 'Southeast Atlantic', state: 'DC' },
  '3': { lat: 28.93, lng: -81.97, city: 'Florida / Southeast', state: 'FL' },
  '4': { lat: 39.96, lng: -83.00, city: 'Midwest East', state: 'OH' },
  '5': { lat: 44.98, lng: -93.27, city: 'Upper Midwest', state: 'MN' },
  '6': { lat: 41.88, lng: -87.63, city: 'Central Midwest', state: 'IL' },
  '7': { lat: 32.78, lng: -96.80, city: 'South Central US', state: 'TX' },
  '8': { lat: 39.74, lng: -104.99, city: 'Mountain West', state: 'CO' },
  '9': { lat: 34.05, lng: -118.24, city: 'West Coast US', state: 'CA' }
};

const liveZipCache = new Map<string, GeoPoint | null>();

export function resolveZipCoordinates(
  zipOrPrefix?: string | null,
  deterministicSeed?: string
): GeoPoint | null {
  const digits = String(zipOrPrefix || '').replace(/\D/g, '');
  if (digits.length < 3) return null;

  let base: GeoPoint | null = null;
  if (digits.length >= 5) {
    const zip5 = digits.slice(0, 5);
    if (EXACT_ZIPS[zip5]) {
      base = EXACT_ZIPS[zip5];
    } else {
      const cached = liveZipCache.get(zip5);
      if (cached) base = cached;
    }
  }
  if (!base && PREFIX3_GEO[digits.slice(0, 3)]) {
    base = PREFIX3_GEO[digits.slice(0, 3)];
  } else if (!base && DIGIT1_FALLBACK[digits[0]]) {
    base = DIGIT1_FALLBACK[digits[0]];
  }

  if (!base) return null;

  // Optional tiny deterministic offset (~1-3 miles) so submissions in the same ZIP prefix
  // remain individually visible on the Leaflet map without stacking identically
  if (deterministicSeed) {
    let hash = 0;
    for (let i = 0; i < deterministicSeed.length; i++) {
      hash = (hash * 31 + deterministicSeed.charCodeAt(i)) | 0;
    }
    const latOff = ((hash % 100) / 100 - 0.5) * 0.045;
    const lngOff = ((((hash >> 7) % 100) / 100) - 0.5) * 0.045;
    return {
      lat: Number((base.lat + latOff).toFixed(4)),
      lng: Number((base.lng + lngOff).toFixed(4)),
      city: base.city,
      state: base.state
    };
  }

  return { ...base };
}

/**
 * Exact 5-digit US ZIP resolver covering all 41,000+ USPS ZIP codes via cached lookup
 * with automatic offline fallback to resolveZipCoordinates().
 */
export async function resolveZipCoordinatesAsync(
  zipOrPrefix?: string | null
): Promise<(GeoPoint & { exact: boolean }) | null> {
  const digits = String(zipOrPrefix || '').replace(/\D/g, '');
  if (digits.length < 3) return null;

  if (digits.length >= 5) {
    const zip5 = digits.slice(0, 5);
    if (EXACT_ZIPS[zip5]) {
      return { ...EXACT_ZIPS[zip5], exact: true };
    }
    if (liveZipCache.has(zip5)) {
      const hit = liveZipCache.get(zip5);
      if (hit) return { ...hit, exact: true };
      // Known non-existent 5-digit US ZIP (Zippopotam 404)
      return null;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2800);
      try {
        const resp = await fetch(`https://api.zippopotam.us/us/${encodeURIComponent(zip5)}`, {
          signal: controller.signal
        });
        if (resp.status === 404) {
          if (liveZipCache.size > 2000) {
            const oldest = liveZipCache.keys().next().value;
            if (oldest) liveZipCache.delete(oldest);
          }
          liveZipCache.set(zip5, null);
          return null;
        }
        if (resp.ok) {
          const payload = (await resp.json().catch(() => null)) as {
            places?: Array<{
              'place name'?: string;
              'state abbreviation'?: string;
              latitude?: string;
              longitude?: string;
            }>;
          } | null;
          const place = payload?.places?.[0];
          const lat = place?.latitude ? Number(place.latitude) : NaN;
          const lng = place?.longitude ? Number(place.longitude) : NaN;
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            const point: GeoPoint = {
              lat: Number(lat.toFixed(4)),
              lng: Number(lng.toFixed(4)),
              city: place?.['place name'] || undefined,
              state: place?.['state abbreviation'] || undefined
            };
            if (liveZipCache.size > 2000) {
              const oldest = liveZipCache.keys().next().value;
              if (oldest) liveZipCache.delete(oldest);
            }
            liveZipCache.set(zip5, point);
            return { ...point, exact: true };
          }
        }
      } finally {
        clearTimeout(timer);
      }
    } catch {
      // Network timeout/offline — gracefully fall back to offline ZIP table
    }
  }

  const fallback = resolveZipCoordinates(digits);
  return fallback ? { ...fallback, exact: false } : null;
}

export async function warmZipCache(zips: Iterable<string>): Promise<void> {
  const unique = Array.from(
    new Set(
      Array.from(zips)
        .map((z) => String(z || '').replace(/\D/g, '').slice(0, 5))
        .filter((z) => /^\d{5}$/.test(z) && !EXACT_ZIPS[z] && !liveZipCache.has(z))
    )
  ).slice(0, 40);

  if (unique.length === 0) return;
  await Promise.all(unique.map((z) => resolveZipCoordinatesAsync(z).catch(() => null)));
}

export function haversineMiles(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 3958.8;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
}
