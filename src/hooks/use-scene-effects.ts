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

export interface ShootingStar {
  id: number;
  /** 0..1 across the scene */
  x: number;
  y: number;
  angle: number;
  toLeft: boolean;
}
export interface Flock {
  id: number;
  y: number;
  toLeft: boolean;
  duration: number;
  count: number;
}

const seconds = (lo: number, hi: number) => (lo + Math.random() * (hi - lo)) * 1000;

/** Calls `fire` now and then while `active`: first after `first`, then every `every` (ranges in seconds). */
function useOccasionally(active: boolean, fire: () => void, first: [number, number], every: [number, number]) {
  const callback = useRef(fire);
  useEffect(() => {
    callback.current = fire;
  }, [fire]);
  const [firstLo, firstHi] = first;
  const [everyLo, everyHi] = every;
  useEffect(() => {
    if (!active) return;
    let id = 0;
    const plan = (delay: number) => {
      id = window.setTimeout(() => {
        callback.current();
        plan(seconds(everyLo, everyHi));
      }, delay);
    };
    plan(seconds(firstLo, firstHi));
    return () => window.clearTimeout(id);
  }, [active, firstLo, firstHi, everyLo, everyHi]);
}

/**
 * Rare delights: a shooting star on clear nights, a flock of birds on clear
 * days, and a cat that visits the sill at night. Each can also be called up by hand.
 */
export function useDelights(when: { clearNight: boolean; clearDay: boolean; night: boolean; reduced: boolean }) {
  const [star, setStar] = useState<ShootingStar | null>(null);
  const [flock, setFlock] = useState<Flock | null>(null);
  const [cat, setCat] = useState(false);

  const shootStar = useCallback(() => {
    setStar({
      id: Date.now(),
      x: 0.12 + Math.random() * 0.76,
      y: 50 + Math.random() * 230,
      angle: 16 + Math.random() * 26,
      toLeft: Math.random() < 0.5,
    });
  }, []);

  const sendBirds = useCallback(() => {
    setFlock({
      id: Date.now(),
      y: 130 + Math.random() * 220,
      toLeft: Math.random() < 0.5,
      duration: 22 + Math.random() * 12,
      count: 4 + Math.floor(Math.random() * 4),
    });
  }, []);

  const toggleCat = useCallback(() => setCat((here) => !here), []);

  // Moving delights are skipped for visitors who ask for less motion.
  useOccasionally(when.clearNight && !when.reduced, shootStar, [40, 150], [120, 300]);
  useOccasionally(when.clearDay && !when.reduced, sendBirds, [25, 90], [90, 260]);

  // The cat comes, sits for a minute or two, and wanders off again.
  const catTurn = useCallback(() => {
    setCat(true);
    window.setTimeout(() => setCat(false), seconds(70, 160));
  }, []);
  useOccasionally(when.night, catTurn, [50, 180], [300, 620]);
  useEffect(() => {
    if (!when.night) setCat(false);
  }, [when.night]);

  return { star, flock, cat, shootStar, sendBirds, toggleCat };
}
