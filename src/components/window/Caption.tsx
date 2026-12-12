import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import type { PlaceStatus } from "@/hooks/use-place";
import { searchPlaces, type Place } from "@/lib/window/weather";

interface Props {
  place: Place;
  status: PlaceStatus;
  time: string;
  temperature: string | null;
  words: string;
  onChoose: (place: Place) => void;
}

function PlaceSearch({ refused, onChoose }: { refused: boolean; onChoose: (place: Place) => void }) {
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const id = window.setTimeout(() => setQuery(text.trim()), 300);
    return () => window.clearTimeout(id);
  }, [text]);

  const results = useQuery({
    queryKey: ["places", query],
    queryFn: ({ signal }) => searchPlaces(query, signal),
    enabled: query.length >= 2,
    staleTime: Infinity,
  });

  return (
    <div className="absolute bottom-full left-0 mb-3 w-60 max-w-[78vw] rounded-2xl border border-border bg-card/85 p-2.5 text-card-foreground shadow-xl backdrop-blur-md">
      {refused && (
        <p className="mb-2 px-1 text-[11px] leading-snug text-muted-foreground italic">
          Location is off, so this is Poliakovce. Look out of another window:
        </p>
      )}
      <label className="sr-only" htmlFor="sw-place-search">
        Search a place
      </label>
      <input
        id="sw-place-search"
        type="search"
        autoComplete="off"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Search a place…"
        className="w-full rounded-full border border-input bg-background/40 px-3 py-1.5 text-sm text-foreground select-text placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
      />
      {query.length >= 2 && (
        <ul className="mt-1.5 flex flex-col">
          {results.isPending && <li className="px-2 py-1 text-xs text-muted-foreground italic">Searching…</li>}
          {results.isError && (
            <li className="px-2 py-1 text-xs text-muted-foreground italic">Search isn't answering right now.</li>
          )}
          {results.data?.length === 0 && (
            <li className="px-2 py-1 text-xs text-muted-foreground italic">No place by that name.</li>
          )}
          {results.data?.map((r) => (
            <li key={r.id}>
              <button
                type="button"
                onClick={() => onChoose(r)}
                className="w-full rounded-lg px-2 py-1 text-left text-sm transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-hidden"
              >
                {r.name}
                {r.detail && <span className="ml-1.5 text-xs text-muted-foreground">{r.detail}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The tiny corner caption: place, local time, temperature and the weather in words. */
export function Caption({ place, status, time, temperature, words, onChoose }: Props) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (status === "refused") setOpen(true);
  }, [status]);

  return (
    <div className="relative min-w-0 leading-tight">
      {open && (
        <PlaceSearch
          refused={status === "refused"}
          onChoose={(p) => {
            onChoose(p);
            setOpen(false);
          }}
        />
      )}
      <p className="flex items-baseline gap-1.5 text-[13px] sm:text-sm">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-label={`${place.name}, change place`}
          className="truncate rounded-sm decoration-foreground/40 decoration-dotted underline-offset-4 hover:underline focus-visible:underline focus-visible:outline-hidden"
        >
          {place.name}
        </button>
        <span className="shrink-0 text-muted-foreground tabular-nums" data-testid="caption-time">
          {time}
        </span>
      </p>
      <p className="truncate text-[11px] text-muted-foreground italic sm:text-xs" data-testid="caption-weather">
        {temperature && <span className="tabular-nums not-italic">{temperature} · </span>}
        {words}
      </p>
    </div>
  );
}
