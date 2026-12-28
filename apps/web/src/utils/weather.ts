
import { z } from "@rodkisten/jardim-contracts";

const OptionalNumber = z.number().nullable().optional();

const OptionalPercentage = z
  .number()
  .min(0)
  .max(100)
  .nullable()
  .optional();

const OptionalSeries = z
  .array(z.number().nullable())
  .optional();

export const City = z.object({
  label: z.string().min(1).max(180),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});

export const Cities = z.object({
  cities: z.array(City),
});

export const CurrentWeather = z.object({
  temperature_2m: z.number(),
  apparent_temperature: z.number(),
  weather_code: z.number(),
  is_day: z.number(),
  time: z.string(),

  relative_humidity_2m: OptionalPercentage,
  cloud_cover: OptionalPercentage,

  precipitation: OptionalNumber,
  rain: OptionalNumber,
  showers: OptionalNumber,
  snowfall: OptionalNumber,

  wind_speed_10m: OptionalNumber,
  wind_direction_10m: OptionalNumber,
  wind_gusts_10m: OptionalNumber,

  surface_pressure: OptionalNumber,
  pressure_msl: OptionalNumber,
});

export const HourlyWeather = z.object({
  time: z.array(z.string()),

  temperature_2m: z.array(z.number()),
  weather_code: z.array(z.number()),

  precipitation_probability: z.array(
    z.number().min(0).max(100).nullable(),
  ),

  apparent_temperature: OptionalSeries,
  relative_humidity_2m: OptionalSeries,

  precipitation: OptionalSeries,
  cloud_cover: OptionalSeries,

  wind_speed_10m: OptionalSeries,
  wind_gusts_10m: OptionalSeries,

  dew_point_2m: OptionalSeries,
  visibility: OptionalSeries,
  uv_index: OptionalSeries,
  is_day: OptionalSeries,
});

export const Forecast = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),

  minimum: z.number(),
  maximum: z.number(),
  code: z.number(),

  rainChance: z.number().nullable(),

  retrievedAt: z.string(),

  source: z.literal("Open-Meteo"),
  kind: z.literal("forecast"),

  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string(),

  current: CurrentWeather.optional(),
  hourly: HourlyWeather.optional(),

  sunrise: z.string().optional(),
  sunset: z.string().optional(),

  apparentMinimum: OptionalNumber,
  apparentMaximum: OptionalNumber,

  precipitationSum: OptionalNumber,

  uvIndexMaximum: OptionalNumber,

  windMaximum: OptionalNumber,
  windGustMaximum: OptionalNumber,
});

export const placeKey = "jardim.city";

export function read(key: string) {
  try {
    return JSON.parse(
      localStorage.getItem(key) || "null",
    );
  } catch {
    return null;
  }
}

export function write(
  key: string,
  value: unknown,
) {
  try {
    localStorage.setItem(
      key,
      JSON.stringify(value),
    );
  } catch {
    /* Weather remains usable if preference storage is blocked. */
  }
}

const WEATHER_CONDITIONS: Record<number, string> = {
  0: "Céu aberto",
  1: "Predominantemente aberto",
  2: "Parcialmente nublado",
  3: "Nublado",

  45: "Neblina",
  48: "Neblina congelante",

  51: "Garoa leve",
  53: "Garoa moderada",
  55: "Garoa intensa",

  56: "Garoa congelante leve",
  57: "Garoa congelante intensa",

  61: "Chuva leve",
  63: "Chuva moderada",
  65: "Chuva intensa",

  66: "Chuva congelante leve",
  67: "Chuva congelante intensa",

  71: "Neve leve",
  73: "Neve moderada",
  75: "Neve intensa",
  77: "Grãos de neve",

  80: "Pancadas leves",
  81: "Pancadas moderadas",
  82: "Pancadas intensas",

  85: "Pancadas leves de neve",
  86: "Pancadas intensas de neve",

  95: "Trovoadas",
  96: "Trovoadas com granizo",
  99: "Trovoadas com granizo intenso",
};

export function condition(code: number) {
  return (
    WEATHER_CONDITIONS[code] ??
    "Condição indisponível"
  );
}
