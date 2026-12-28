
import { z } from "@rodkisten/jardim-contracts";
import { externalJson } from "./external";

const WEATHER_CURRENT_FIELDS = [
  "temperature_2m",
  "apparent_temperature",
  "relative_humidity_2m",
  "weather_code",
  "is_day",
  "precipitation",
  "rain",
  "showers",
  "snowfall",
  "cloud_cover",
  "wind_speed_10m",
  "wind_direction_10m",
  "wind_gusts_10m",
  "surface_pressure",
  "pressure_msl",
].join(",");

const WEATHER_HOURLY_FIELDS = [
  "temperature_2m",
  "apparent_temperature",
  "relative_humidity_2m",
  "weather_code",
  "precipitation_probability",
  "precipitation",
  "cloud_cover",
  "wind_speed_10m",
  "wind_gusts_10m",
  "dew_point_2m",
  "visibility",
  "uv_index",
  "is_day",
].join(",");

const WEATHER_DAILY_FIELDS = [
  "temperature_2m_max",
  "temperature_2m_min",
  "apparent_temperature_max",
  "apparent_temperature_min",
  "weather_code",
  "precipitation_probability_max",
  "precipitation_sum",
  "sunrise",
  "sunset",
  "uv_index_max",
  "wind_speed_10m_max",
  "wind_gusts_10m_max",
].join(",");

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

const GeocodingResponse = z.object({
  results: z
    .array(
      z.object({
        name: z.string(),
        latitude: z.number(),
        longitude: z.number(),
        country: z.string().optional(),
        admin1: z.string().optional(),
      }),
    )
    .max(10)
    .optional(),
});

const CurrentWeather = z.object({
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

const HourlyWeather = z.object({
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

const DailyWeather = z.object({
  time: z
    .array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
    .min(1),

  temperature_2m_min: z.array(z.number()).min(1),
  temperature_2m_max: z.array(z.number()).min(1),
  weather_code: z.array(z.number().int()).min(1),

  sunrise: z.array(z.string()).optional(),
  sunset: z.array(z.string()).optional(),

  precipitation_probability_max: z
    .array(z.number().min(0).max(100).nullable())
    .min(1),

  apparent_temperature_max: OptionalSeries,
  apparent_temperature_min: OptionalSeries,
  precipitation_sum: OptionalSeries,
  uv_index_max: OptionalSeries,
  wind_speed_10m_max: OptionalSeries,
  wind_gusts_10m_max: OptionalSeries,
});

const WeatherResponse = z.object({
  timezone: z.string(),
  current: CurrentWeather.optional(),
  hourly: HourlyWeather.optional(),
  daily: DailyWeather,
});

async function searchCities(
  url: URL,
  fetcher: typeof fetch,
) {
  const query = (
    url.searchParams.get("q") || ""
  ).trim();

  if (query.length < 2 || query.length > 80) {
    return Response.json(
      {
        error: "Digite uma cidade com 2 a 80 caracteres.",
      },
      { status: 400 },
    );
  }

  const endpoint = new URL(
    "https://geocoding-api.open-meteo.com/v1/search",
  );

  endpoint.search = new URLSearchParams({
    name: query,
    count: "5",
    language: "pt",
    format: "json",
  }).toString();

  const data = GeocodingResponse.parse(
    await externalJson(
      endpoint.toString(),
      {},
      fetcher,
    ),
  );

  return Response.json({
    cities: (data.results || []).map((city) => ({
      label: [
        city.name,
        city.admin1,
        city.country,
      ]
        .filter(Boolean)
        .join(", "),

      latitude: city.latitude,
      longitude: city.longitude,
    })),
  });
}

function getCoordinates(url: URL) {
  const rawLatitude = url.searchParams.get("latitude");
  const rawLongitude = url.searchParams.get("longitude");

  if (!rawLatitude?.trim() || !rawLongitude?.trim()) {
    return null;
  }

  const latitude = Number(rawLatitude);
  const longitude = Number(rawLongitude);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  ) {
    return null;
  }

  return { latitude, longitude };
}

function createForecastUrl(
  latitude: number,
  longitude: number,
) {
  const endpoint = new URL(
    "https://api.open-meteo.com/v1/forecast",
  );

  endpoint.search = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),

    current: WEATHER_CURRENT_FIELDS,
    hourly: WEATHER_HOURLY_FIELDS,
    daily: WEATHER_DAILY_FIELDS,

    timezone: "auto",
    forecast_days: "2",

    temperature_unit: "celsius",
    wind_speed_unit: "kmh",
    precipitation_unit: "mm",
  }).toString();

  return endpoint.toString();
}

export async function weather(
  url: URL,
  fetcher: typeof fetch = fetch,
) {
  if (url.pathname.endsWith("/search")) {
    return searchCities(url, fetcher);
  }

  const coordinates = getCoordinates(url);

  if (!coordinates) {
    return Response.json(
      { error: "Localização inválida" },
      { status: 400 },
    );
  }

  const { latitude, longitude } = coordinates;

  const data = WeatherResponse.parse(
    await externalJson(
      createForecastUrl(latitude, longitude),
      {},
      fetcher,
    ),
  );

  const daily = data.daily;

  return Response.json({
    date: daily.time[0],

    minimum: daily.temperature_2m_min[0],
    maximum: daily.temperature_2m_max[0],

    code: daily.weather_code[0],

    rainChance:
      daily.precipitation_probability_max[0],

    retrievedAt: new Date().toISOString(),

    source: "Open-Meteo",
    kind: "forecast",

    latitude,
    longitude,
    timezone: data.timezone,

    current: data.current,

    sunrise: daily.sunrise?.[0],
    sunset: daily.sunset?.[0],

    hourly: data.hourly,

    apparentMinimum:
      daily.apparent_temperature_min?.[0],

    apparentMaximum:
      daily.apparent_temperature_max?.[0],

    precipitationSum:
      daily.precipitation_sum?.[0],

    uvIndexMaximum:
      daily.uv_index_max?.[0],

    windMaximum:
      daily.wind_speed_10m_max?.[0],

    windGustMaximum:
      daily.wind_gusts_10m_max?.[0],
  });
}
