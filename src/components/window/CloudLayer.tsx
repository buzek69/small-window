import type { CSSProperties } from "react";
import { clamp, css } from "@/lib/window/color";
import { SCENE_HEIGHT, type SceneTransform } from "@/lib/window/frame";
import type { Lighting } from "@/lib/window/lighting";
import { CLOUD_BOX, type SceneLayout } from "@/lib/window/scene-layout";
import type { Atmosphere } from "@/lib/window/weather";

interface Props {
  layout: SceneLayout;
  lighting: Lighting;
  atmosphere: Atmosphere;
  transform: SceneTransform;
  /** km/h across the picture, signed */
  windX: number;
}

/**
 * Each cloud is its own little element so the browser can slide it across
 * the sky without repainting the whole scene.
 */
export function CloudLayer({ layout, lighting, atmosphere, transform, windX }: Props) {
  const { width } = layout;
  const light = css(lighting.cloudLight);
  const shade = css(lighting.cloudShade);
  const pace = 0.45 + atmosphere.wind / 18;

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
      <svg width="0" height="0" className="absolute">
        <defs>
          <radialGradient id="sw-puff-light">
            <stop offset="0" stopColor={light} stopOpacity="0.95" />
            <stop offset="0.55" stopColor={light} stopOpacity="0.7" />
            <stop offset="1" stopColor={light} stopOpacity="0" />
          </radialGradient>
          <radialGradient id="sw-puff-shade">
            <stop offset="0" stopColor={shade} stopOpacity="0.9" />
            <stop offset="0.6" stopColor={shade} stopOpacity="0.55" />
            <stop offset="1" stopColor={shade} stopOpacity="0" />
          </radialGradient>
        </defs>
      </svg>
      {layout.clouds.map((cloud, i) => {
        const w = CLOUD_BOX.w * cloud.scale;
        const leftwards = windX < 0;
        const from = leftwards ? width + 40 : -w - 40;
        const to = leftwards ? -w - 40 : width + 40;
        const duration = clamp((230 / pace) * cloud.speed, 36, 420);
        const style = {
          top: cloud.y,
          width: w,
          height: CLOUD_BOX.h * cloud.scale,
          opacity: atmosphere.cloud > cloud.threshold ? 1 : 0,
          transform: `translateX(${from + cloud.phase * (to - from)}px)`,
          "--sw-from": `${from}px`,
          "--sw-to": `${to}px`,
          animationDuration: `${duration}s`,
          animationDelay: `${-cloud.phase * duration}s`,
        } as CSSProperties;
        return (
          <svg key={i} className="sw-cloud" style={style} viewBox={`0 0 ${CLOUD_BOX.w} ${CLOUD_BOX.h}`}>
            {cloud.puffs.map((p, k) => (
              <ellipse key={`s${k}`} cx={p.x} cy={p.y + 14} rx={p.rx} ry={p.ry} fill="url(#sw-puff-shade)" />
            ))}
            {cloud.puffs.map((p, k) => (
              <ellipse key={`l${k}`} cx={p.x} cy={p.y} rx={p.rx * 0.92} ry={p.ry * 0.9} fill="url(#sw-puff-light)" />
            ))}
          </svg>
        );
      })}
    </div>
  );
}
