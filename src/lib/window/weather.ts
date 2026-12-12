/** Open-Meteo weather + geocoding, and the mapping from weather codes to the scene. */
import { z } from "zod";
import { clamp } from "./color";

export interface Place {
  name: string;
  region: string | null;
  latitude: number;
  longitude: number;
}

export const DEFAULT_PLACE: Place = {
  name: "Poliakovce",
  region: "Slovakia",
  latitude: 49.2553,
  longitude: 21.4064,
};

export interface WeatherNow {
  code: number;
  temperature: number;
  cloudCover: number;
  /** km/h */
  windSpeed: number;
  precipitation: number;
  /** degrees the wind blows from (0 north, 90 east) */
  windDirection: number;
  /** metres */
  snowDepth: number;
  /** cm of snow that fell over the last two days and today */
  recentSnowfall: number;
  utcOffsetSeconds: number;
}

/** What the scene actually draws: every amount is 0..1 except wind (km/h). */
export interface Atmosphere {
  cloud: number;
  rain: number;
  snow: number;
  fog: number;
  thunder: number;
  wind: number;
  /** degrees the wind blows from */
  windDir: number;
  snowCover: boolean;
}

export const CALM: Atmosphere = { cloud: 0.1, rain: 0, snow: 0, fog: 0, thunder: 0, wind: 5, windDir: 270, snowCover: false };

export const WEATHER_REFRESH_MS = 15 * 60 * 1000;

const forecastSchema = z.object({
  utc_offset_seconds: z.number().catch(0),
  current: z.object({
    temperature_2m: z.number(),
    weather_code: z.number(),
    cloud_cover: z.number().nullish(),
    wind_speed_10m: z.number().nullish(),
    precipitation: z.number().nullish(),
    wind_direction_10m: z.number().nullish(),
    snow_depth: z.number().nullish(),
  }),
  daily: z.object({ snowfall_sum: z.array(z.number().nullable()) }).optional().catch(undefined),
});

export async function fetchWeather(place: Place, signal: AbortSignal): Promise<WeatherNow> {
  const params = new URLSearchParams({
    latitude: place.latitude.toFixed(4),
    longitude: place.longitude.toFixed(4),
    current: "temperature_2m,weather_code,cloud_cover,wind_speed_10m,wind_direction_10m,precipitation,snow_depth",
    daily: "snowfall_sum",
    past_days: "2",
    forecast_days: "1",
    timezone: "auto",
  });
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal });
  if (!res.ok) throw new Error(`Weather request failed (${res.status})`);
  const data = forecastSchema.parse(await res.json());
  const c = data.current;
  return {
    code: c.weather_code,
    temperature: c.temperature_2m,
    cloudCover: c.cloud_cover ?? 0,
    windSpeed: c.wind_speed_10m ?? 0,
    precipitation: c.precipitation ?? 0,
    windDirection: c.wind_direction_10m ?? 270,
    snowDepth: c.snow_depth ?? 0,
    recentSnowfall: (data.daily?.snowfall_sum ?? []).reduce<number>((sum, v) => sum + (v ?? 0), 0),
    utcOffsetSeconds: data.utc_offset_seconds,
  };
}

const geocodeSchema = z.object({
  results: z
    .array(
      z.object({
        id: z.number(),
        name: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        country: z.string().nullish(),
        admin1: z.string().nullish(),
      }),
    )
    .optional(),
});

export interface PlaceResult extends Place {
  id: number;
  detail: string;
}

