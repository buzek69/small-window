import type { ReactNode } from "react";
import { hourForPreset, TIME_PRESETS } from "@/lib/window/sky";
import { NO_DEBUG, SEASONS, type DebugState, type WindowView } from "@/lib/window/view";
import { DEBUG_WEATHER_KEYS, type Place } from "@/lib/window/weather";

interface Props {
  debug: DebugState;
  view: WindowView;
  place: Place;
  catHere: boolean;
  onChange: (next: DebugState) => void;
  onShootingStar: () => void;
  onBirds: () => void;
  onCat: () => void;
  onClose: () => void;
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded-full border px-2.5 py-1 text-xs capitalize transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden ${
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-secondary/50 text-secondary-foreground hover:bg-accent"
      }`}
    >
      {children}
    </button>
  );
}

function Heading({ children }: { children: ReactNode }) {
  return <h3 className="mt-3 mb-1.5 text-[11px] tracking-wide text-muted-foreground uppercase">{children}</h3>;
}

interface SliderProps {
  label: string;
  text: string;
  min: number;
  max: number;
  step: number;
  value: number;
  forced: boolean;
  onChange: (value: number) => void;
  onReset: () => void;
}

function Slider({ label, text, min, max, step, value, forced, onChange, onReset }: SliderProps) {
  return (
    <div className="mt-1.5 grid grid-cols-[4.2rem_minmax(0,1fr)_4.6rem] items-center gap-2 text-xs tabular-nums">
      <button
        type="button"
        onClick={onReset}
        disabled={!forced}
        title={forced ? "Back to real" : undefined}
        className={`truncate text-left ${forced ? "text-primary underline decoration-dotted underline-offset-2" : "text-muted-foreground"}`}
      >
        {label}
      </button>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="sw-range w-full"
      />
      <span className="truncate text-right">{text}</span>
    </div>
  );
}

const clock = (hour: number) => {
  const h = Math.floor(hour) % 24;
  const m = Math.round((hour - Math.floor(hour)) * 60) % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};
const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
const compass = (degrees: number) => COMPASS[Math.round(degrees / 45) % 8] ?? "N";

/** Hidden preview panel (press D): force any time of day, weather, season and rare delight. */
export function DebugPanel(props: Props) {
  const { debug, view, place, onChange } = props;
  const { atmosphere } = view;
  const wind = Math.round(atmosphere.wind);
  const windDir = Math.round(atmosphere.windDir) % 360;
  const temperature = Math.round(view.temperature ?? 0);
  const moonLit = Math.round(((1 - Math.cos(2 * Math.PI * view.moonPhase)) / 2) * 100);

  return (
    <aside
      aria-label="Debug panel"
      className="max-h-[calc(100dvh-9rem)] w-72 max-w-[calc(100vw-3rem)] overflow-y-auto rounded-2xl border border-border bg-card/85 p-3.5 text-card-foreground shadow-xl backdrop-blur-md"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-medium">Preview</h2>
        <button
          type="button"
          onClick={() => onChange(NO_DEBUG)}
          className="ml-auto text-[11px] text-muted-foreground italic hover:text-foreground"
        >
          all real
        </button>
        <button
          type="button"
          onClick={props.onClose}
          className="text-[11px] text-muted-foreground italic hover:text-foreground"
        >
          D to close
        </button>
      </div>
      <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums" data-testid="debug-readout">
        {view.phase} · sun {view.sun.altitude.toFixed(1)}° · moon {view.moon.altitude.toFixed(0)}° · {view.season}
        {atmosphere.snowCover ? " · snow lying" : ""}
        {view.smoke ? " · smoke" : ""}
      </p>

      <Heading>Time of day</Heading>
      <div className="flex flex-wrap gap-1.5">
        <Chip active={debug.hour === null} onClick={() => onChange({ ...debug, hour: null })}>
          real
        </Chip>
        {TIME_PRESETS.map((preset) => (
          <Chip
            key={preset}
            active={debug.hour !== null && view.phase === preset}
            onClick={() =>
              onChange({ ...debug, hour: hourForPreset(preset, place.latitude, place.longitude, view.dayStartMs) })
            }
          >
            {preset}
          </Chip>
        ))}
      </div>
      <Slider
        label="Hour"
        text={clock(view.localHour)}
        min={0}
        max={24}
        step={0.25}
        value={view.localHour}
        forced={debug.hour !== null}
        onChange={(hour) => onChange({ ...debug, hour })}
        onReset={() => onChange({ ...debug, hour: null })}
      />

      <Heading>Weather</Heading>
      <div className="flex flex-wrap gap-1.5">
        <Chip active={debug.weather === null} onClick={() => onChange({ ...debug, weather: null, wind: null })}>
          real
        </Chip>
        {DEBUG_WEATHER_KEYS.map((key) => (
          <Chip key={key} active={debug.weather === key} onClick={() => onChange({ ...debug, weather: key, wind: null })}>
            {key}
          </Chip>
        ))}
      </div>
      <Slider
        label="Wind"
        text={`${wind} km/h`}
        min={0}
        max={90}
        step={1}
        value={wind}
        forced={debug.wind !== null}
        onChange={(v) => onChange({ ...debug, wind: v })}
        onReset={() => onChange({ ...debug, wind: null })}
      />
      <Slider
        label="Wind from"
        text={`${compass(windDir)} ${windDir}°`}
        min={0}
        max={359}
        step={1}
        value={windDir}
        forced={debug.windDir !== null}
        onChange={(v) => onChange({ ...debug, windDir: v })}
        onReset={() => onChange({ ...debug, windDir: null })}
      />
      <Slider
        label="Temp."
        text={view.temperature === null ? "…" : `${temperature}°C`}
        min={-25}
        max={35}
        step={1}
        value={temperature}
        forced={debug.temperature !== null}
        onChange={(v) => onChange({ ...debug, temperature: v })}
        onReset={() => onChange({ ...debug, temperature: null })}
      />

      <Heading>Season</Heading>
      <div className="flex flex-wrap gap-1.5">
        <Chip active={debug.season === null} onClick={() => onChange({ ...debug, season: null })}>
          real
        </Chip>
        {SEASONS.map((season) => (
          <Chip key={season} active={debug.season === season} onClick={() => onChange({ ...debug, season })}>
            {season}
          </Chip>
        ))}
      </div>

      <Heading>Moon</Heading>
      <Slider
        label="Phase"
        text={`${moonLit}% ${view.moonPhase <= 0.5 ? "waxing" : "waning"}`}
        min={0}
        max={1}
        step={0.01}
        value={view.moonPhase}
        forced={debug.moonPhase !== null}
        onChange={(v) => onChange({ ...debug, moonPhase: v })}
        onReset={() => onChange({ ...debug, moonPhase: null })}
      />

      <Heading>Rare delights</Heading>
      <div className="flex flex-wrap gap-1.5">
        <Chip active={false} onClick={props.onShootingStar}>
          shooting star
        </Chip>
        <Chip active={false} onClick={props.onBirds}>
          birds
        </Chip>
        <Chip active={props.catHere} onClick={props.onCat}>
          cat
        </Chip>
      </div>
    </aside>
  );
}
