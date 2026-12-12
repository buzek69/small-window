import { useMemo, type CSSProperties } from "react";
import { clamp, css, mix, scale, WHITE, type RGB } from "@/lib/window/color";
import { SCENE_HEIGHT } from "@/lib/window/frame";
import type { Lighting } from "@/lib/window/lighting";
import { BASE, pick, type Season } from "@/lib/window/palette";
import type { House, SceneLayout, Tree } from "@/lib/window/scene-layout";
import { isWindowLit } from "@/lib/window/view";
import type { Atmosphere } from "@/lib/window/weather";

interface Props {
  layout: SceneLayout;
  lighting: Lighting;
  atmosphere: Atmosphere;
  season: Season;
  duskLevel: number;
  localHour: number;
  /** km/h across the picture, signed */
  windX: number;
  smoke: boolean;
}

/** How far away each layer is: 0 is right outside, 1 is the horizon. */
const DEPTH = { farMountain: 0.7, nearMountain: 0.5, farHill: 0.32, mid: 0.16, near: 0.04 } as const;

function buildPaint(lighting: Lighting, snowCover: boolean, season: Season) {
  const tint = (base: RGB, depth: number) => css(lighting.shade(base, depth));
  const snowy = (base: RGB, amount: number) => (snowCover ? mix(base, BASE.snow, amount) : base);
  const ground = (base: RGB, depth: number, snow: number) => {
    const b = snowy(base, snow);
    return { top: tint(mix(b, WHITE, 0.12), depth), bottom: tint(scale(b, 0.88), depth * 0.85) };
  };
  const trees = (depth: number) => ({
    conifer: tint(snowy(BASE.conifer, 0.2), depth),
    coniferLight: tint(snowy(BASE.coniferLight, 0.3), depth),
    trunk: tint(BASE.trunk, depth),
    foliage: BASE.foliage[season].map((c) => tint(snowy(c, 0.25), depth)),
    snow: tint(BASE.snow, depth),
  });
  const grass = BASE.grass[season];
  const capAmount = snowCover || season === "winter" ? 1 : season === "summer" ? 0.4 : 0.7;
  return {
    tint,
    snowy,
    farMountain: ground(BASE.farMountain, DEPTH.farMountain, 0.35),
    snowCap: tint(BASE.snow, DEPTH.farMountain * 0.7),
    snowCapAmount: capAmount,
    nearMountain: ground(BASE.nearMountain, DEPTH.nearMountain, 0.5),
    farHill: ground(mix(grass, BASE.nearMountain, 0.25), DEPTH.farHill, 0.85),
    midHill: ground(grass, DEPTH.mid, 0.9),
    nearHill: ground(scale(grass, 0.82), DEPTH.near, 0.9),
    trees: { far: trees(DEPTH.farHill), mid: trees(DEPTH.mid), near: trees(DEPTH.near) },
    windowLit: css(mix(BASE.windowLit, lighting.haze, lighting.murk * 0.35)),
    // Smoke is a warm grey, lifted a little so it still reads against snow and at night.
    smoke: css(mix(lighting.shade(BASE.smoke, 0.2), WHITE, 0.2)),
  };
}
type Paint = ReturnType<typeof buildPaint>;
type TreePaint = Paint["trees"]["mid"];

