/** Turns "now, here, this weather (and any debug overrides)" into everything the window shows. */
import { moonPhase, moonPosition, sunPosition, type SkyBody } from "./astro";
import { buildLighting, type Lighting } from "./lighting";
import type { Season } from "./palette";
import { phaseOf, type Phase } from "./sky";
import {
  atmosphereFromWeather,
  CALM,
  DEBUG_WEATHER,
  describeWeather,
  type Atmosphere,
  type DebugWeather,
  type Place,
  type WeatherNow,
} from "./weather";

export const SEASONS = ["spring", "summer", "autumn", "winter"] as const satisfies readonly Season[];

export interface DebugState {
  /** Local hour 0..24 to show instead of the real time. */
  hour: number | null;
  weather: DebugWeather | null;
  /** km/h */
  wind: number | null;
  /** degrees the wind blows from */
  windDir: number | null;
  /** °C */
  temperature: number | null;
  season: Season | null;
  /** 0 new, 0.5 full, 1 new again */
  moonPhase: number | null;
}
export const NO_DEBUG: DebugState = {
  hour: null,
  weather: null,
  wind: null,
  windDir: null,
  temperature: null,
  season: null,
  moonPhase: null,
};

export interface WindowView {
  timeMs: number;
  utcOffsetSeconds: number;
  dayStartMs: number;
  localHour: number;
  sun: SkyBody;
  moon: SkyBody;
  moonPhase: number;
  phase: Phase;
  season: Season;
  /** °C, or null while the weather is still unknown. */
  temperature: number | null;
  atmosphere: Atmosphere;
  /** Wind across the picture in km/h: positive blows to the right, negative to the left. */
  windX: number;
  /** Chimneys smoke when it is cold enough to heat. */
  smoke: boolean;
  lighting: Lighting;
  /** 0..1: how dark it is outside, which is what makes people switch lights on. */
  duskLevel: number;
  words: string;
  southern: boolean;
}

const DAY_MS = 86_400_000;
const mod = (v: number, m: number) => ((v % m) + m) % m;

/** Chimneys smoke below this temperature (°C). */
export const SMOKE_BELOW_C = 10;
/** In winter, snow lies on everything at or below this temperature (°C). */
export const WINTER_SNOW_AT_C = 1;

export function seasonFor(month: number, latitude: number): Season {
  if (Math.abs(latitude) < 23) return "summer";
  const m = latitude >= 0 ? month : (month + 6) % 12;
  if (m === 11 || m <= 1) return "winter";
  if (m <= 4) return "spring";
  if (m <= 7) return "summer";
  return "autumn";
}

/**
 * The picture always has east on the left and west on the right, so the sun
 * and moon rise on the left. A wind "from the west" therefore blows leftwards.
 */
export const windAcross = (speed: number, fromDegrees: number) =>
  speed * Math.sin((fromDegrees * Math.PI) / 180);

/**
 * A window is lit once it is dark enough outside, until its household goes to
 * bed some time after 23:00; it comes back on before sunrise. Night owls stay up.
 */
export function isWindowLit(
  win: { threshold: number; bed: number; wake: number; owl: boolean },
  duskLevel: number,
  localHour: number,
) {
  if (duskLevel <= win.threshold) return false;
  if (win.owl) return true;
  const sinceNoon = mod(localHour + 12, 24);
  return !(sinceNoon >= win.bed - 12 && sinceNoon < win.wake + 12);
}

export function deriveView(input: {
  nowMs: number;
  place: Place;
  weather: WeatherNow | undefined;
  debug: DebugState;
  fallbackOffsetSeconds: number;
}): WindowView {
  const { nowMs, place, weather, debug } = input;
  const utcOffsetSeconds = weather?.utcOffsetSeconds ?? input.fallbackOffsetSeconds;
  const offsetMs = utcOffsetSeconds * 1000;
  const dayStartMs = Math.floor((nowMs + offsetMs) / DAY_MS) * DAY_MS - offsetMs;
  const timeMs = debug.hour === null ? nowMs : dayStartMs + debug.hour * 3_600_000;
  const date = new Date(timeMs);
  const localHour = mod(timeMs + offsetMs, DAY_MS) / 3_600_000;

  const sun = sunPosition(date, place.latitude, place.longitude);
  const morning = sun.azimuth < 0;

  const temperature = debug.temperature ?? weather?.temperature ?? null;
  const season = debug.season ?? seasonFor(new Date(timeMs + offsetMs).getUTCMonth(), place.latitude);

  const preset = debug.weather ? DEBUG_WEATHER[debug.weather] : null;
  const measured = weather ? atmosphereFromWeather(weather) : CALM;
  const base = preset ? preset.atmosphere : measured;
  const snowing = base.snow > 0.05;
  const winterCold = season === "winter" && temperature !== null && temperature <= WINTER_SNOW_AT_C;
  // Snow really lying outside only counts while the season is the real one.
  const lyingSnow = debug.season === null && measured.snowCover;
  const atmosphere: Atmosphere = {
    ...base,
    wind: debug.wind ?? base.wind,
    windDir: debug.windDir ?? (preset ? measured.windDir : base.windDir),
    snowCover: snowing || winterCold || lyingSnow,
  };

  const lighting = buildLighting(sun.altitude, morning, atmosphere);
  const duskLevel = Math.max(
    lighting.nightness,
    lighting.daylight * (atmosphere.thunder * 0.4 + atmosphere.fog * 0.25),
  );

  let words = preset ? preset.words : weather ? describeWeather(weather.code) : "looking outside…";
  if (!words.includes("wind")) {
    if (atmosphere.wind >= 38) words += ", windy";
    else if (atmosphere.wind >= 20) words += ", breezy";
  }

  return {
    timeMs,
    utcOffsetSeconds,
    dayStartMs,
    localHour,
    sun,
    moon: moonPosition(date, place.latitude, place.longitude),
    moonPhase: debug.moonPhase ?? moonPhase(date).phase,
    phase: phaseOf(sun.altitude, morning),
    season,
    temperature,
    atmosphere,
    windX: windAcross(atmosphere.wind, atmosphere.windDir),
    smoke: temperature !== null && temperature < SMOKE_BELOW_C,
    lighting,
    duskLevel,
    words,
    southern: place.latitude < 0,
  };
}

export function formatLocalTime(timeMs: number, utcOffsetSeconds: number) {
  return new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }).format(
    new Date(timeMs + utcOffsetSeconds * 1000),
  );
}

export const formatTemperature = (t: number) => `${Math.round(t)}°C`.replace("-", "−");
