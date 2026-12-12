import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_PLACE, nameForCoordinates, type Place } from "@/lib/window/weather";

export type PlaceStatus = "asking" | "here" | "refused" | "chosen";

/** Asks the browser where we are; falls back to the default place until the visitor picks one. */
export function usePlace() {
  const [place, setPlace] = useState<Place>(DEFAULT_PLACE);
  const [status, setStatus] = useState<PlaceStatus>("asking");
  const chosen = useRef(false);

  useEffect(() => {
    if (!("geolocation" in navigator)) {
      setStatus("refused");
      return;
    }
    let cancelled = false;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (cancelled || chosen.current) return;
        const { latitude, longitude } = position.coords;
        setPlace({ name: "Here", region: null, latitude, longitude });
        setStatus("here");
        nameForCoordinates(latitude, longitude)
          .then((found) => {
            if (found && !cancelled && !chosen.current) setPlace({ ...found, latitude, longitude });
          })
          .catch(() => undefined);
      },
      () => {
        if (!cancelled && !chosen.current) setStatus("refused");
      },
      { timeout: 12_000, maximumAge: 3_600_000 },
    );
    return () => {
      cancelled = true;
    };
  }, []);

  const choose = useCallback((next: Place) => {
    chosen.current = true;
    setPlace(next);
    setStatus("chosen");
  }, []);

  return { place, status, choose };
}
