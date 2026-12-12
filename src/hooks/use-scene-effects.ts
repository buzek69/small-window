import { useCallback, useEffect, useRef, useState } from "react";
import { AmbientSound, type SoundMix } from "@/lib/window/audio";
import { clamp } from "@/lib/window/color";

/** Snow slowly gathers on the sill while it falls and slowly melts away afterwards. 0..1. */
export function useSnowPile(snow: number, snowCover: boolean) {
  const floor = snowCover ? 0.3 : 0;
  const [pile, setPile] = useState(floor);
  useEffect(() => {
    setPile((p) => Math.max(p, floor));
    const STEP_S = 3;
    const id = window.setInterval(() => {
      setPile((p) => clamp(p + (snow > 0.05 ? (snow * STEP_S) / 150 : -STEP_S / 300), floor, 1));
    }, STEP_S * 1000);
    return () => window.clearInterval(id);
  }, [snow, floor]);
  return pile;
}

/** Counts rare lightning strikes while a storm is active. */
export function useLightning(active: boolean, onStrike: () => void) {
  const [strikes, setStrikes] = useState(0);
  const callback = useRef(onStrike);
  useEffect(() => {
    callback.current = onStrike;
  }, [onStrike]);
  useEffect(() => {
    if (!active) return;
    let id = 0;
    const schedule = (delay: number) => {
      id = window.setTimeout(() => {
        setStrikes((n) => n + 1);
        callback.current();
        schedule(9000 + Math.random() * 16000);
      }, delay);
    };
    schedule(2500 + Math.random() * 3000);
    return () => window.clearTimeout(id);
  }, [active]);
  return active ? strikes : 0;
}

/** Ambient sound, off until the visitor turns it on. */
export function useAmbientSound(mix: SoundMix) {
  const engine = useRef<AmbientSound | null>(null);
  const latest = useRef(mix);
  const [on, setOn] = useState(false);

  useEffect(() => {
    latest.current = mix;
    engine.current?.update(mix);
  }, [mix]);

  useEffect(() => () => engine.current?.dispose(), []);

  const toggle = useCallback(() => {
    if (engine.current) {
      engine.current.dispose();
      engine.current = null;
      setOn(false);
    } else {
      // Created inside the click so browsers allow the sound to start.
      engine.current = new AmbientSound();
      engine.current.update(latest.current);
      setOn(true);
    }
  }, []);

  const thunder = useCallback(() => engine.current?.thunder(), []);
  return { on, toggle, thunder };
}
