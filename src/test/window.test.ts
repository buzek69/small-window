import { describe, expect, it } from "vitest";
import { moonPhase, sunPosition } from "@/lib/window/astro";
import { hourForPreset, phaseOf } from "@/lib/window/sky";
import { deriveView, NO_DEBUG, seasonFor } from "@/lib/window/view";
import { atmosphereFromWeather, DEFAULT_PLACE, describeWeather, type WeatherNow } from "@/lib/window/weather";

const { latitude, longitude } = DEFAULT_PLACE;
const weather = (over: Partial<WeatherNow>): WeatherNow => ({
  code: 0,
  temperature: 10,
  cloudCover: 0,
  windSpeed: 5,
  precipitation: 0,
  snowDepth: 0,
  utcOffsetSeconds: 3600,
  ...over,
});

describe("the sky follows the real sun", () => {
  it("puts the midsummer noon sun high over Kežmarok", () => {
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

  it("lights the house windows after dusk, not at midday", () => {
    const at = (iso: string) =>
      deriveView({
        nowMs: Date.parse(iso),
        place: DEFAULT_PLACE,
        weather: weather({}),
        debug: NO_DEBUG,
        fallbackOffsetSeconds: 3600,
      });
    expect(at("2026-12-12T18:00:00Z").litLevel).toBeGreaterThan(0.9);
    expect(at("2026-12-12T10:30:00Z").litLevel).toBe(0);
  });

  it("lets the debug panel force time and weather", () => {
    const view = deriveView({
      nowMs: Date.parse("2026-12-12T21:00:00Z"),
      place: DEFAULT_PLACE,
      weather: weather({}),
      debug: { hour: 11.5, weather: "thunderstorm", wind: null },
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