export async function searchPlaces(query: string, signal: AbortSignal, count = 5): Promise<PlaceResult[]> {
  const params = new URLSearchParams({ name: query, count: String(count), language: "en", format: "json" });
  const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${params}`, { signal });
  if (!res.ok) throw new Error(`Place search failed (${res.status})`);
  const data = geocodeSchema.parse(await res.json());
  return (data.results ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    region: r.country ?? null,
    latitude: r.latitude,
    longitude: r.longitude,
    detail: [r.admin1, r.country].filter(Boolean).join(", "),
  }));
}

const reverseSchema = z.object({
  city: z.string().nullish(),
  locality: z.string().nullish(),
  countryName: z.string().nullish(),
  principalSubdivision: z.string().nullish(),
  localityInfo: z
    .object({
      administrative: z
        .array(
          z.object({
            name: z.string(),
            description: z.string().nullish(),
            order: z.number().nullish(),
          }),
        )
        .nullish(),
    })
    .nullish()
    .catch(undefined),
});

const osmSchema = z.object({
  address: z.record(z.string(), z.string()).nullish(),
});

/** Words that mark a district, county or region rather than a village or town. */
const BROAD_WORDS =
  "okres|kraj|district|county|region|province|state|oblast|powiat|gmina|bezirk|landkreis|kreis|arrondissement|departement|département|department|prefecture|municipality";
const BROAD_NAME = new RegExp(`(^|\\s)(${BROAD_WORDS})(\\s|$)`, "i");
const BROAD_DESCRIPTION = new RegExp(`^(the\\s+)?(${BROAD_WORDS}|country|continent|sovereign|republic|kingdom)`, "i");

export const isBroadArea = (name: string) => BROAD_NAME.test(name);

/** "Okres Bardejov" and "District of Bardejov" both become "Bardejov". */
const withoutBroadWords = (name: string) =>
  name
    .replace(new RegExp(`(^|\\s)(${BROAD_WORDS}|of)(?=\\s|$)`, "gi"), " ")
    .replace(/\s+/g, " ")
    .trim();

export interface NamedAreas {
  city?: string | null | undefined;
  locality?: string | null | undefined;
  /** Larger areas the place sits in, in any order; a higher `order` is more local. */
  areas?: { name: string; description?: string | null | undefined; order?: number | null | undefined }[];
  /** Names that are certainly too wide, such as the country. */
  tooWide?: (string | null | undefined)[];
}

/**
 * The most local name on offer: a village, locality or city first, and a
 * district or region (`broad: true`) only when nothing smaller is named.
 */
export function mostLocalName(named: NamedAreas): { name: string; broad: boolean } | null {
  const tooWide = new Set(named.tooWide?.filter(Boolean));
  const direct = [named.city, named.locality].filter((n): n is string => Boolean(n));
  const local = direct.find((n) => !isBroadArea(n) && !tooWide.has(n));
  if (local) return { name: local, broad: false };

  const smallestFirst = [...(named.areas ?? [])].sort((a, b) => (b.order ?? 0) - (a.order ?? 0));
  const area = smallestFirst.find(
    (a) => !isBroadArea(a.name) && !tooWide.has(a.name) && !BROAD_DESCRIPTION.test(a.description ?? ""),
  );
  if (area) return { name: area.name, broad: false };

  const fallback = direct[0];
  return fallback ? { name: fallback, broad: true } : null;
}

/** OpenStreetMap address parts, most wanted first. */
const OSM_LOCAL_KEYS = ["village", "town", "city", "hamlet", "isolated_dwelling", "locality"] as const;

export function localNameFromAddress(address: Record<string, string>): string | null {
  for (const key of OSM_LOCAL_KEYS) {
    const name = address[key];
    if (name) return name;
  }
  return null;
}

function kmBetween(aLat: number, aLon: number, bLat: number, bLon: number) {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((bLat - aLat) * rad) / 2) ** 2 +
    Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(((bLon - aLon) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

/** A district's main town only stands in for "here" when it is this close. */
const NEAREST_TOWN_WITHIN_KM = 30;

/** BigDataCloud's free client endpoint: usually names the town, sometimes only the district. */
async function areasFromBigDataCloud(latitude: number, longitude: number) {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    localityLanguage: "en",
  });
  const res = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?${params}`);
  if (!res.ok) return null;
  const data = reverseSchema.parse(await res.json());
  const found = mostLocalName({
    city: data.city,
    locality: data.locality,
    areas: data.localityInfo?.administrative ?? [],
    tooWide: [data.countryName, data.principalSubdivision],
  });
  return found ? { ...found, region: data.countryName ?? null } : null;
}

