import { PlaceSuggestion, Coordinates } from '../types';
import { getStoredSettings } from './storage';

/**
 * Curated local landmark database for instant (0ms) zero-key offline suggestions in Bangladesh
 */
const BUILTIN_BANGLADESH_PLACES: Array<{
  name: string;
  secondary: string;
  lat: number;
  lon: number;
  aliases?: string[];
}> = [
  // Universities & Colleges
  {
    name: 'North South University',
    secondary: 'Plot 15, Block B, Bashundhara R/A, Dhaka',
    lat: 23.8151,
    lon: 90.4255,
    aliases: ['nsu', 'north south'],
  },
  {
    name: 'Govt. Debendra College',
    secondary: 'Gonggadhorpotti Road, Manikganj, Dhaka Division',
    lat: 23.8628,
    lon: 90.0026,
    aliases: ['debendra', 'debendra college', 'debe', 'manikganj college'],
  },
  {
    name: 'Debendra College (New Building)',
    secondary: 'Manikganj Sadar, Manikganj',
    lat: 23.8626,
    lon: 90.0031,
    aliases: ['debendra new building', 'debe'],
  },
  {
    name: 'Independent University Bangladesh (IUB)',
    secondary: 'Plot 16, Block B, Bashundhara R/A, Dhaka',
    lat: 23.8156,
    lon: 90.4282,
    aliases: ['iub'],
  },
  {
    name: 'American International University-Bangladesh (AIUB)',
    secondary: '408/1 Kuratoli, Khilkhet, Dhaka',
    lat: 23.8222,
    lon: 90.4278,
    aliases: ['aiub', 'kuratoli'],
  },
  {
    name: 'BRAC University',
    secondary: 'Kha 224 Pragati Sarani, Merul Badda, Dhaka',
    lat: 23.7744,
    lon: 90.4262,
    aliases: ['brac', 'bracu', 'merul badda'],
  },
  {
    name: 'United International University (UIU)',
    secondary: 'United City, Madani Avenue, Badda, Dhaka',
    lat: 23.7977,
    lon: 90.4497,
    aliases: ['uiu', 'madani avenue'],
  },
  {
    name: 'University of Dhaka',
    secondary: 'Nilkhet Road, Dhaka 1000',
    lat: 23.7340,
    lon: 90.3928,
    aliases: ['du', 'dhaka university', 'curzon hall', 'tsc'],
  },
  {
    name: 'Bangladesh University of Engineering and Technology (BUET)',
    secondary: 'Palashi, Dhaka 1000',
    lat: 23.7263,
    lon: 90.3888,
    aliases: ['buet', 'palashi'],
  },
  {
    name: 'East West University (EWU)',
    secondary: 'Aftabnagar, Rampura, Dhaka',
    lat: 23.7686,
    lon: 90.4256,
    aliases: ['ewu', 'aftabnagar'],
  },
  {
    name: 'Ahsanullah University of Science and Technology (AUST)',
    secondary: '141-142 Love Road, Tejgaon I/A, Dhaka',
    lat: 23.7639,
    lon: 90.4069,
    aliases: ['aust', 'love road'],
  },
  {
    name: 'Dhaka Medical College & Hospital',
    secondary: 'Secretariat Road, Bakshibazar, Dhaka',
    lat: 23.7258,
    lon: 90.3976,
    aliases: ['dmc', 'dmch'],
  },

  // Prominent Areas & Commute Corridors
  {
    name: 'Dhanmondi 27',
    secondary: 'Mirpur Road, Dhanmondi, Dhaka',
    lat: 23.7547,
    lon: 90.3749,
    aliases: ['dhanmondi', 'dhanmondi 27', 'shankar'],
  },
  {
    name: 'Dhanmondi 32',
    secondary: 'Dhanmondi Lake, Dhaka',
    lat: 23.7508,
    lon: 90.3783,
    aliases: ['dhanmondi 32', 'bangabandhu museum'],
  },
  {
    name: 'Gulshan 2',
    secondary: 'Gulshan 2 Circle, Dhaka',
    lat: 23.7925,
    lon: 90.4078,
    aliases: ['gulshan', 'gulshan 2'],
  },
  {
    name: 'Gulshan 1',
    secondary: 'Gulshan 1 Circle, Dhaka',
    lat: 23.7783,
    lon: 90.4172,
    aliases: ['gulshan 1'],
  },
  {
    name: 'Banani',
    secondary: 'Road 11, Kemal Ataturk Avenue, Dhaka',
    lat: 23.7937,
    lon: 90.4066,
    aliases: ['banani', 'banani 11'],
  },
  {
    name: 'Uttara Sector 3',
    secondary: 'Dhaka-Mymensingh Road, Uttara, Dhaka',
    lat: 23.8759,
    lon: 90.3795,
    aliases: ['uttara', 'uttara sector 3', 'azampur'],
  },
  {
    name: 'Mirpur 10',
    secondary: 'Mirpur 10 Roundabout, Dhaka',
    lat: 23.8071,
    lon: 90.3686,
    aliases: ['mirpur', 'mirpur 10', 'mirpur golchokkor'],
  },
  {
    name: 'Motijheel Commercial Area',
    secondary: 'Shapla Chattar, Motijheel, Dhaka',
    lat: 23.7330,
    lon: 90.4172,
    aliases: ['motijheel', 'shapla chattar', 'dilkusha'],
  },
  {
    name: 'Mohakhali Flyover',
    secondary: 'Mohakhali C/A, Dhaka',
    lat: 23.7781,
    lon: 90.4005,
    aliases: ['mohakhali', 'mohakhali bus terminal'],
  },
  {
    name: 'Hazrat Shahjalal International Airport',
    secondary: 'Airport Road, Kurmitola, Dhaka',
    lat: 23.8433,
    lon: 90.4042,
    aliases: ['airport', 'dhaka airport', 'dac', 'kurmitola'],
  },
  {
    name: 'Jamuna Future Park',
    secondary: 'KA-244 Kuril, Pragati Sarani, Dhaka',
    lat: 23.8135,
    lon: 90.4242,
    aliases: ['jamuna', 'jfp', 'kuril'],
  },
  {
    name: 'Bashundhara City Shopping Complex',
    secondary: 'Panthapath, Kawran Bazar, Dhaka',
    lat: 23.7508,
    lon: 90.3905,
    aliases: ['bashundhara city', 'panthapath'],
  },
  {
    name: 'Jatiya Sangsad Bhaban',
    secondary: 'Manik Mia Avenue, Sher-e-Bangla Nagar, Dhaka',
    lat: 23.7624,
    lon: 90.3785,
    aliases: ['parliament', 'manik mia', 'sangsad bhaban'],
  },
  {
    name: 'Manikganj Sadar',
    secondary: 'Manikganj, Dhaka Division',
    lat: 23.8617,
    lon: 90.0003,
    aliases: ['manikganj', 'manikganj bus stand'],
  },
  {
    name: 'Savar',
    secondary: 'Dhaka-Aricha Highway, Savar, Dhaka',
    lat: 23.8583,
    lon: 90.2667,
    aliases: ['savar', 'epz'],
  },
];

