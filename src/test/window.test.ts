import { describe, expect, it } from "vitest";
import { moonPhase, sunPosition } from "@/lib/window/astro";
import { hourForPreset, phaseOf } from "@/lib/window/sky";
import { deriveView, isWindowLit, NO_DEBUG, seasonFor, windAcross } from "@/lib/window/view";
import {
  atmosphereFromWeather,
  DEFAULT_PLACE,
  describeWeather,
  localNameFromAddress,
  mostLocalName,
  type WeatherNow,
} from "@/lib/window/weather";

const { latitude, longitude } = DEFAULT_PLACE;
const weather = (over: Partial<WeatherNow>): WeatherNow => ({
  code: 0,
  temperature: 10,
  cloudCover: 0,
  windSpeed: 5,
  precipitation: 0,
  windDirection: 270,
  snowDepth: 0,
  recentSnowfall: 0,
  utcOffsetSeconds: 3600,
  ...over,
});

describe("the sky follows the real sun", () => {
  it("puts the midsummer noon sun high over Poliakovce", () => {
    const sun = sunPosition(new Date("2026-06-21T10:40:00Z"), latitude, longitude);
    expect(sun.altitude).toBeGreaterThan(63);
    expect(sun.altitude).toBeLessThan(65.5);
  });

  it("is night at midwinter midnight", () => {
    const sun = sunPosition(new Date("2026-12-21T23:00:00Z"), latitude, longitude);
    expect(phaseOf(sun.altitude, sun.azimuth < 0)).toBe("night");
  });

  it("knows a full moon", () => {
    expect(moonPhase(new Date("2026-03-03T11:38:00Z")).fraction).toBeGreaterThan(0.98);
  });

  it("names the phases of the day", () => {
    expect(phaseOf(-20, false)).toBe("night");
    expect(phaseOf(-5, false)).toBe("blue hour");
    expect(phaseOf(0, true)).toBe("sunrise");
    expect(phaseOf(0, false)).toBe("sunset");
    expect(phaseOf(6, false)).toBe("golden hour");
    expect(phaseOf(30, false)).toBe("day");
  });

  it("finds a real hour for every preview preset", () => {
    const dayStart = Date.UTC(2026, 11, 12) - 3600_000;
    const phaseAt = (hour: number) => {
      const sun = sunPosition(new Date(dayStart + hour * 3_600_000), latitude, longitude);
      return phaseOf(sun.altitude, sun.azimuth < 0);
    };
    for (const preset of ["night", "blue hour", "sunrise", "day", "golden hour", "sunset"] as const) {
      expect(phaseAt(hourForPreset(preset, latitude, longitude, dayStart))).toBe(preset);
    }
  });
});

