/** Procedural layout of the village: ridges, houses, trees, clouds and stars. */
import { SCENE_HEIGHT } from "./frame";
import { mulberry32 } from "./random";

type Rng = () => number;
type Wave = { length: number; phase: number; amp: number };

export interface Win {
  x: number;
  y: number;
  threshold: number;
  /** Hour the light goes out, 23..26 (26 is 02:00). */
  bed: number;
  /** Hour the light comes back on before sunrise. */
  wake: number;
  /** Night owls keep their light on all night. */
  owl: boolean;
}
export interface House {
  x: number;
  y: number;
  scale: number;
  w: number;
  h: number;
  roofH: number;
  wall: number;
  roof: number;
  style: "gable" | "side" | "church";
  windows: Win[];
  doorX: number;
  chimney: boolean;
  smoke: boolean;
  far: boolean;
}
export interface Tree {
  x: number;
  y: number;
  h: number;
  kind: "conifer" | "round";
  tone: number;
  flip: boolean;
  delay: number;
  sway: boolean;
}
export interface Puff {
  x: number;
  y: number;
  rx: number;
  ry: number;
}
export interface Cloud {
  y: number;
  scale: number;
  puffs: Puff[];
  speed: number;
  phase: number;
  threshold: number;
}
export interface Star {
  x: number;
  y: number;
  r: number;
  twinkle: boolean;
  delay: number;
}
export interface FogPuff {
  x: number;
  y: number;
  w: number;
  h: number;
  duration: number;
  delay: number;
}
export type MidItem = { type: "house"; item: House } | { type: "tree"; item: Tree };

export interface SceneLayout {
  width: number;
  farMountains: string;
  nearMountains: string;
  farHill: string;
  midHill: string;
  nearHill: string;
  farTrees: Tree[];
  farHouses: House[];
  mid: MidItem[];
  nearTrees: Tree[];
  clouds: Cloud[];
  stars: Star[];
  fog: FogPuff[];
}

export const CLOUD_BOX = { w: 380, h: 170 };

const between = (rng: Rng, lo: number, hi: number) => lo + rng() * (hi - lo);

function makeWaves(rng: Rng, count: number, lo: number, hi: number): Wave[] {
  return Array.from({ length: count }, (_, i) => ({
    length: between(rng, lo, hi) / (i + 1),
    phase: rng() * Math.PI * 2,
    amp: 1 / (i + 1),
  }));
}
const wave = (waves: Wave[], x: number) =>
  waves.reduce((sum, w) => sum + Math.sin(x / w.length + w.phase) * w.amp, 0) / 1.8;

function mountainRange(seed: number, spacing: number, hLo: number, hHi: number, sLo: number, sHi: number) {
  const rng = mulberry32(seed);
  const peaks: { x: number; h: number; slope: number }[] = [];
  for (let x = -1500; x <= 1500; x += spacing * between(rng, 0.6, 1.4)) {
    peaks.push({ x, h: between(rng, hLo, hHi), slope: between(rng, sLo, sHi) });
  }
  const rough = makeWaves(rng, 3, 14, 40);
  return {
    peaks,
    height: (x: number) => {
      let m = 0;
      for (const p of peaks) m = Math.max(m, p.h - Math.abs(x - p.x) * p.slope);
      return m + wave(rough, x) * 5;
    },
  };
}

// All terrain is defined around x = 0 (the middle of the view) so it stays put when the window resizes.
const far = mountainRange(11, 190, 110, 225, 0.75, 1.2);
far.peaks.push({ x: -140, h: 262, slope: 1.05 }, { x: 330, h: 235, slope: 0.95 });
const near = mountainRange(23, 250, 40, 110, 0.32, 0.55);
const hillRng = mulberry32(5);
const farHillWaves = makeWaves(hillRng, 3, 160, 300);
const midHillWaves = makeWaves(hillRng, 3, 200, 340);
const nearHillWaves = makeWaves(hillRng, 3, 220, 380);

const farMountainY = (x: number) => 640 - far.height(x);
const nearMountainY = (x: number) => 668 - near.height(x);
const farHillY = (x: number) => 692 + 20 * wave(farHillWaves, x);
const midHillY = (x: number) => 782 + 24 * wave(midHillWaves, x) - 30 * Math.exp(-((x / 420) ** 2));
const nearHillY = (x: number, half: number) =>
  918 + 16 * wave(nearHillWaves, x) - 60 * Math.min(1.3, Math.abs(x) / half) ** 2.2;