function TreeShape({ tree, paint, bare, snow }: { tree: Tree; paint: TreePaint; bare: boolean; snow: boolean }) {
  const h = tree.h;
  let body;
  if (tree.kind === "conifer") {
    const tiers = [
      { base: -h * 0.12, half: h * 0.26, top: -h * 0.6 },
      { base: -h * 0.38, half: h * 0.2, top: -h * 0.82 },
      { base: -h * 0.62, half: h * 0.14, top: -h },
    ];
    body = (
      <>
        <rect x={-h * 0.04} y={-h * 0.2} width={h * 0.08} height={h * 0.2} fill={paint.trunk} />
        {tiers.map((t, i) => (
          <g key={i}>
            <polygon
              points={`${-t.half},${t.base} 0,${t.top} ${t.half},${t.base}`}
              fill={i % 2 === 0 ? paint.conifer : paint.coniferLight}
            />
            {snow && (
              <polygon
                points={`${-t.half * 0.5},${t.top + (t.base - t.top) * 0.5} 0,${t.top} ${t.half * 0.42},${t.top + (t.base - t.top) * 0.42}`}
                fill={paint.snow}
                opacity={0.85}
              />
            )}
          </g>
        ))}
      </>
    );
  } else if (bare) {
    const twig = (x1: number, y1: number, x2: number, y2: number, w: number) => (
      <>
        <line x1={x1 * h} y1={y1 * h} x2={x2 * h} y2={y2 * h} strokeWidth={w * h} />
        {snow && x1 !== x2 && (
          <line
            x1={x1 * h}
            y1={(y1 - w * 0.55) * h}
            x2={x2 * h}
            y2={(y2 - w * 0.55) * h}
            strokeWidth={w * h * 0.55}
            stroke={paint.snow}
          />
        )}
      </>
    );
    body = (
      <g stroke={paint.foliage[tree.tone % 3] ?? paint.trunk} strokeLinecap="round" fill="none">
        {twig(0, 0, 0, -0.56, 0.07)}
        {twig(0, -0.34, -0.22, -0.7, 0.035)}
        {twig(0, -0.42, 0.2, -0.78, 0.035)}
        {twig(0, -0.55, -0.06, -0.95, 0.03)}
        {twig(0, -0.55, 0.12, -0.9, 0.03)}
        {twig(-0.12, -0.54, -0.28, -0.6, 0.022)}
        {twig(0.1, -0.6, 0.27, -0.62, 0.022)}
        {twig(-0.03, -0.75, -0.16, -0.88, 0.02)}
      </g>
    );
  } else {
    const fill = paint.foliage[tree.tone % 3] ?? paint.conifer;
    const lighter = paint.foliage[(tree.tone + 1) % 3] ?? fill;
    body = (
      <>
        <rect x={-h * 0.045} y={-h * 0.5} width={h * 0.09} height={h * 0.5} fill={paint.trunk} />
        <circle cx={-h * 0.18} cy={-h * 0.52} r={h * 0.22} fill={fill} />
        <circle cx={h * 0.17} cy={-h * 0.54} r={h * 0.22} fill={fill} />
        <circle cx={0} cy={-h * 0.66} r={h * 0.32} fill={fill} />
        <circle cx={-h * 0.08} cy={-h * 0.74} r={h * 0.17} fill={lighter} opacity={0.55} />
        {snow && <ellipse cx={0} cy={-h * 0.9} rx={h * 0.2} ry={h * 0.07} fill={paint.snow} opacity={0.8} />}
      </>
    );
  }
  return (
    <g transform={`translate(${tree.x} ${tree.y})${tree.flip ? " scale(-1 1)" : ""}`}>
      {tree.sway ? (
        <g className="sw-sway" style={{ animationDelay: `${-tree.delay}s` }}>
          {body}
        </g>
      ) : (
        body
      )}
    </g>
  );
}

interface HouseProps {
  house: House;
  paint: Paint;
  duskLevel: number;
  localHour: number;
  snow: boolean;
  /** Path of the smoke plume, or null when nobody is heating. */
  plume: string | null;
}

function HouseShape({ house, paint, duskLevel, localHour, snow, plume }: HouseProps) {
  const { w, h, roofH } = house;
  const depth = house.far ? DEPTH.farHill : DEPTH.mid;
  const church = house.style === "church";
  const wallBase = church ? BASE.churchWall : pick(BASE.walls, house.wall);
  const roofBase = church ? BASE.churchRoof : pick(BASE.roofs, house.roof);
  const wall = paint.tint(wallBase, depth);
  const wallShade = paint.tint(scale(wallBase, 0.86), depth);
  const roof = paint.tint(paint.snowy(roofBase, 0.78), depth);
  const roofDark = paint.tint(scale(roofBase, 0.75), depth);
  const dark = paint.tint(BASE.windowDark, depth);
  const half = w / 2;

  return (
    <g transform={`translate(${house.x} ${house.y}) scale(${house.scale})`}>
      {church && (
        <>
          <rect x={-half - 13} y={-88} width={22} height={94} fill={wall} />
          <rect x={-half + 1} y={-88} width={8} height={94} fill={wallShade} />
          <polygon points={`${-half - 16},-88 ${-half - 2},-134 ${-half + 12},-88`} fill={roof} />
          <circle cx={-half - 2} cy={-136} r={2.4} fill={roofDark} />
        </>
      )}
      {house.chimney && <rect x={w * 0.18} y={-h - roofH * 0.8} width={7} height={roofH * 0.7} fill={roofDark} />}
      <rect x={-half} y={-h} width={w} height={h + 8} fill={wall} />
      <rect x={w * 0.14} y={-h} width={w * 0.36} height={h + 8} fill={wallShade} />
      {house.style === "side" ? (
        <polygon
          points={`${-half - 4},${-h} ${-half + 7},${-h - roofH * 0.8} ${half - 7},${-h - roofH * 0.8} ${half + 4},${-h}`}
          fill={roof}
          stroke={roofDark}
          strokeWidth={1.2}
          strokeLinejoin="round"
        />
      ) : (
        <polygon
          points={`${-half - 5},${-h} 0,${-h - roofH} ${half + 5},${-h}`}
          fill={roof}
          stroke={roofDark}
          strokeWidth={1.2}
          strokeLinejoin="round"
        />
      )}
      <rect x={house.doorX - 4} y={-14} width={8} height={16} rx={church ? 4 : 1} fill={paint.tint(BASE.door, depth)} />
      {house.windows.map((win, i) => {
        const lit = isWindowLit(win, duskLevel, localHour);
        return (
          <g key={i}>
            <circle cx={win.x} cy={win.y + 4.5} r={15} fill="url(#sw-window-glow)" opacity={lit ? 1 : 0} />
            <rect
              x={win.x - 4}
              y={win.y}
              width={8}
              height={church ? 12 : 9}
              rx={church ? 4 : 1}
              fill={lit ? paint.windowLit : dark}
            />
          </g>
        );
      })}
      {house.smoke && (
        <g
          transform={`translate(${w * 0.18 + 3.5} ${-h - roofH * 0.8})`}
          fill="none"
          stroke="url(#sw-smoke-fade)"
          strokeLinecap="round"
          opacity={plume ? 1 : 0}
        >
          <path d={plume ?? "M0 0"} strokeWidth={2} opacity={0.45} />
          <path d={plume ?? "M0 0"} strokeWidth={4.5} opacity={0.6} className="sw-smoke" />
        </g>
      )}
      {snow && !church && house.style === "side" && (
        <rect x={-half + 5} y={-h - roofH * 0.8 - 2} width={w - 10} height={4} rx={2} fill={paint.trees.mid.snow} />
      )}
    </g>
  );
}

