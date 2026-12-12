/**
 * Sun and moon positions (after the well-known SunCalc formulas).
 * Angles are returned in degrees. Azimuth is measured from south, positive
 * towards the west, so a negative azimuth means "before solar noon".
 */
const RAD = Math.PI / 180;
const DAY_MS = 86_400_000;
const J1970 = 2440588;
const J2000 = 2451545;
const OBLIQUITY = RAD * 23.4397;
const { sin, cos, tan, asin, atan2, acos } = Math;

export interface SkyBody {
  altitude: number;
  azimuth: number;
}

const toDays = (date: Date) => date.valueOf() / DAY_MS - 0.5 + J1970 - J2000;
const rightAscension = (l: number, b: number) =>
  atan2(sin(l) * cos(OBLIQUITY) - tan(b) * sin(OBLIQUITY), cos(l));
const declination = (l: number, b: number) =>
  asin(sin(b) * cos(OBLIQUITY) + cos(b) * sin(OBLIQUITY) * sin(l));
const siderealTime = (d: number, lw: number) => RAD * (280.16 + 360.9856235 * d) - lw;

function sunCoords(d: number) {
  const M = RAD * (357.5291 + 0.98560028 * d);
  const C = RAD * (1.9148 * sin(M) + 0.02 * sin(2 * M) + 0.0003 * sin(3 * M));
  const L = M + C + RAD * 102.9372 + Math.PI;
  return { dec: declination(L, 0), ra: rightAscension(L, 0) };
}

function moonCoords(d: number) {
  const L = RAD * (218.316 + 13.176396 * d);
  const M = RAD * (134.963 + 13.064993 * d);
  const F = RAD * (93.272 + 13.22935 * d);
  const l = L + RAD * 6.289 * sin(M);
  const b = RAD * 5.128 * sin(F);
  return { ra: rightAscension(l, b), dec: declination(l, b), dist: 385001 - 20905 * cos(M) };
}

function horizontal(d: number, lat: number, lon: number, ra: number, dec: number): SkyBody {
  const phi = RAD * lat;
  const H = siderealTime(d, RAD * -lon) - ra;
  return {
    altitude: asin(sin(phi) * sin(dec) + cos(phi) * cos(dec) * cos(H)) / RAD,
    azimuth: atan2(sin(H), cos(H) * sin(phi) - tan(dec) * cos(phi)) / RAD,
  };
}

export function sunPosition(date: Date, lat: number, lon: number): SkyBody {
  const d = toDays(date);
  const c = sunCoords(d);
  return horizontal(d, lat, lon, c.ra, c.dec);
}

export function moonPosition(date: Date, lat: number, lon: number): SkyBody {
  const d = toDays(date);
  const c = moonCoords(d);
  return horizontal(d, lat, lon, c.ra, c.dec);
}

/** fraction: lit part of the disc (0..1). phase: 0 new, 0.25 first quarter, 0.5 full. */
export function moonPhase(date: Date) {
  const d = toDays(date);
  const s = sunCoords(d);
  const m = moonCoords(d);
  const sunDist = 149598000;
  const phi = acos(sin(s.dec) * sin(m.dec) + cos(s.dec) * cos(m.dec) * cos(s.ra - m.ra));
  const inc = atan2(sunDist * sin(phi), m.dist - sunDist * cos(phi));
  const angle = atan2(
    cos(s.dec) * sin(s.ra - m.ra),
    sin(s.dec) * cos(m.dec) - cos(s.dec) * sin(m.dec) * cos(s.ra - m.ra),
  );
  return {
    fraction: (1 + cos(inc)) / 2,
    phase: 0.5 + (0.5 * inc * (angle < 0 ? -1 : 1)) / Math.PI,
  };
}
