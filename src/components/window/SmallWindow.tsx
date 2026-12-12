import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNow, useReducedMotion, useViewportSize } from "@/hooks/use-environment";
import { usePlace } from "@/hooks/use-place";
import { useAmbientSound, useLightning, useSnowPile } from "@/hooks/use-scene-effects";
import { useWeather } from "@/hooks/use-weather";
import { frameMetrics, sceneTransform } from "@/lib/window/frame";
import { buildScene } from "@/lib/window/scene-layout";
import { deriveView, formatLocalTime, formatTemperature, NO_DEBUG, type DebugState } from "@/lib/window/view";
import { Caption } from "./Caption";
import { CloudLayer } from "./CloudLayer";
import { DebugPanel } from "./DebugPanel";
import { FogLayer } from "./FogLayer";
import { LandLayer } from "./LandLayer";
import { SkyLayer } from "./SkyLayer";
import { WeatherCanvas } from "./WeatherCanvas";
import { WindowFrame } from "./WindowFrame";

const CREDIT_URL = "https://claude.ai";

export function SmallWindow() {
  const { w: vw, h: vh } = useViewportSize();
  const reduced = useReducedMotion();
  const nowMs = useNow(10_000);
  const { place, status, choose } = usePlace();
  const weather = useWeather(place);
  const [debug, setDebug] = useState<DebugState>(NO_DEBUG);
  const [debugOpen, setDebugOpen] = useState(false);

  const view = useMemo(
    () =>
      deriveView({
        nowMs,
        place,
        weather: weather.data,
        debug,
        fallbackOffsetSeconds: -new Date(nowMs).getTimezoneOffset() * 60,
      }),
    [nowMs, place, weather.data, debug],
  );
  const { atmosphere, lighting } = view;

  const frame = useMemo(() => frameMetrics(vw, vh), [vw, vh]);
  const sceneHeight = frame.sillTop + 2;
  const transform = useMemo(() => sceneTransform(vw, sceneHeight), [vw, sceneHeight]);
  const layout = useMemo(() => buildScene(transform.width), [transform.width]);

  const snowPile = useSnowPile(atmosphere.snow, atmosphere.snowCover);
  const falling = atmosphere.rain + atmosphere.snow > 0.05;
  const soundMix = useMemo(
    () => ({
      rain: atmosphere.rain,
      wind: atmosphere.wind,
      crickets: lighting.nightness > 0.6 && !falling && !atmosphere.snowCover ? 1 : 0,
    }),
    [atmosphere.rain, atmosphere.wind, atmosphere.snowCover, lighting.nightness, falling],
  );
  const sound = useAmbientSound(soundMix);
  const strikes = useLightning(atmosphere.thunder > 0.1 && !reduced, sound.thunder);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target;
      if (el instanceof HTMLInputElement && el.type !== "range") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "d" || e.key === "D") setDebugOpen((v) => !v);
      if (e.key === "Escape") setDebugOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const edge = frame.thickness + 10;

  return (
    <main className="fixed inset-0 overflow-hidden bg-background font-display text-foreground select-none">
      <h1 className="sr-only">Small Window</h1>

      <div className="absolute inset-x-0 top-0 overflow-hidden" style={{ height: sceneHeight }}>
        <SkyLayer
          layout={layout}
          lighting={lighting}
          atmosphere={atmosphere}
          sun={view.sun}
          moon={view.moon}
          moonPhase={view.moonPhase}
          southern={view.southern}
        />
        <CloudLayer layout={layout} lighting={lighting} atmosphere={atmosphere} transform={transform} />
        <LandLayer
          layout={layout}
          lighting={lighting}
          atmosphere={atmosphere}
          season={view.season}
          litLevel={view.litLevel}
        />
        <FogLayer layout={layout} lighting={lighting} transform={transform} />
        <WeatherCanvas
          width={vw}
          height={sceneHeight}
          rain={atmosphere.rain}
          snow={atmosphere.snow}
          wind={atmosphere.wind}
          brightness={lighting.daylight}
          reduced={reduced}
        />
        {strikes > 0 && <div key={strikes} className="sw-flash" />}
        <div className="sw-grain" />
        <div className="sw-vignette" />
      </div>

      <WindowFrame width={vw} height={vh} frame={frame} lighting={lighting} snowPile={snowPile} />

      <footer className="absolute inset-x-0 bottom-0">
        <div
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"
          style={{ height: frame.sill, paddingInline: edge }}
        >
          <div className="max-w-[58%]">
            <Caption
              place={place}
              status={status}
              time={formatLocalTime(view.timeMs, view.utcOffsetSeconds)}
              temperature={weather.data ? formatTemperature(weather.data.temperature) : null}
              words={weather.isError && !debug.weather ? "weather is out of reach" : view.words}
              onChoose={choose}
            />
          </div>
          <button
            type="button"
            onClick={sound.toggle}
            aria-pressed={sound.on}
            aria-label={sound.on ? "Turn ambient sound off" : "Turn ambient sound on"}
            className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
          >
            {sound.on ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
          </button>
        </div>
        <p className="flex items-center justify-center px-3 text-[10px] sm:text-[11px]" style={{ height: frame.apron }}>
          <a
            href={CREDIT_URL}
            target="_blank"
            rel="noreferrer"
            className="truncate text-muted-foreground/80 italic decoration-dotted underline-offset-2 hover:text-foreground hover:underline"
          >
            made by Claude, with credits gifted by Matej Buzek
          </a>
        </p>
      </footer>

      {debugOpen && (
        <div className="absolute" style={{ top: edge, right: edge }}>
          <DebugPanel
            debug={debug}
            view={view}
            place={place}
            onChange={setDebug}
            onClose={() => setDebugOpen(false)}
          />
        </div>
      )}
    </main>
  );
}
