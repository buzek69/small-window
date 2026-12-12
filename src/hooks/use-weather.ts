import { useQuery } from "@tanstack/react-query";
import { fetchWeather, WEATHER_REFRESH_MS, type Place } from "@/lib/window/weather";

/** Current weather for a place, refreshed every 15 minutes. */
export function useWeather(place: Place) {
  return useQuery({
    queryKey: ["weather", place.latitude.toFixed(3), place.longitude.toFixed(3)],
    queryFn: ({ signal }) => fetchWeather(place, signal),
    refetchInterval: WEATHER_REFRESH_MS,
    staleTime: WEATHER_REFRESH_MS - 60_000,
    retry: 2,
  });
}
