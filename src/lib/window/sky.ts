/** Sky colours and named phases of the day, driven by the sun's altitude. */
import { sunPosition } from "./astro";
import { hex, mix, type RGB } from "./color";

export type Phase = "night" | "blue hour" | "sunrise" | "golden hour" | "day" | "sunset";

export function phaseOf(altitude: number, morning: boolean): Phase {
  if (altitude < -8) return "night";
  if (altitude < -3) return "blue hour";
  if (altitude < 3) return morning ? "sunrise" : "sunset";
  if (altitude < 10) return "golden hour";
  return "day";
}

export interface SkyPalette {
  top: RGB;
  mid: RGB;
  low: RGB;
  /** Multiplied into every painted surface. */
  light: RGB;
  /** Colour of the air between us and far things. */
  haze: RGB;
}

type Key = SkyPalette & { alt: number };
const key = (alt: number, top: string, mid: string, low: string, light: string, haze: string): Key => ({
  alt,
  top: hex(top),
  mid: hex(mid),
  low: hex(low),
  light: hex(light),
  haze: hex(haze),
});

const EVENING: readonly Key[] = [
  key(-18, "#0b1230", "#172048", "#2a3566", "#465288", "#222b5a"),
  key(-12, "#0f1838", "#1d2958", "#353f76", "#4a5690", "#2a3466"),
  key(-6, "#1a2a5c", "#40508e", "#b67a8c", "#5d6a98", "#55598c"),
  key(-2, "#2f4688", "#9a6f94", "#f0946a", "#9a7f92", "#b07a84"),
  key(1, "#4467a8", "#e39a80", "#ffb86e", "#d99f84", "#e8a482"),
  key(6, "#5a8ac6", "#efc6a0", "#ffd896", "#ffd6a6", "#f2cba4"),
  key(12, "#5294d6", "#a2cbec", "#e6eef0", "#fff2df", "#cfdde6"),
  key(25, "#4a8fd6", "#8cc0ea", "#d3eaf6", "#ffffff", "#bcd8ec"),
];

// Mornings are cooler and pinker than evenings.
const MORNING: readonly Key[] = [
  key(-18, "#0b1230", "#172048", "#2a3566", "#465288", "#222b5a"),
  key(-12, "#0f1838", "#1d2958", "#353f76", "#4a5690", "#2a3466"),
  key(-6, "#1a2a5c", "#40508e", "#b88cae", "#5d6a98", "#5a5c94"),
  key(-2, "#2f4688", "#a57ea6", "#f2a48e", "#a0869c", "#b4849a"),
  key(1, "#4467a8", "#e8a6a4", "#ffc896", "#dfa89a", "#e9ae9c"),
  key(6, "#5a8ac6", "#f2d2c0", "#ffe2ba", "#ffe0c2", "#f3d6bc"),
  key(12, "#5294d6", "#a2cbec", "#e6eef0", "#fff2df", "#cfdde6"),
  key(25, "#4a8fd6", "#8cc0ea", "#d3eaf6", "#ffffff", "#bcd8ec"),
];

export function skyPalette(altitude: number, morning: boolean): SkyPalette {
  const keys = morning ? MORNING : EVENING;
  const first = keys[0];
  const last = keys[keys.length - 1];
  if (!first || !last) throw new Error("sky keys missing");
  if (altitude <= first.alt) return first;
  if (altitude >= last.alt) return last;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    if (!a || !b || altitude > b.alt) continue;
    const t = (altitude - a.alt) / (b.alt - a.alt);
    return {
      top: mix(a.top, b.top, t),
      mid: mix(a.mid, b.mid, t),
      low: mix(a.low, b.low, t),
      light: mix(a.light, b.light, t),
      haze: mix(a.haze, b.haze, t),
    };
  }
  return last;
}

export const TIME_PRESETS = ["night", "blue hour", "sunrise", "day", "golden hour", "sunset"] as const;
export type TimePreset = (typeof TIME_PRESETS)[number];

/**
 * Finds the hour (0..24, local to the place) on the given day when the real sun
 * is closest to the chosen phase, so previews use real astronomy too.
 */
export function hourForPreset(preset: TimePreset, lat: number, lon: number, dayStartMs: number) {
  const STEP_H = 1 / 12;
  const samples: { hour: number; alt: number }[] = [];
  for (let hour = 0; hour < 24; hour += STEP_H) {
    samples.push({ hour, alt: sunPosition(new Date(dayStartMs + hour * 3_600_000), lat, lon).altitude });
  }
  const noon = samples.reduce((best, s) => (s.alt > best.alt ? s : best));
  const midnight = samples.reduce((best, s) => (s.alt < best.alt ? s : best));
  if (preset === "day") return noon.hour;
  if (preset === "night") return midnight.hour;

  const target = preset === "blue hour" ? -5.5 : preset === "golden hour" ? 6 : -0.6;
  const wantMorning = preset === "sunrise";
  // Hours since solar noon, wrapped to 0..24: the evening half is 0..12.
  const sinceNoon = (h: number) => (((h - noon.hour) % 24) + 24) % 24;
  let best = noon;
  let bestErr = Infinity;
  for (const s of samples) {
    if (sinceNoon(s.hour) < 12 === wantMorning) continue;
    const err = Math.abs(s.alt - target);
    if (err < bestErr) {
      best = s;
      bestErr = err;
    }
  }
  return best.hour;
}