/** A thin curl of smoke that leans further over the harder the wind blows. */
function plumePath(windX: number) {
  const dx = clamp(windX * 1.5, -90, 90);
  const rise = 64 - Math.min(34, Math.abs(windX) * 0.6);
  const curl = dx >= 0 ? 6 : -6;
  return (
    `M0 0C4 ${-rise * 0.2} ${-5 + dx * 0.1} ${-rise * 0.38} ${dx * 0.3} ${-rise * 0.55}` +
    `S${dx * 0.7 + curl} ${-rise * 0.8} ${dx} ${-rise}`
  );
}

export function LandLayer({ layout, lighting, atmosphere, season, duskLevel, localHour, windX, smoke }: Props) {
  const snow = atmosphere.snowCover;
  const paint = useMemo(() => buildPaint(lighting, snow, season), [lighting, snow, season]);
  const bare = season === "winter";
  const { width } = layout;
  const wind = atmosphere.wind;
  const lean = windX < 0 ? -1 : 1;
  const vars = {
    "--sw-sway-amp": `${lean * clamp(0.5 + wind * 0.11, 0.5, 7)}deg`,
    "--sw-sway-dur": `${clamp(5 - wind * 0.06, 1.5, 5)}s`,
  } as CSSProperties;
  const plume = smoke ? plumePath(windX) : null;
  const houseProps = { paint, duskLevel, localHour, snow, plume };

  const gradient = (id: string, c: { top: string; bottom: string }, stop = 0.5) => (
    <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor={c.top} />
      <stop offset={stop} stopColor={c.bottom} />
    </linearGradient>
  );

  return (
    <svg
      className="sw-layer"
      style={vars}
      viewBox={`0 0 ${width} ${SCENE_HEIGHT}`}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <defs>
        {gradient("sw-far-mountain", paint.farMountain, 0.45)}
        {gradient("sw-near-mountain", paint.nearMountain, 0.35)}
        {gradient("sw-far-hill", paint.farHill, 0.4)}
        {gradient("sw-mid-hill", paint.midHill, 0.6)}
        {gradient("sw-near-hill", paint.nearHill, 0.9)}
        <linearGradient id="sw-snow-cap" gradientUnits="userSpaceOnUse" x1="0" y1="395" x2="0" y2="545">
          <stop offset="0" stopColor={paint.snowCap} stopOpacity="1" />
          <stop offset="0.45" stopColor={paint.snowCap} stopOpacity="0.75" />
          <stop offset="1" stopColor={paint.snowCap} stopOpacity="0" />
        </linearGradient>
        <linearGradient id="sw-smoke-fade" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={paint.smoke} stopOpacity="0.9" />
          <stop offset="1" stopColor={paint.smoke} stopOpacity="0" />
        </linearGradient>
        <radialGradient id="sw-window-glow">
          <stop offset="0" stopColor={paint.windowLit} stopOpacity="0.55" />
          <stop offset="1" stopColor={paint.windowLit} stopOpacity="0" />
        </radialGradient>
      </defs>

      <path d={layout.farMountains} fill="url(#sw-far-mountain)" />
      <path d={layout.farMountains} fill="url(#sw-snow-cap)" opacity={paint.snowCapAmount} />
      <path d={layout.nearMountains} fill="url(#sw-near-mountain)" />

      <path d={layout.farHill} fill="url(#sw-far-hill)" />
      {layout.farTrees.map((t, i) => (
        <TreeShape key={i} tree={t} paint={paint.trees.far} bare={bare} snow={snow} />
      ))}
      {layout.farHouses.map((h, i) => (
        <HouseShape key={i} house={h} {...houseProps} />
      ))}

      <path d={layout.midHill} fill="url(#sw-mid-hill)" />
      {layout.mid.map((entry, i) =>
        entry.type === "house" ? (
          <HouseShape key={i} house={entry.item} {...houseProps} />
        ) : (
          <TreeShape key={i} tree={entry.item} paint={paint.trees.mid} bare={bare} snow={snow} />
        ),
      )}

      <path d={layout.nearHill} fill="url(#sw-near-hill)" />
      {layout.nearTrees.map((t, i) => (
        <TreeShape key={i} tree={t} paint={paint.trees.near} bare={bare} snow={snow} />
      ))}
    </svg>
  );
}