/**
 * Searches built-in landmarks first (0ms latency instant match)
 */
const searchLocalPlaces = (cleanQuery: string): PlaceSuggestion[] => {
  if (!cleanQuery || cleanQuery.length < 2) return [];

  const lower = cleanQuery.toLowerCase();
  const matched: PlaceSuggestion[] = [];

  for (const place of BUILTIN_BANGLADESH_PLACES) {
    const nameLower = place.name.toLowerCase();
    const secLower = place.secondary.toLowerCase();
    const aliasMatch = place.aliases?.some((a) => a.toLowerCase().includes(lower) || lower.includes(a.toLowerCase()));

    if (nameLower.includes(lower) || secLower.includes(lower) || aliasMatch) {
      matched.push({
        id: `local-${place.name.replace(/\s+/g, '-').toLowerCase()}`,
        primaryText: place.name,
        secondaryText: place.secondary,
        fullAddress: `${place.name}, ${place.secondary}`,
        latitude: place.lat,
        longitude: place.lon,
      });
    }
  }

  return matched;
};

/**
 * Queries OpenStreetMap / Photon Autocomplete (Zero-key public API biased to Bangladesh)
 */
const searchPhotonPlaces = async (
  query: string,
  userCoords?: Coordinates | null
): Promise<PlaceSuggestion[]> => {
  try {
    const lat = userCoords?.latitude ?? 23.8103;
    const lon = userCoords?.longitude ?? 90.4125;
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&lat=${lat}&lon=${lon}&limit=5`;

    const res = await fetch(url);
    if (!res.ok) return [];

    const data = await res.json();
    if (!data.features || !Array.isArray(data.features)) return [];

    const results: PlaceSuggestion[] = [];

    for (const f of data.features) {
      const p = f.properties;
      if (!p) continue;

      const primary = p.name || p.street || p.city || query;
      const details = [p.street, p.city, p.county, p.country].filter(Boolean).filter((val) => val !== primary);
      const secondary = details.slice(0, 2).join(', ') || p.country || 'Bangladesh';

      const coords = f.geometry?.coordinates; // [lon, lat]

      results.push({
        id: `photon-${p.osm_id || Math.random().toString(36).substring(7)}`,
        primaryText: primary,
        secondaryText: secondary,
        fullAddress: `${primary}, ${secondary}`,
        latitude: coords && coords.length >= 2 ? coords[1] : undefined,
        longitude: coords && coords.length >= 2 ? coords[0] : undefined,
      });
    }

    return results;
  } catch (err) {
    console.warn('Photon places search non-fatal error:', err);
    return [];
  }
};

/**
 * Queries Google Places Autocomplete API if user configured their Google API Key
 */
const searchGooglePlaces = async (
  query: string,
  apiKey: string,
  userCoords?: Coordinates | null
): Promise<PlaceSuggestion[]> => {
  try {
    const lat = userCoords?.latitude ?? 23.8103;
    const lon = userCoords?.longitude ?? 90.4125;
    const url = `https://maps.googleapis.com/maps/api/place/autocomplete/json?input=${encodeURIComponent(
      query
    )}&location=${lat},${lon}&radius=40000&components=country:bd&key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url);
    if (!res.ok) return [];

    const data = await res.json();
    if (!data.predictions || !Array.isArray(data.predictions)) return [];

    return data.predictions.map((p: any) => ({
      id: `google-${p.place_id || p.id}`,
      primaryText: p.structured_formatting?.main_text || p.description,
      secondaryText: p.structured_formatting?.secondary_text || 'Bangladesh',
      fullAddress: p.description,
    }));
  } catch (err) {
    console.warn('Google Places API non-fatal error:', err);
    return [];
  }
};

