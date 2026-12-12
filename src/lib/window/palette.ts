/** Daylight colours of everything in the scene. Lighting tints them at render time. */
import { hex, type RGB } from "./color";

export type Season = "spring" | "summer" | "autumn" | "winter";
type Swatches = readonly [RGB, ...RGB[]];

export const pick = <T>(list: readonly [T, ...T[]], i: number): T => list[i % list.length] ?? list[0];

export const BASE = {
  farMountain: hex("#7f8fb2"),
  nearMountain: hex("#58787e"),
  snow: hex("#eef2f8"),
  grass: {
    spring: hex("#86b560"),
    summer: hex("#6f9a58"),
    autumn: hex("#a09a5a"),
    winter: hex("#8c9066"),
  } satisfies Record<Season, RGB>,
  conifer: hex("#2f5d48"),
  coniferLight: hex("#417558"),
  foliage: {
    spring: [hex("#9cc971"), hex("#b7d47e"), hex("#e9b7c0")],
    summer: [hex("#5f9b4e"), hex("#76ab58"), hex("#4f8a52")],
    autumn: [hex("#d98a3a"), hex("#c9622f"), hex("#e0b040")],
    winter: [hex("#6d5a4c"), hex("#7a6657"), hex("#655347")],
  } satisfies Record<Season, Swatches>,
  trunk: hex("#5b4334"),
  smoke: hex("#b9b2ad"),
  walls: [hex("#f3e3c8"), hex("#f0cdb0"), hex("#e8d8a8"), hex("#f5ede0"), hex("#dfc0a8"), hex("#cfd8d2")] as Swatches,
  roofs: [hex("#b5533c"), hex("#8c4a3a"), hex("#6b5a66"), hex("#a8643c"), hex("#7d4f45")] as Swatches,
  door: hex("#6a4a3a"),
  windowDark: hex("#3b4a66"),
  windowLit: hex("#ffd27a"),
  churchWall: hex("#f7efe2"),
  churchRoof: hex("#59606e"),
  // Indoors
  wood: hex("#9a6b47"),
  woodNight: hex("#2e2019"),
  sill: hex("#8a5e3e"),
  sillNight: hex("#33231b"),
  apron: hex("#5a3f30"),
  apronNight: hex("#241813"),
  cat: hex("#4a3a34"),
  pot: hex("#c06a48"),
  leaf: hex("#4f8a55"),
  leafLight: hex("#6fa862"),
};
