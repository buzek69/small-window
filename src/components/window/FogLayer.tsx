import type { CSSProperties } from "react";
import { css } from "@/lib/window/color";
import { SCENE_HEIGHT, type SceneTransform } from "@/lib/window/frame";
import type { Lighting } from "@/lib/window/lighting";
import type { SceneLayout } from "@/lib/window/scene-layout";

interface Props {
  layout: SceneLayout;
  lighting: Lighting;
  transform: SceneTransform;
}

/** Soft banks of mist that drift slowly in front of the hills. */
export function FogLayer({ layout, lighting, transform }: Props) {
  const amount = lighting.murk;
  const color = css(lighting.haze);
  return (
    <div
      className="sw-scaled"
      aria-hidden="true"
      style={
        {
          width: layout.width,
          height: SCENE_HEIGHT,
          transform: `translate(${transform.ox}px, ${transform.oy}px) scale(${transform.scale})`,
          "--sw-fog": color,
        } as CSSProperties
      }
    >
      <div className="sw-fog-veil" style={{ opacity: amount * 0.32 }} />
      {layout.fog.map((f, i) => (
        <div
          key={i}
          className="sw-fog-puff"
          style={{
            left: f.x,
            top: f.y - f.h / 2,
            width: f.w,
            height: f.h,
            opacity: amount * 0.85,
            animationDuration: `${f.duration}s`,
            animationDelay: `${-f.delay}s`,
          }}
        />
      ))}
    </div>
  );
}
