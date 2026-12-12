import type { ReactNode } from "react";
import { hourForPreset, TIME_PRESETS } from "@/lib/window/sky";
import { type DebugState, type WindowView } from "@/lib/window/view";
import { DEBUG_WEATHER_KEYS, type Place } from "@/lib/window/weather";

interface Props {
  debug: DebugState;
  view: WindowView;
  place: Place;
  onChange: (next: DebugState) => void;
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

const clock = (hour: number) => {
  const h = Math.floor(hour) % 24;
  const m = Math.round((hour - Math.floor(hour)) * 60) % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

/** Hidden preview panel (press D): force any time of day and any weather. */
export function DebugPanel({ debug, view, place, onChange, onClose }: Props) {
  const wind = Math.round(view.atmosphere.wind);
  return (
    <aside
      aria-label="Debug panel"
      className="w-64 max-w-[calc(100vw-3rem)] rounded-2xl border border-border bg-card/85 p-3.5 text-card-foreground shadow-xl backdrop-blur-md"
    >
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-medium">Preview</h2>
        <button
          type="button"
          onClick={onClose}
          className="text-[11px] text-muted-foreground italic hover:text-foreground"
        >
          press D to close
        </button>
      </div>
      <p className="mt-0.5 text-[11px] text-muted-foreground tabular-nums" data-testid="debug-readout">
        {view.phase} · sun {view.sun.altitude.toFixed(1)}°
      </p>

      <h3 className="mt-3 mb-1.5 text-[11px] tracking-wide text-muted-foreground uppercase">Time of day</h3>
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
      <label className="mt-2 flex items-center gap-2 text-xs tabular-nums">
        <span className="sr-only">Hour</span>
        <input
          type="range"
          min={0}
          max={24}
          step={0.25}
          value={view.localHour}
          onChange={(e) => onChange({ ...debug, hour: Number(e.target.value) })}
          className="sw-range flex-1"
        />
        <span className="w-10 text-right">{clock(view.localHour)}</span>
      </label>

      <h3 className="mt-3 mb-1.5 text-[11px] tracking-wide text-muted-foreground uppercase">Weather</h3>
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
      <label className="mt-2 flex items-center gap-2 text-xs tabular-nums">
        <span className="shrink-0 text-muted-foreground">Wind</span>
        <input
          type="range"
          min={0}
          max={90}
          step={1}
          value={wind}
          onChange={(e) => onChange({ ...debug, wind: Number(e.target.value) })}
          className="sw-range flex-1"
        />
        <span className="w-14 text-right">{wind} km/h</span>
      </label>
    </aside>
  );
}
