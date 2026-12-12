import { clamp, css, mix, scale } from "@/lib/window/color";
import type { FrameMetrics } from "@/lib/window/frame";
import type { Lighting } from "@/lib/window/lighting";
import { BASE } from "@/lib/window/palette";

interface Props {
  width: number;
  height: number;
  frame: FrameMetrics;
  lighting: Lighting;
  /** 0..1: how much snow has gathered on the outer sill. */
  snowPile: number;
  /** Whether the cat is sitting on the sill. */
  cat: boolean;
}

const LEAVES = [
  { angle: -64, length: 56 },
  { angle: -40, length: 78 },
  { angle: -19, length: 94 },
  { angle: 3, length: 102 },
  { angle: 25, length: 88 },
  { angle: 47, length: 72 },
  { angle: 68, length: 52 },
];

function leafPath(angle: number, length: number) {
  const a = (angle * Math.PI) / 180;
  const tx = Math.sin(a) * length;
  const ty = -Math.cos(a) * length * (1 - Math.abs(angle) / 260);
  const nx = Math.cos(a) * length * 0.16;
  const ny = Math.sin(a) * length * 0.16;
  const mx = tx * 0.5;
  const my = ty * 0.62;
  return `M0 0Q${mx - nx} ${my - ny} ${tx} ${ty}Q${mx + nx} ${my + ny} 0 0Z`;
}

function snowPath(x0: number, x1: number, baseY: number, maxH: number) {
  let d = `M${x0} ${baseY}`;
  for (let x = x0; x <= x1; x += 12) {
    const bump = 0.72 + 0.16 * Math.sin(x / 47) + 0.12 * Math.sin(x / 19 + 1.3);
    d += `L${x} ${(baseY - maxH * bump).toFixed(1)}`;
  }
  return `${d}L${x1} ${baseY}Z`;
}

/** The cosy indoor foreground: frame, glazing bars, sill and a small plant. */
export function WindowFrame({ width, height, frame, lighting, snowPile, cat }: Props) {
  const { thickness: t, pane, sillTop, sill, apron } = frame;
  const night = lighting.nightness * 0.85 + (1 - lighting.daylight) * 0.1;
  const wood = mix(BASE.wood, BASE.woodNight, night);
  const sillColor = mix(BASE.sill, BASE.sillNight, night);
  const apronColor = mix(BASE.apron, BASE.apronNight, night);
  const indoor = (c: typeof BASE.pot) => mix(c, scale(c, 0.3), night * 0.8);
  const bar = Math.max(7, t * 0.42);
  const barY = pane.y + pane.h * 0.3;
  const k = clamp(Math.min(width, height) / 720, 0.72, 1.45);
  const potX = width * (width < height ? 0.74 : 0.72);
  const potY = sillTop + Math.min(16, sill * 0.24);
  const snowMax = clamp(height * 0.045, 16, 40);

  return (
    <svg className="sw-layer" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <defs>
        <linearGradient id="sw-wood" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={css(scale(wood, 1.12))} />
          <stop offset="1" stopColor={css(scale(wood, 0.88))} />
        </linearGradient>
        <linearGradient id="sw-sill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={css(scale(sillColor, 1.18))} />
          <stop offset="1" stopColor={css(scale(sillColor, 0.86))} />
        </linearGradient>
        <linearGradient id="sw-glass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.07" />
          <stop offset="0.4" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#1a0f08" stopOpacity="0.12" />
        </linearGradient>
      </defs>

      <rect x={pane.x} y={pane.y} width={pane.w} height={pane.h} fill="url(#sw-glass)" />

      <path
        d={snowPath(pane.x, pane.x + pane.w, sillTop, snowMax)}
        fill={css(lighting.shade(BASE.snow, 0))}
        style={{
          transformOrigin: `0px ${sillTop}px`,
          transform: `scaleY(${snowPile.toFixed(3)})`,
          transition: "transform 3s linear, fill 1.8s ease",
        }}
      />

      {/* Glazing bars */}
      <rect x={width / 2 - bar / 2} y={pane.y} width={bar} height={pane.h} fill="url(#sw-wood)" />
      <rect x={pane.x} y={barY - bar / 2} width={pane.w} height={bar} fill="url(#sw-wood)" />

      {/* Frame */}
      <path
        fillRule="evenodd"
        fill="url(#sw-wood)"
        d={`M0 0H${width}V${sillTop}H0ZM${pane.x} ${pane.y}V${sillTop}H${pane.x + pane.w}V${pane.y}Z`}
      />
      <rect
        x={pane.x}
        y={pane.y}
        width={pane.w}
        height={pane.h + 2}
        fill="none"
        stroke={css(scale(wood, 0.6))}
        strokeOpacity={0.7}
        strokeWidth={2}
      />
      <rect
        x={pane.x - 3}
        y={pane.y - 3}
        width={pane.w + 6}
        height={pane.h + 6}
        fill="none"
        stroke={css(scale(wood, 1.3))}
        strokeOpacity={0.35}
        strokeWidth={1.5}
      />

      {/* Sill and the wall below it */}
      <rect x={0} y={sillTop + sill} width={width} height={apron + 1} fill={css(apronColor)} />
      <rect x={0} y={sillTop} width={width} height={sill} fill="url(#sw-sill)" />
      <rect x={0} y={sillTop} width={width} height={2} fill={css(scale(sillColor, 1.4))} opacity={0.5} />
      <rect x={0} y={sillTop + sill - 5} width={width} height={5} fill={css(scale(sillColor, 0.62))} />

      {/* The cat hops up from behind the sill, sits looking out, and slips away again. */}
      <clipPath id="sw-cat-clip">
        <rect x={0} y={0} width={width} height={sillTop + 3} />
      </clipPath>
      <g clipPath="url(#sw-cat-clip)">
        <g transform={`translate(${width * 0.29} ${sillTop + 3}) scale(${k})`}>
          <g className="sw-cat" data-here={cat} fill={css(indoor(BASE.cat))}>
            <path
              className="sw-cat-tail"
              d="M13 -5C34 -3 39 -22 29 -31"
              fill="none"
              stroke={css(indoor(BASE.cat))}
              strokeWidth={5}
              strokeLinecap="round"
            />
            <path d="M-16 0C-21 -20 -12 -37 0 -39C12 -37 21 -20 16 0Z" />
            <circle cx={0} cy={-45} r={11} />
            <path d="M-10.5 -49L-9 -63L-1.5 -54Z" />
            <path d="M10.5 -49L9 -63L1.5 -54Z" />
          </g>
        </g>
      </g>

      {/* Plant */}
      <g transform={`translate(${potX} ${potY}) scale(${k})`}>
        <ellipse cx={2} cy={37} rx={30} ry={5} fill="#000" opacity={0.22} />
        <g transform="translate(0 -4)">
          {LEAVES.map((leaf, i) => (
            <path
              key={i}
              d={leafPath(leaf.angle, leaf.length)}
              fill={css(indoor(i % 2 === 0 ? BASE.leaf : BASE.leafLight))}
            />
          ))}
        </g>
        <path d="M-21 0H21L16 36H-16Z" fill={css(indoor(BASE.pot))} />
        <path d="M4 0H21L16 36H7Z" fill="#000" opacity={0.14} />
        <rect x={-24} y={-5} width={48} height={9} rx={3} fill={css(indoor(scale(BASE.pot, 1.12)))} />
      </g>
    </svg>
  );
}