function ridgePath(width: number, y: (x: number) => number, step: number) {
  const half = width / 2;
  let d = `M-80 ${SCENE_HEIGHT}`;
  for (let x = -80; x <= width + 80; x += step) d += `L${x} ${y(x - half).toFixed(1)}`;
  return `${d}L${width + 80} ${SCENE_HEIGHT}Z`;
}

const HABITS = { bed: 24, wake: 5.5, owl: false };

function makeHouse(rng: Rng, x: number, y: number, far: boolean): House {
  const w = between(rng, 44, 66);
  const h = between(rng, 30, 44);
  const two = w > 54;
  const winY = -h * 0.66;
  const windows: Win[] = two
    ? [
        { ...HABITS, x: -w * 0.27, y: winY, threshold: between(rng, 0.08, 0.95) },
        { ...HABITS, x: w * 0.27, y: winY, threshold: between(rng, 0.08, 0.95) },
      ]
    : [{ ...HABITS, x: -w * 0.2, y: winY, threshold: between(rng, 0.08, 0.95) }];
  return {
    x,
    y,
    scale: far ? 0.5 : 1,
    w,
    h,
    roofH: between(rng, 24, 36),
    wall: Math.floor(rng() * 12),
    roof: Math.floor(rng() * 10),
    style: rng() < 0.38 ? "side" : "gable",
    windows,
    doorX: two ? 0 : w * 0.2,
    chimney: rng() < 0.7,
    smoke: false,
    far,
  };
}

function makeChurch(x: number, y: number): House {
  return {
    x,
    y,
    scale: 1,
    w: 58,
    h: 42,
    roofH: 30,
    wall: 0,
    roof: 0,
    style: "church",
    windows: [
      { ...HABITS, x: -4, y: -30, threshold: 0.12 },
      { ...HABITS, x: 14, y: -30, threshold: 0.3 },
      { ...HABITS, x: -31, y: -70, threshold: 0.05, owl: true },
    ],
    doorX: 0,
    chimney: false,
    smoke: false,
    far: false,
  };
}

const buildFixed = () => {
  const rng = mulberry32(42);
  // The church stands clear of the window's centre bar.
  const houses: House[] = [makeChurch(196, midHillY(196) + 5), makeHouse(rng, 84, midHillY(84) + 5, false)];
  for (const dir of [-1, 1]) {
    let x = dir < 0 ? -74 : 286;
    while (Math.abs(x) < 1300) {
      houses.push(makeHouse(rng, x, midHillY(x) + 5, false));
      const beyond = Math.abs(x) > 420 ? rng() * 130 : 0;
      x += dir * (80 + rng() * 36 + beyond);
    }
  }
  let smokers = 0;
  for (const h of houses) {
    if (h.chimney && Math.abs(h.x) < 420 && smokers < 3 && rng() < 0.6) {
      h.smoke = true;
      smokers++;
    }
  }

  const farHouses: House[] = [];
  for (let x = -1150; x < 1200; x += between(rng, 190, 360)) {
    const h = makeHouse(rng, x, farHillY(x) + 3, true);
    h.windows = h.windows.slice(0, 1);
    farHouses.push(h);
  }

  // Habits of the villagers: who smokes the chimney, who goes to bed when.
  const life = mulberry32(77);
  for (const h of [...houses, ...farHouses]) {
    if (h.chimney && !h.smoke && Math.abs(h.x) >= 420 && life() < 0.4) h.smoke = true;
    for (const win of h.windows) {
      if (win.owl) continue;
      win.bed = 23 + life() * 3;
      win.wake = 4.5 + life() * 2;
      win.owl = life() < 0.08;
    }
  }

  const midTrees: Tree[] = [];
  for (let x = -1300; x < 1300; x += between(rng, 34, 78)) {
    const nearHouse = houses.some((h) => Math.abs(h.x - x) < h.w * 0.5 + 12);
    const behind = nearHouse || rng() < 0.45;
    if (nearHouse && rng() < 0.45) continue;
    midTrees.push({
      x,
      y: midHillY(x) + (behind ? -5 : between(rng, 6, 14)),
      h: between(rng, 46, 86),
      kind: rng() < 0.45 ? "conifer" : "round",
      tone: Math.floor(rng() * 9),
      flip: rng() < 0.5,
      delay: rng() * 5,
      sway: true,
    });
  }

  const farTrees: Tree[] = [];
  for (let x = -1300; x < 1300; x += between(rng, 12, 46)) {
    if (farHouses.some((h) => Math.abs(h.x - x) < 22)) continue;
    farTrees.push({
      x,
      y: farHillY(x) + 2,
      h: between(rng, 16, 32),
      kind: rng() < 0.7 ? "conifer" : "round",
      tone: Math.floor(rng() * 9),
      flip: rng() < 0.5,
      delay: 0,
      sway: false,
    });
  }

  const clouds: Cloud[] = Array.from({ length: 11 }, (_, i) => {
    const count = 4 + Math.floor(rng() * 3);
    return {
      y: between(rng, 30, 400),
      scale: between(rng, 0.8, 1.7),
      puffs: Array.from({ length: count }, (__, k) => ({
        x: CLOUD_BOX.w / 2 + (k - (count - 1) / 2) * 48 + between(rng, -8, 8),
        y: 92 - Math.sin(((k + 0.5) / count) * Math.PI) * 26 + between(rng, -6, 6),
        rx: between(rng, 52, 82),
        ry: between(rng, 28, 42),
      })),
      speed: between(rng, 0.7, 1.3),
      phase: (i * 0.618 + rng() * 0.1) % 1,
      threshold: 0.04 + (i / 11) * 0.72,
    };
  });

  const stars = Array.from({ length: 150 }, (_, i) => ({
    x: rng(),
    y: rng() ** 1.3 * 620,
    r: between(rng, 0.6, 1.9),
    twinkle: i % 8 === 0,
    delay: rng() * 6,
  }));

  const fog = Array.from({ length: 6 }, (_, i) => ({
    x: rng(),
    y: 540 + i * 62 + between(rng, -20, 20),
    w: between(rng, 700, 1100),
    h: between(rng, 170, 260),
    duration: between(rng, 38, 70),
    delay: rng() * 30,
  }));

  return { houses, farHouses, midTrees, farTrees, clouds, stars, fog };
};