/**
 * Master Place Suggestions Pipeline:
 * Returns instant local landmarks + live online suggestions (Google Places or Photon OpenStreetMap)
 */
export const fetchPlaceSuggestions = async (
  query: string,
  userCoords?: Coordinates | null
): Promise<PlaceSuggestion[]> => {
  const clean = query.trim();
  if (clean.length < 2) return [];

  // 1. Instant local matches
  const localMatches = searchLocalPlaces(clean);

  // 2. Fetch remote suggestions (Google if key available, otherwise Photon)
  const settings = await getStoredSettings();
  let remoteMatches: PlaceSuggestion[] = [];

  if (settings.googleMapsApiKey && settings.googleMapsApiKey.trim().length > 10) {
    remoteMatches = await searchGooglePlaces(clean, settings.googleMapsApiKey, userCoords);
  }

  if (remoteMatches.length === 0) {
    remoteMatches = await searchPhotonPlaces(clean, userCoords);
  }

  // 3. Deduplicate results by primaryText
  const seen = new Set<string>();
  const combined: PlaceSuggestion[] = [];

  for (const item of [...localMatches, ...remoteMatches]) {
    const norm = item.primaryText.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!seen.has(norm)) {
      seen.add(norm);
      combined.push(item);
    }
  }

  return combined.slice(0, 5);
};