/** OpenStreetMap's lookup knows villages by name; asked only when the first answer is a district. */
async function villageFromOpenStreetMap(latitude: number, longitude: number) {
  const params = new URLSearchParams({
    format: "jsonv2",
    lat: String(latitude),
    lon: String(longitude),
    zoom: "14",
    "accept-language": "en",
  });
  const res = await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`);
  if (!res.ok) return null;
  const { address } = osmSchema.parse(await res.json());
  if (!address) return null;
  const name = localNameFromAddress(address);
  return name ? { name, region: address["country"] ?? null } : null;
}

/** Open-Meteo can only search by name, so look the district's own name up and keep the nearest hit. */
async function nearestTownFromOpenMeteo(district: string, latitude: number, longitude: number) {
  const query = withoutBroadWords(district);
  if (query.length < 2) return null;
  const results = await searchPlaces(query, new AbortController().signal, 10);
  // Only the town the district is named after: a neighbouring village's name would be plainly wrong.
  const nearest = results
    .filter((r) => r.name.toLowerCase() === query.toLowerCase())
    .map((r) => ({ ...r, km: kmBetween(latitude, longitude, r.latitude, r.longitude) }))
    .sort((a, b) => a.km - b.km)[0];
  return nearest && nearest.km <= NEAREST_TOWN_WITHIN_KM ? { name: nearest.name, region: nearest.region } : null;
}

/**
 * The place name for "here". Open-Meteo has no reverse lookup, so this asks
 * BigDataCloud first and prefers the most local name it gives. When that is
 * only a district, it tries OpenStreetMap for the village, then the nearest
 * Open-Meteo town, and shows the district only as a last resort.
 */
export async function nameForCoordinates(latitude: number, longitude: number) {
  const first = await areasFromBigDataCloud(latitude, longitude).catch(() => null);
  if (first && !first.broad) return { name: first.name, region: first.region };

  const village = await villageFromOpenStreetMap(latitude, longitude).catch(() => null);
  if (village) return village;

  if (!first) return null;
  const town = await nearestTownFromOpenMeteo(first.name, latitude, longitude).catch(() => null);
  return town ?? { name: first.name, region: first.region };
}

/** WMO weather codes, as used by Open-Meteo, in plain words. */
export function describeWeather(code: number): string {
  const words: Record<number, string> = {
    0: "clear sky",
    1: "mostly clear",
    2: "partly cloudy",
    3: "overcast",
    45: "fog",
    48: "freezing fog",
    51: "light drizzle",
    53: "drizzle",
    55: "heavy drizzle",
    56: "freezing drizzle",
    57: "freezing drizzle",
    61: "light rain",
    63: "rain",
    65: "heavy rain",
    66: "freezing rain",
    67: "freezing rain",
    71: "light snow",
    73: "snow",
    75: "heavy snow",
    77: "snow grains",
    80: "light showers",
    81: "showers",
    82: "heavy showers",
    85: "snow showers",
    86: "heavy snow showers",
    95: "thunderstorm",
    96: "thunderstorm with hail",
    99: "thunderstorm with hail",
  };
  return words[code] ?? "quiet weather";
}

export function atmosphereFromWeather(w: WeatherNow): Atmosphere {
  const a: Atmosphere = {
    cloud: clamp(w.cloudCover / 100),
    rain: 0,
    snow: 0,
    fog: 0,
    thunder: 0,
    wind: Math.max(0, w.windSpeed),
    windDir: w.windDirection,
    // Snow is lying if it is measured on the ground, or fell recently and it has stayed cold.
    snowCover: w.snowDepth > 0.01 || (w.recentSnowfall > 0.5 && w.temperature < 3),
  };
  const c = w.code;
  const amount = (table: Record<number, number>, fallback: number) => table[c] ?? fallback;
  if (c === 45 || c === 48) {
    a.fog = 0.85;
    a.cloud = Math.max(a.cloud, 0.6);
  } else if (c >= 51 && c <= 57) {
    a.rain = amount({ 51: 0.2, 53: 0.32, 55: 0.45 }, 0.3);
    a.cloud = Math.max(a.cloud, 0.85);
  } else if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) {
    a.rain = amount({ 61: 0.5, 63: 0.72, 65: 1, 80: 0.5, 81: 0.75, 82: 1 }, 0.6);
    a.cloud = Math.max(a.cloud, 0.85);
  } else if ((c >= 71 && c <= 77) || c === 85 || c === 86) {
    a.snow = amount({ 71: 0.4, 73: 0.7, 75: 1, 77: 0.3, 85: 0.6, 86: 1 }, 0.6);
    a.cloud = Math.max(a.cloud, 0.9);
    a.snowCover = true;
  } else if (c >= 95) {
    a.thunder = 1;
    a.rain = 0.85;
    a.cloud = 1;
  }
  return a;
}

export const DEBUG_WEATHER = {
  clear: { words: "clear sky", atmosphere: { ...CALM, cloud: 0.04, wind: 6 } },
  clouds: { words: "cloudy", atmosphere: { ...CALM, cloud: 0.7, wind: 14 } },
  rain: { words: "rain", atmosphere: { ...CALM, cloud: 0.95, rain: 0.8, wind: 18 } },
  snow: { words: "snow", atmosphere: { ...CALM, cloud: 0.92, snow: 0.8, wind: 8, snowCover: true } },
  fog: { words: "fog", atmosphere: { ...CALM, cloud: 0.6, fog: 0.9, wind: 2 } },
  thunderstorm: { words: "thunderstorm", atmosphere: { ...CALM, cloud: 1, rain: 0.9, thunder: 1, wind: 36 } },
  wind: { words: "windy", atmosphere: { ...CALM, cloud: 0.35, wind: 58 } },
} satisfies Record<string, { words: string; atmosphere: Atmosphere }>;

export type DebugWeather = keyof typeof DEBUG_WEATHER;
export const DEBUG_WEATHER_KEYS = Object.keys(DEBUG_WEATHER) as DebugWeather[];
