/** Shared measurements for the window frame and the scene behind it (screen pixels). */
import { clamp } from "./color";

export const SCENE_HEIGHT = 1000;

export function frameMetrics(vw: number, vh: number) {
  const thickness = clamp(Math.min(vw, vh) * 0.035, 14, 34);
  const sill = clamp(vh * 0.085, 46, 88);
  const apron = clamp(vh * 0.04, 22, 36);
  const sillTop = vh - sill - apron;
  return {
    thickness,
    sill,
    apron,
    sillTop,
    pane: { x: thickness, y: thickness, w: vw - 2 * thickness, h: sillTop - thickness },
  };
}
export type FrameMetrics = ReturnType<typeof frameMetrics>;

/**
 * The scene is SCENE_HEIGHT units tall and as wide as the view needs, then
 * scaled to cover the area (bottom-aligned, centred), like "xMidYMax slice".
 */
export function sceneTransform(areaW: number, areaH: number) {
  const width = Math.round(clamp((SCENE_HEIGHT * areaW) / Math.max(areaH, 1), 520, 2400) / 20) * 20;
  const scale = Math.max(areaW / width, areaH / SCENE_HEIGHT);
  return { width, scale, ox: (areaW - width * scale) / 2, oy: areaH - SCENE_HEIGHT * scale };
}
export type SceneTransform = ReturnType<typeof sceneTransform>;
