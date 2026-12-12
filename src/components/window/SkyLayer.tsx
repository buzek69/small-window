import type { SkyBody } from "@/lib/window/astro";
import { clamp, css, smoothstep } from "@/lib/window/color";
import { SCENE_HEIGHT } from "@/lib/window/frame";
import type { Lighting } from "@/lib/window/lighting";
import type { SceneLayout } from "@/lib/window/scene-layout";
import type { Atmosphere } from "@/lib/window/weather";

interface Props {
  layout: SceneLayout;
  lighting: Lighting;
  atmosphere: Atmosphere;
  sun: SkyBody;
  moon: SkyBody;
  moonPhase: number;
  southern: boolean;
}

const HORIZON = 570;

/** Maps a real sky position onto the painting: we look towards the sun's side of the sky. */
function skyPoint(body: SkyBody, width: number, southern: boolean) {
  let az = body.azimuth;
  // South of the equator the sun crosses the northern sky; the picture is mirrored
  // so that rising is still on the left and setting on the right.
  if (southern) az = 180 - (((az % 360) + 360) % 360);
  const x = width / 2 + clamp(az / 105, -1.3, 1.3) * width * 0.46;
  const a = body.altitude;
  const y = HORIZON - Math.sign(a) * (Math.min(Math.abs(a), 90) / 60) ** 0.75 * 450;
  return { x, y };
}

/** The lit part of the moon for a phase (0 new, 0.5 full, 1 new), drawn with its bright limb on the right. */
function moonShape(r: number, phase: number) {
  const p = phase <= 0.5 ? phase : 1 - phase;
  const rx = Math.abs(Math.cos(2 * Math.PI * p)) * r;
  const sweep = p < 0.25 ? 0 : 1;
  return `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${rx} ${r} 0 0 ${sweep} 0 ${-r}Z`;
}

export function SkyLayer({ layout, lighting, atmosphere, sun, moon, moonPhase, southern }: Props) {
  const { width } = layout;
  const sunAt = skyPoint(sun, width, southern);
  const moonAt = skyPoint(moon, width, southern);
  const hidden = clamp(atmosphere.cloud * 0.9 + lighting.murk * 0.6);
  const glow = smoothstep(-9, -1, sun.altitude) * (1 - hidden * 0.85);
  const disc = smoothstep(-2, 0.5, sun.altitude) * (1 - hidden);
  const twilight = clamp(1 - Math.abs(sun.altitude) / 11) * (1 - hidden * 0.8);
  const moonAlpha =
    smoothstep(-4, 1, moon.altitude) * (0.3 + 0.7 * lighting.nightness) * (1 - hidden * 0.9);
  const shape = moonShape(19, moonPhase);
  // The bright limb always faces the sun, wherever the sun is (even below the horizon).
  const towardsSun = (Math.atan2(sunAt.y - moonAt.y, sunAt.x - moonAt.x) * 180) / Math.PI;
  const sunColor = css(lighting.sun);
  const move = (p: { x: number; y: number }) => ({ transform: `translate(${p.x}px, ${p.y}px)` });

  return (
    <svg
      className="sw-layer"
      viewBox={`0 0 ${width} ${SCENE_HEIGHT}`}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="sw-sky" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="700">
          <stop offset="0" stopColor={css(lighting.skyTop)} />
          <stop offset="0.6" stopColor={css(lighting.skyMid)} />
          <stop offset="1" stopColor={css(lighting.skyLow)} />
        </linearGradient>
        <radialGradient id="sw-sun-glow">
          <stop offset="0" stopColor={sunColor} stopOpacity="0.75" />
          <stop offset="0.35" stopColor={sunColor} stopOpacity="0.28" />
          <stop offset="1" stopColor={sunColor} stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sw-moon-glow">
          <stop offset="0" stopColor="#f3efdc" stopOpacity="0.4" />
          <stop offset="1" stopColor="#f3efdc" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect x={-100} y={0} width={width + 200} height={SCENE_HEIGHT} fill="url(#sw-sky)" />

      <g opacity={lighting.starAlpha}>
        {layout.stars.map((s, i) => (
          <circle
            key={i}
            cx={s.x}
            cy={s.y}
            r={s.r}
            fill="#fff8e6"
            className={s.twinkle ? "sw-twinkle" : undefined}
            style={s.twinkle ? { animationDelay: `${-s.delay}s` } : undefined}
          />
        ))}
      </g>

      <ellipse
        className="sw-move"
        style={{ transform: `translate(${sunAt.x}px, ${HORIZON + 40}px)` }}
        rx={width * 0.55}
        ry={190}
        fill="url(#sw-sun-glow)"
        opacity={twilight * 0.8}
      />

      <g className="sw-move" style={move(sunAt)}>
        <circle r={300} fill="url(#sw-sun-glow)" opacity={glow} />
        <circle r={25} fill={sunColor} opacity={disc} />
      </g>

      <g className="sw-move" style={move(moonAt)} opacity={moonAlpha}>
        <circle r={80} fill="url(#sw-moon-glow)" />
        <g transform={`rotate(${towardsSun.toFixed(1)})`}>
          <circle r={19} fill="#f3efdc" opacity={0.1} />
          <path d={shape} fill="#f6f1de" />
        </g>
      </g>
    </svg>
  );
}