describe("the weather drives the scene", () => {
  it("maps weather codes to what is drawn", () => {
    expect(atmosphereFromWeather(weather({ code: 0 })).rain).toBe(0);
    expect(atmosphereFromWeather(weather({ code: 63 })).rain).toBeGreaterThan(0.5);
    expect(atmosphereFromWeather(weather({ code: 73 })).snow).toBeGreaterThan(0.5);
    expect(atmosphereFromWeather(weather({ code: 73 })).snowCover).toBe(true);
    expect(atmosphereFromWeather(weather({ code: 45 })).fog).toBeGreaterThan(0.5);
    expect(atmosphereFromWeather(weather({ code: 95 })).thunder).toBe(1);
    expect(atmosphereFromWeather(weather({ code: 1, windSpeed: 42 })).wind).toBe(42);
  });

  it("describes the weather in words", () => {
    expect(describeWeather(0)).toBe("clear sky");
    expect(describeWeather(71)).toBe("light snow");
    expect(describeWeather(95)).toBe("thunderstorm");
  });

  const viewAt = (iso: string, w: Partial<WeatherNow> = {}, debug = NO_DEBUG) =>
    deriveView({
      nowMs: Date.parse(iso),
      place: DEFAULT_PLACE,
      weather: weather(w),
      debug,
      fallbackOffsetSeconds: 3600,
    });

  it("lights the house windows after dusk, not at midday", () => {
    expect(viewAt("2026-12-12T18:00:00Z").duskLevel).toBeGreaterThan(0.9);
    expect(viewAt("2026-12-12T10:30:00Z").duskLevel).toBe(0);
  });

  it("lets the village go to sleep after midnight and wake before sunrise", () => {
    const home = { threshold: 0.5, bed: 24.5, wake: 5.5, owl: false };
    expect(isWindowLit(home, 1, 21)).toBe(true);
    expect(isWindowLit(home, 1, 0.25)).toBe(true);
    expect(isWindowLit(home, 1, 0.75)).toBe(false);
    expect(isWindowLit(home, 1, 3)).toBe(false);
    expect(isWindowLit(home, 1, 5.75)).toBe(true);
    expect(isWindowLit({ ...home, owl: true }, 1, 3)).toBe(true);
    expect(isWindowLit(home, 0.2, 21)).toBe(false);
  });

  it("smokes the chimneys only below about 10 °C", () => {
    expect(viewAt("2026-12-12T18:00:00Z", { temperature: 9 }).smoke).toBe(true);
    expect(viewAt("2026-12-12T18:00:00Z", { temperature: 12 }).smoke).toBe(false);
  });

  it("blows a west wind to the left and an east wind to the right", () => {
    expect(windAcross(20, 270)).toBeCloseTo(-20);
    expect(windAcross(20, 90)).toBeCloseTo(20);
    expect(windAcross(20, 0)).toBeCloseTo(0);
  });

  it("covers everything in snow in a cold winter or after recent snowfall", () => {
    expect(viewAt("2026-12-12T12:00:00Z", { temperature: -4 }).atmosphere.snowCover).toBe(true);
    expect(viewAt("2026-12-12T12:00:00Z", { temperature: 8 }).atmosphere.snowCover).toBe(false);
    expect(viewAt("2026-04-02T12:00:00Z", { temperature: 1, recentSnowfall: 6 }).atmosphere.snowCover).toBe(true);
    expect(viewAt("2026-07-02T12:00:00Z", { temperature: 22 }).atmosphere.snowCover).toBe(false);
  });

  it("follows the calendar for seasons and lets the debug panel force one", () => {
    expect(viewAt("2026-04-20T12:00:00Z").season).toBe("spring");
    expect(viewAt("2026-07-20T12:00:00Z").season).toBe("summer");
    expect(viewAt("2026-10-20T12:00:00Z").season).toBe("autumn");
    const forced = viewAt("2026-12-12T12:00:00Z", { temperature: -4, snowDepth: 0.2 }, { ...NO_DEBUG, season: "summer" });
    expect(forced.season).toBe("summer");
    expect(forced.atmosphere.snowCover).toBe(false);
  });

  it("lets the debug panel force time and weather", () => {
    const view = deriveView({
      nowMs: Date.parse("2026-12-12T21:00:00Z"),
      place: DEFAULT_PLACE,
      weather: weather({}),
      debug: { ...NO_DEBUG, hour: 11.5, weather: "thunderstorm" },
      fallbackOffsetSeconds: 3600,
    });
    expect(view.phase).toBe("day");
    expect(view.atmosphere.thunder).toBe(1);
    expect(view.words).toContain("thunderstorm");
  });

  it("flips the seasons south of the equator", () => {
    expect(seasonFor(11, 49)).toBe("winter");
    expect(seasonFor(11, -34)).toBe("summer");
  });
});

describe("the caption names the most local place", () => {
  it("falls back to Poliakovce when location is off", () => {
    expect(DEFAULT_PLACE.name).toBe("Poliakovce");
    expect(DEFAULT_PLACE.latitude).toBeCloseTo(49.255, 2);
    expect(DEFAULT_PLACE.longitude).toBeCloseTo(21.406, 2);
  });

  it("prefers a city or locality over the district", () => {
    expect(mostLocalName({ city: "Bardejov", locality: "Okres Bardejov" })).toEqual({ name: "Bardejov", broad: false });
    expect(mostLocalName({ city: "", locality: "Zborov" })).toEqual({ name: "Zborov", broad: false });
  });

  it("picks the village out of the wider areas when only a district is named", () => {
    const found = mostLocalName({
      city: "",
      locality: "Okres Bardejov",
      areas: [
        { name: "Slovakia", description: "country in Central Europe", order: 2 },
        { name: "Region of Prešov", description: "region of Slovakia", order: 4 },
        { name: "Okres Bardejov", description: "district of Slovakia", order: 6 },
        { name: "Poliakovce", description: "village in Bardejov District", order: 7 },
      ],
      tooWide: ["Slovakia"],
    });
    expect(found).toEqual({ name: "Poliakovce", broad: false });
  });

  it("uses the district only as a last fallback, and says so", () => {
    expect(mostLocalName({ city: "", locality: "Okres Bardejov", tooWide: ["Slovakia"] })).toEqual({
      name: "Okres Bardejov",
      broad: true,
    });
    expect(mostLocalName({})).toBeNull();
  });

  it("reads the village from an OpenStreetMap address before any district", () => {
    expect(
      localNameFromAddress({ village: "Poliakovce", district: "District of Bardejov", country: "Slovakia" }),
    ).toBe("Poliakovce");
    expect(localNameFromAddress({ district: "District of Bardejov", country: "Slovakia" })).toBeNull();
  });
});