let fixed: ReturnType<typeof buildFixed> | null = null;

export function buildScene(width: number): SceneLayout {
  fixed ??= buildFixed();
  const half = width / 2;
  const visible = (x: number, margin: number) => Math.abs(x) < half + margin;
  const place = <T extends { x: number }>(item: T): T => ({ ...item, x: item.x + half });

  const mid: MidItem[] = [
    ...fixed.houses.filter((h) => visible(h.x, 60)).map((h) => ({ type: "house" as const, item: place(h) })),
    ...fixed.midTrees.filter((t) => visible(t.x, 60)).map((t) => ({ type: "tree" as const, item: place(t) })),
  ].sort((a, b) => a.item.y - b.item.y);

  const rng = mulberry32(99);
  const perSide = width < 800 ? 1 : width < 1400 ? 2 : 3;
  const bigH = Math.min(210, Math.max(96, width * 0.13));
  const nearTrees: Tree[] = [];
  for (const dir of [-1, 1]) {
    for (let i = 0; i < perSide; i++) {
      const x = dir * (half - 24 - i * bigH * 0.55 - rng() * 24);
      nearTrees.push({
        x: x + half,
        y: nearHillY(x, half) + 10,
        h: bigH * between(rng, 0.75, 1.15) * (1 - i * 0.12),
        kind: (i + (dir > 0 ? 1 : 0)) % 2 === 0 ? "round" : "conifer",
        tone: Math.floor(rng() * 9),
        flip: rng() < 0.5,
        delay: rng() * 5,
        sway: true,
      });
    }
  }

  return {
    width,
    farMountains: ridgePath(width, farMountainY, 6),
    nearMountains: ridgePath(width, nearMountainY, 10),
    farHill: ridgePath(width, farHillY, 16),
    midHill: ridgePath(width, midHillY, 16),
    nearHill: ridgePath(width, (x) => nearHillY(x, half), 16),
    farTrees: fixed.farTrees.filter((t) => visible(t.x, 30)).map(place),
    farHouses: fixed.farHouses.filter((h) => visible(h.x, 40)).map(place),
    mid,
    nearTrees,
    clouds: fixed.clouds,
    stars: fixed.stars.map((s) => ({ ...s, x: s.x * width })),
    fog: fixed.fog.map((f) => ({ ...f, x: f.x * width - f.w / 2 })),
  };
}
