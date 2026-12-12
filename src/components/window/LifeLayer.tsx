import { useMemo, type CSSProperties, type ReactNode } from "react";
import type { Flock, ShootingStar } from "@/hooks/use-scene-effects";
import { clamp, css, hex } from "@/lib/window/color";
import { SCENE_HEIGHT, type SceneTransform } from "@/lib/window/frame";
import type { Lighting } from "@/lib/window/lighting";
import { BASE } from "@/lib/window/palette";
import { mulberry32 } from "@/lib/window/random";

/** A layer in scene units, lined up with the painted layers. */
function Scaled({ width, transform, children }: { width: number; transform: SceneTransform; children: ReactNode }) {
  return (
    <div
      className="sw-scaled"
      aria-hidden="true"
      style={{
        width,
        height: SCENE_HEIGHT,
        transform: `translate(${transform.ox}px, ${transform.oy}px) scale(${transform.scale})`,
      }}
    >
      {children}
    </div>
  );
}

const BIRD = hex("#3a3f4a");
const FORMATION = [
  [0, 0],
  [-17, -9],
  [-18, 10],
  [-35, -18],
  [-37, 19],
  [-54, -26],
  [-52, 30],
] as const;

interface SkyLifeProps {
  width: number;
  transform: SceneTransform;
  lighting: Lighting;
  star: ShootingStar | null;
  flock: Flock | null;
}

/** Rare things in the sky: a shooting star, a passing flock of birds. */
export function SkyLife({ width, transform, lighting, star, flock }: SkyLifeProps) {
  return (
    <Scaled width={width} transform={transform}>
      {star && (
        <div
          key={star.id}
          className="absolute"
          style={{
            left: star.x * width,
            top: star.y,
            transform: `scaleX(${star.toLeft ? -1 : 1}) rotate(${star.angle}deg)`,
          }}
        >
          <div className="sw-shooting-star" />
        </div>
      )}
      {flock && (
        <div
          key={flock.id}
          className="sw-flock"
          style={
            {
              top: flock.y,
              "--sw-from": `${flock.toLeft ? width + 80 : -80}px`,
              "--sw-to": `${flock.toLeft ? -80 : width + 80}px`,
              animationDuration: `${flock.duration}s`,
            } as CSSProperties
          }
        >
          <svg
            width="1"
            height="1"
            overflow="visible"
            style={{ transform: `scale(${flock.toLeft ? -1.3 : 1.3}, 1.3)` }}
            fill="none"
            stroke={css(lighting.shade(BIRD, 0.35))}
            strokeWidth="1.5"
            strokeLinecap="round"
          >
            {FORMATION.slice(0, flock.count).map(([x, y], i) => (
              <g key={i} transform={`translate(${x} ${y})`}>
                <path
                  className="sw-flap"
                  d="M-6 -1Q-3 -5 0 0Q3 -5 6 -1"
                  style={{ animationDelay: `${-i * 0.13}s` }}
                />
              </g>
            ))}
          </svg>
        </div>
      )}
    </Scaled>
  );
}

interface LeavesProps {
  width: number;
  transform: SceneTransform;
  lighting: Lighting;
  /** km/h across the picture, signed */
  windX: number;
}

/** A few autumn leaves tumbling past the window. */
export function FallingLeaves({ width, transform, lighting, windX }: LeavesProps) {
  const leaves = useMemo(() => {
    const rng = mulberry32(31);
    return Array.from({ length: 9 }, (_, i) => ({
      x: rng(),
      size: 7 + rng() * 5,
      duration: 9 + rng() * 8,
      delay: rng() * 17,
      tone: i % 3,
    }));
  }, []);
  const tones = BASE.foliage.autumn.map((c) => css(lighting.shade(c, 0.08)));
  const drift = clamp(windX * 14, -800, 800);

  return (
    <Scaled width={width} transform={transform}>
      {leaves.map((leaf, i) => (
        <div
          key={i}
          className="sw-leaf"
          style={
            {
              left: leaf.x * width - drift / 2,
              width: leaf.size,
              height: leaf.size * 0.62,
              background: tones[leaf.tone],
              "--sw-leaf-dx": `${drift}px`,
              animationDuration: `${leaf.duration}s`,
              animationDelay: `${-leaf.delay}s`,
            } as CSSProperties
          }
        />
      ))}
    </Scaled>
  );
}
