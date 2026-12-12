/** Tiny colour and easing helpers used by the procedural scene. */
export type RGB = readonly [number, number, number];

export const WHITE: RGB = [255, 255, 255];

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Works with descending edges too: smoothstep(3, -8, x) is 1 at -8 and 0 at 3. */
export const smoothstep = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};

export const hex = (h: string): RGB => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

export const mix = (a: RGB, b: RGB, t: number): RGB => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];

export const mul = (a: RGB, b: RGB): RGB => [
  (a[0] * b[0]) / 255,
  (a[1] * b[1]) / 255,
  (a[2] * b[2]) / 255,
];

export const scale = (a: RGB, k: number): RGB => [
  clamp(a[0] * k, 0, 255),
  clamp(a[1] * k, 0, 255),
  clamp(a[2] * k, 0, 255),
];

export const luminance = (c: RGB) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];

/** A soft, slightly cool grey of the same brightness. */
export const greyOf = (c: RGB): RGB => {
  const l = luminance(c);
  return [l * 0.97, l, l * 1.05 > 255 ? 255 : l * 1.05];
};

export const css = (c: RGB, alpha = 1) => {
  const r = Math.round(c[0]);
  const g = Math.round(c[1]);
  const b = Math.round(c[2]);
  return alpha >= 1 ? `rgb(${r} ${g} ${b})` : `rgb(${r} ${g} ${b} / ${alpha.toFixed(3)})`;
};
