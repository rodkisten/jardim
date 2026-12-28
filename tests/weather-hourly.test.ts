import { describe, expect, test } from "vitest";
import type { z } from "@rodkisten/jardim-contracts";
import type { Forecast } from "../apps/web/src/utils/weather";
import { getHourlyWeather } from "../apps/web/src/utils/weather-hourly";

type WeatherForecast = z.infer<typeof Forecast>;

const forecast: WeatherForecast = {
  date: "2026-12-28",
  minimum: 15,
  maximum: 30,
  code: 0,
  rainChance: 0,
  retrievedAt: "2026-12-28T23:30:00Z",
  source: "Open-Meteo",
  kind: "forecast",
  latitude: -20,
  longitude: -42,
  timezone: "America/Sao_Paulo",
  current: {
    temperature_2m: 21,
    apparent_temperature: 20,
    weather_code: 0,
    is_day: 0,
    time: "2026-12-28T23:15",
  },
  hourly: {
    time: [
      "2026-12-28T23:00",
      "2026-12-29T00:00",
      "2026-12-29T01:00",
      "2026-12-29T02:00",
      "2026-12-29T03:00",
      "2026-12-29T04:00",
      "2026-12-29T05:00",
    ],
    temperature_2m: [21, 20, 19, 18, 17, 16, 15],
    weather_code: [0, 0, 2, 45, 51, 71, 0],
    precipitation_probability: [0, 0, null, 20, 40, 50, 0],
    is_day: [0, 0, 0, 0, null, 1, 1],
  },
};

describe("getHourlyWeather", () => {
  test("keeps five future slots, aligned with the provider's local time and daylight flags", () => {
    const hours = getHourlyWeather(forecast);
    expect(hours).toHaveLength(5);
    expect(hours[0]).toEqual({
      time: "2026-12-29T00:00",
      temperature: 20,
      code: 0,
      probability: 0,
      isDay: 0,
    });
    expect(hours.map((hour) => hour.isDay)).toEqual([0, 0, 0, null, 1]);
    expect(hours[1]?.probability).toBeNull();
  });

  test("does not invent daylight or precipitation for incomplete cached data", () => {
    const hourly = forecast.hourly!;
    const hours = getHourlyWeather({
      ...forecast,
      hourly: { ...hourly, is_day: undefined, precipitation_probability: [] },
    });
    expect(hours.every((hour) => hour.isDay === null)).toBe(true);
    expect(hours.every((hour) => hour.probability === null)).toBe(true);
  });

  test("skips unpaired temperatures and handles a missing hourly forecast", () => {
    const hourly = forecast.hourly!;
    expect(getHourlyWeather({ ...forecast, hourly: undefined })).toEqual([]);
    expect(getHourlyWeather({ ...forecast, current: undefined })).toEqual([]);
    expect(
      getHourlyWeather({
        ...forecast,
        hourly: { ...hourly, temperature_2m: [21, 20] },
      }),
    ).toHaveLength(1);
  });
});
