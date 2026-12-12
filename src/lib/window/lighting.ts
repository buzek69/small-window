/** Combines the sky palette and the weather into the colours the scene paints with. */
import { clamp, greyOf, hex, mix, mul, scale, smoothstep, WHITE, type RGB } from "./color";
import { skyPalette } from "./sky";
import type { Atmosphere } from "./weather";

export interface Lighting {
  skyTop: RGB;
  skyMid: RGB;
  skyLow: RGB;
  light: RGB;
  haze: RGB;
  sun: RGB;
  cloudLight: RGB;
  cloudShade: RGB;
  /** 0 by day, 1 at night. */
  nightness: number;
  /** 0 at night, 1 by day. */
  daylight: number;
  starAlpha: number;
  /** How much the air hides things: fog, falling snow and rain. */
  murk: number;
  /** Tints a daylight colour for a surface at the given depth (0 near, 1 far). */
  shade: (base: RGB, depth: number) => RGB;
}

const SUN_LOW = hex("#ffb070");
const SUN_HIGH = hex("#fff6d8");

export function buildLighting(altitude: number, morning: boolean, atm: Atmosphere): Lighting {
  const sky = skyPalette(altitude, morning);
  const daylight = smoothstep(-8, 8, altitude);
  const nightness = smoothstep(3, -8, altitude);
  const murk = clamp(Math.max(atm.fog, atm.snow * 0.45, atm.rain * 0.3));
  const veil = clamp(atm.cloud * 0.8 + atm.fog * 0.3, 0, 0.92);
  const gloom = 1 - 0.3 * atm.thunder - 0.14 * atm.rain;

  const fogColor = scale(mix(greyOf(sky.low), sky.low, 0.3), 0.96);
  const weatherSky = (c: RGB, lift: number) =>
    mix(scale(mix(c, scale(greyOf(c), lift), veil), gloom), fogColor, murk * 0.75);

  const light = scale(mix(sky.light, greyOf(sky.light), veil * 0.7), (1 - 0.16 * atm.cloud) * gloom);
  const haze = mix(scale(mix(sky.haze, greyOf(sky.haze), veil), gloom), fogColor, murk);

  const hazeBase = 0.75 + 0.2 * Math.max(atm.rain, atm.snow);
  const shade = (base: RGB, depth: number) => {
    const clear = (1 - clamp(depth * hazeBase)) * (1 - murk * clamp(0.35 + depth * 0.9));
    return mix(mul(base, light), haze, clamp(1 - clear));
  };

  const cloudBase = mix(mix(light, WHITE, 0.15 + 0.3 * daylight), sky.low, 0.25 * (1 - veil));
  const cloudLight = scale(cloudBase, 1 - 0.3 * atm.thunder - 0.12 * atm.rain);

  return {
    skyTop: weatherSky(sky.top, 1.05),
    skyMid: weatherSky(sky.mid, 1),
    skyLow: weatherSky(sky.low, 0.95),
    light,
    haze,
    sun: mix(SUN_LOW, SUN_HIGH, smoothstep(0, 14, altitude)),
    cloudLight,
    cloudShade: mix(scale(cloudLight, 0.8), haze, 0.3),
    nightness,
    daylight,
    starAlpha: smoothstep(-4, -13, altitude) * (1 - clamp(atm.cloud * 1.1)) * (1 - murk),
    murk,
    shade,
  };
}
