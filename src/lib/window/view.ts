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

export interface DebugState {
  /** Local hour 0..24 to show instead of the real time. */
  hour: number | null;
  weather: DebugWeather | null;
  /** km/h */
  wind: number | null;
}
export const NO_DEBUG: DebugState = { hour: null, weather: null, wind: null };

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
  atmosphere: Atmosphere;
  lighting: Lighting;
  /** 0..1: how many house windows are lit. */
  litLevel: number;
  words: string;
  southern: boolean;
}

const DAY_MS = 86_400_000;
const mod = (v: number, m: number) => ((v % m) + m) % m;

export function seasonFor(month: number, latitude: number): Season {
  if (Math.abs(latitude) < 23) return "summer";
  const m = latitude >= 0 ? month : (month + 6) % 12;
  if (m === 11 || m <= 1) return "winter";
  if (m <= 4) return "spring";
  if (m <= 7) return "summer";
  return "autumn";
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

  const preset = debug.weather ? DEBUG_WEATHER[debug.weather] : null;
  let atmosphere = preset ? preset.atmosphere : weather ? atmosphereFromWeather(weather) : CALM;
  if (debug.wind !== null) atmosphere = { ...atmosphere, wind: debug.wind };

  const lighting = buildLighting(sun.altitude, morning, atmosphere);
  const asleep = localHour >= 23.25 || localHour < 5.25 ? 0.35 : 1;
  const litLevel = Math.max(
    lighting.nightness * asleep,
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
    moonPhase: moonPhase(date).phase,
    phase: phaseOf(sun.altitude, morning),
    season: seasonFor(new Date(timeMs + offsetMs).getUTCMonth(), place.latitude),
    atmosphere,
    lighting,
    litLevel,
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
