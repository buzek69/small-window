import { useEffect, useRef } from "react";
import { clamp } from "@/lib/window/color";

interface Props {
  width: number;
  height: number;
  /** 0..1 */
  rain: number;
  /** 0..1 */
  snow: number;
  /** km/h across the picture, signed */
  wind: number;
  /** 0 at night, 1 by day */
  brightness: number;
  reduced: boolean;
}

interface Streak {
  x: number;
  y: number;
  z: number;
  len: number;
}
interface Flake {
  x: number;
  y: number;
  z: number;
  r: number;
  phase: number;
}
interface Drop {
  x: number;
  y: number;
  r: number;
  age: number;
  life: number;
  slideAt: number;
  vy: number;
  trail: { x: number; y: number }[];
}

const resizeList = <T,>(list: T[], count: number, make: () => T) => {
  while (list.length < count) list.push(make());
  if (list.length > count) list.length = count;
};

/** Falling rain and snow, plus drops that gather and slide on the glass. */
export function WeatherCanvas({ width, height, rain, snow, wind, brightness, reduced }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const target = useRef({ rain, snow, wind, brightness });
  const wake = useRef<(() => void) | null>(null);

  useEffect(() => {
    target.current = { rain, snow, wind, brightness };
    wake.current?.();
  }, [rain, snow, wind, brightness]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const area = width * height;
    const now = { rain: 0, snow: 0, wind: 0 };
    const streaks: Streak[] = [];
    const flakes: Flake[] = [];
    const drops: Drop[] = [];
    let spawn = 0;
    let time = 0;
    let frame = 0;
    let last = 0;
    let running = false;

    const newStreak = (): Streak => ({
      x: Math.random() * width * 1.4 - width * 0.2,
      y: Math.random() * height,
      z: 0.25 + Math.random() * 0.75,
      len: 10 + Math.random() * 22,
    });
    const newFlake = (): Flake => ({
      x: Math.random() * width,
      y: Math.random() * height,
      z: 0.2 + Math.random() * 0.8,
      r: 0.8 + Math.random() * 2.4,
      phase: Math.random() * Math.PI * 2,
    });
    const newDrop = (): Drop => {
      const r = 1.4 + Math.random() ** 2 * 3.6;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r,
        age: 0,
        life: 6 + Math.random() * 9,
        slideAt: r > 3.3 ? 0.5 + Math.random() * 3 : Infinity,
        vy: 0,
        trail: [],
      };
    };

    const advance = (dt: number) => {
      time += dt;
      const fall = clamp(height / 900, 0.7, 1.3);
      for (const s of streaks) {
        s.y += (620 + 720 * s.z) * fall * dt;
        s.x += now.wind * 7 * s.z * dt;
        if (s.y > height + 30) {
          s.y = -30;
          s.x = Math.random() * width * 1.4 - width * 0.3;
        }
        if (s.x > width + 60) s.x -= width + 120;
        else if (s.x < -60) s.x += width + 120;
      }
      for (const f of flakes) {
        f.y += (24 + 52 * f.z) * fall * dt;
        f.x += (now.wind * 2.4 * f.z + Math.sin(time * 0.9 + f.phase) * 14) * dt;
        if (f.y > height + 6) {
          f.y = -6;
          f.x = Math.random() * width;
        }
        if (f.x > width + 6) f.x -= width + 12;
        if (f.x < -6) f.x += width + 12;
      }
      spawn += now.rain * dt * (area / 150000);
      while (spawn >= 1) {
        spawn -= 1;
        if (drops.length < 80) drops.push(newDrop());
      }
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        if (!d) continue;
        d.age += dt;
        if (d.age > d.slideAt) {
          d.vy = Math.min(d.vy + 260 * dt, 300);
          d.trail.push({ x: d.x, y: d.y });
          if (d.trail.length > 16) d.trail.shift();
          d.y += d.vy * dt;
          d.x += Math.sin(d.age * 6 + d.life) * 10 * dt;
          d.r -= 0.3 * dt;
        }
        if (d.age > d.life || d.y > height + 10 || d.r < 0.9) drops.splice(i, 1);
      }
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const glow = 0.55 + 0.45 * target.current.brightness;

      if (streaks.length) {
        ctx.lineCap = "round";
        for (let bucket = 0; bucket < 3; bucket++) {
          const z = 0.375 + bucket * 0.25;
          ctx.strokeStyle = `rgba(214, 226, 242, ${((0.1 + 0.3 * z) * glow).toFixed(3)})`;
          ctx.lineWidth = 0.6 + z * 0.9;
          ctx.beginPath();
          for (const s of streaks) {
            if (Math.min(2, Math.floor((s.z - 0.25) * 4)) !== bucket) continue;
            const vy = 620 + 720 * s.z;
            const vx = now.wind * 7 * s.z;
            const k = (s.len * (0.6 + s.z)) / Math.hypot(vx, vy);
            ctx.moveTo(s.x, s.y);
            ctx.lineTo(s.x - vx * k, s.y - vy * k);
          }
          ctx.stroke();
        }
      }

      if (flakes.length) {
        for (let bucket = 0; bucket < 3; bucket++) {
          const z = 0.33 + bucket * 0.27;
          ctx.fillStyle = `rgba(255, 255, 255, ${((0.3 + 0.6 * z) * glow).toFixed(3)})`;
          ctx.beginPath();
          for (const f of flakes) {
            if (Math.min(2, Math.floor((f.z - 0.2) * 3.75)) !== bucket) continue;
            ctx.moveTo(f.x + f.r, f.y);
            ctx.arc(f.x, f.y, f.r * (0.5 + f.z * 0.6), 0, Math.PI * 2);
          }
          ctx.fill();
        }
      }

      for (const d of drops) {
        const fade = clamp((d.life - d.age) / 1.5) * clamp(d.age * 4) * glow;
        const first = d.trail[0];
        if (first) {
          ctx.strokeStyle = `rgba(235, 242, 255, ${(0.09 * fade).toFixed(3)})`;
          ctx.lineWidth = d.r * 1.1;
          ctx.beginPath();
          ctx.moveTo(first.x, first.y);
          for (const p of d.trail) ctx.lineTo(p.x, p.y);
          ctx.lineTo(d.x, d.y);
          ctx.stroke();
        }
        ctx.fillStyle = `rgba(235, 242, 255, ${(0.2 * fade).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(d.x, d.y, d.r, d.r * 1.15, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(20, 30, 50, ${(0.2 * fade).toFixed(3)})`;
        ctx.lineWidth = 0.7;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.r, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.6 * fade).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(d.x - d.r * 0.3, d.y - d.r * 0.35, Math.max(0.5, d.r * 0.3), 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const settle = (amount: number) => {
      const t = target.current;
      now.rain += (t.rain - now.rain) * amount;
      now.snow += (t.snow - now.snow) * amount;
      now.wind += (t.wind - now.wind) * amount;
      resizeList(streaks, Math.min(520, Math.round((now.rain * area) / 2400)), newStreak);
      resizeList(flakes, Math.min(420, Math.round((now.snow * area) / 3400)), newFlake);
    };

    const step = (stamp: number) => {
      const dt = Math.min(0.05, (stamp - last) / 1000);
      last = stamp;
      settle(1 - Math.exp(-dt * 0.9));
      advance(dt);
      draw();
      const t = target.current;
      const quiet = t.rain + t.snow === 0 && now.rain < 0.004 && now.snow < 0.004 && drops.length === 0;
      if (quiet) {
        running = false;
        ctx.clearRect(0, 0, width, height);
        return;
      }
      frame = requestAnimationFrame(step);
    };

    const start = () => {
      if (reduced) {
        // A single still picture: no falling, no sliding.
        settle(1);
        drops.length = 0;
        const still = Math.round(target.current.rain * 30);
        for (let i = 0; i < still; i++) {
          const d = newDrop();
          d.age = 1;
          d.slideAt = Infinity;
          drops.push(d);
        }
        draw();
        return;
      }
      if (running) return;
      running = true;
      last = performance.now();
      frame = requestAnimationFrame(step);
    };

    wake.current = start;
    start();
    return () => {
      wake.current = null;
      cancelAnimationFrame(frame);
    };
  }, [width, height, reduced]);

  return <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" aria-hidden="true" />;
}
