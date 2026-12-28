import type { z } from "@rodkisten/jardim-contracts";
import {
  CircleHelp,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Flame,
  MoonStar,
  Snowflake,
  Sun,
  Thermometer,
  ThermometerSnowflake,
  ThermometerSun,
} from "lucide-react";
import type { CSSProperties } from "react";
import type { Forecast } from "../utils/weather";

export type WeatherForecast = z.infer<typeof Forecast>;

type WeatherCondition =
  | "clear"
  | "partly-cloudy"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "rain"
  | "snow"
  | "storm";

type WeatherPeriod = "sunrise" | "day" | "sunset" | "night";

type ThermalLevel =
  | "freezing"
  | "cold"
  | "cool"
  | "comfortable"
  | "warm"
  | "hot"
  | "extreme";

interface WeatherSceneStyle extends CSSProperties {
  "--weather-cloud-opacity": number;
  "--weather-humidity-opacity": number;
  "--weather-rain-opacity": number;
  "--weather-wind-duration": string;
  "--weather-heat-opacity": number;
}

const THERMAL_LEVELS = {
  freezing: {
    label: "Frio intenso",
    color: "#b9e9ff",
    icon: Snowflake,
  },
  cold: {
    label: "Frio",
    color: "#91d3ff",
    icon: ThermometerSnowflake,
  },
  cool: {
    label: "Fresco",
    color: "#9ddfda",
    icon: Thermometer,
  },
  comfortable: {
    label: "Ameno",
    color: "#b5e7bd",
    icon: Thermometer,
  },
  warm: {
    label: "Quente",
    color: "#ffe19a",
    icon: ThermometerSun,
  },
  hot: {
    label: "Calor intenso",
    color: "#ffb477",
    icon: Flame,
  },
  extreme: {
    label: "Calor extremo",
    color: "#ff9393",
    icon: Flame,
  },
} as const;

const CONDITION_ICONS = {
  clear: Sun,
  "partly-cloudy": CloudSun,
  cloudy: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  snow: CloudSnow,
  storm: CloudLightning,
} as const;

export const CONDITION_LABELS = {
  clear: "Céu aberto",
  "partly-cloudy": "Entre nuvens",
  cloudy: "Nublado",
  fog: "Neblina",
  drizzle: "Garoa",
  rain: "Chuva",
  snow: "Neve",
  storm: "Trovoadas",
} as const;

const CONDITION_CLOUD_OPACITY = {
  clear: 0.07,
  "partly-cloudy": 0.28,
  cloudy: 0.65,
  fog: 0.42,
  drizzle: 0.48,
  rain: 0.62,
  snow: 0.48,
  storm: 0.8,
} as const;

const PRECIPITATION_CONDITIONS = new Set<WeatherCondition>([
  "rain",
  "drizzle",
  "storm",
]);

const OBSCURED_CONDITIONS = new Set<WeatherCondition>([
  "rain",
  "drizzle",
  "storm",
  "snow",
]);

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

export function getThermalLevel(temperature: number): ThermalLevel {
  if (temperature <= 0) return "freezing";
  if (temperature < 12) return "cold";
  if (temperature < 19) return "cool";
  if (temperature < 25) return "comfortable";
  if (temperature < 32) return "warm";
  if (temperature < 40) return "hot";

  return "extreme";
}

export function getThermalAppearance(temperature: number) {
  return THERMAL_LEVELS[getThermalLevel(temperature)];
}

function inRange(code: number, min: number, max: number) {
  return code >= min && code <= max;
}

export function getWeatherCondition(code: number): WeatherCondition {
  if (inRange(code, 95, 99)) return "storm";
  if (inRange(code, 71, 77) || code === 85 || code === 86) return "snow";
  if (inRange(code, 61, 67) || inRange(code, 80, 82)) return "rain";
  if (inRange(code, 51, 57)) return "drizzle";
  if (code === 45 || code === 48) return "fog";
  if (code === 3) return "cloudy";
  if (code === 1 || code === 2) return "partly-cloudy";
  return "clear";
}

export function getWeatherConditionIcon(
  code: number | undefined,
  isDay?: number | null,
) {
  if (code === undefined) return CircleHelp;
  const condition = getWeatherCondition(code);
  if (condition === "clear") {
    if (code !== 0 || (isDay !== 0 && isDay !== 1)) return CircleHelp;
    return isDay === 0 ? MoonStar : Sun;
  }
  if (condition === "partly-cloudy") {
    if (isDay === 0) return CloudMoon;
    if (isDay !== 1) return Cloud;
  }
  return CONDITION_ICONS[condition];
}

function getWeatherPeriod(forecast?: WeatherForecast): WeatherPeriod {
  const current = forecast?.current;

  if (!current) return "day";

  const time = Date.parse(current.time);

  const sunriseDistance = forecast.sunrise
    ? Math.abs(Date.parse(forecast.sunrise) - time)
    : Number.POSITIVE_INFINITY;

  const sunsetDistance = forecast.sunset
    ? Math.abs(Date.parse(forecast.sunset) - time)
    : Number.POSITIVE_INFINITY;

  if (sunsetDistance < 3_600_000) {
    return "sunset";
  }

  if (sunriseDistance < 2_700_000) {
    return "sunrise";
  }

  return current.is_day === 0 ? "night" : "day";
}

function getCloudOpacity(condition: WeatherCondition, cloudCover?: number) {
  if (cloudCover !== undefined) {
    return clamp(cloudCover / 100, 0, 0.85);
  }

  return CONDITION_CLOUD_OPACITY[condition];
}

// Group drops into at most eight independent animation phases for WebKit.
export function getRainPhases(density: number): number[][] {
  const phases = 8;
  return Array.from({ length: Math.min(density, phases) }, (_, phase) =>
    Array.from(
      { length: Math.ceil((density - phase) / phases) },
      (_, index) => phase + index * phases,
    ),
  );
}

function getRainDensity(
  condition: WeatherCondition,
  code: number,
  precipitation?: number,
) {
  if (!PRECIPITATION_CONDITIONS.has(condition)) {
    return 0;
  }

  if (precipitation !== undefined) {
    return Math.round(clamp(12 + precipitation * 5, 12, 64));
  }

  if (condition === "storm") return 64;
  if (condition === "drizzle") return 18;

  if ([65, 67, 82].includes(code)) {
    return 56;
  }

  if ([63, 81].includes(code)) {
    return 40;
  }

  return 26;
}

function getRainSlant(wind?: number, direction?: number) {
  if (wind === undefined) return -5;

  const strength = clamp(wind / 3, 1, 22);

  if (direction === undefined) {
    return -strength;
  }

  const radians = (direction * Math.PI) / 180;

  return -Math.sin(radians) * strength;
}

function getHumidityOpacity(humidity?: number) {
  if (humidity === undefined) return 0;

  return clamp((humidity - 65) / 35, 0, 1) * 0.38;
}

function getHeatOpacity(apparent?: number) {
  if (apparent === undefined) return 0;

  return clamp((apparent - 30) / 15, 0, 1);
}

function getWindDuration(wind?: number) {
  if (wind === undefined) return 24;

  return clamp(32 - wind * 0.6, 6, 32);
}

function getAtmosphereObservations(current: WeatherForecast["current"]) {
  if (!current) return {};
  const humidity = current.relative_humidity_2m ?? undefined;

  const wind = current.wind_speed_10m ?? undefined;

  const windDirection = current.wind_direction_10m ?? undefined;

  const windGusts = current.wind_gusts_10m ?? undefined;

  const precipitation = current.precipitation ?? undefined;

  const cloudCover = current.cloud_cover ?? undefined;

  return {
    humidity,
    wind,
    windDirection,
    windGusts,
    precipitation,
    cloudCover,
  };
}

function getWeatherObservations(forecast?: WeatherForecast) {
  const current = forecast?.current;
  const atmosphere = getAtmosphereObservations(current);

  const code = current?.weather_code ?? forecast?.code ?? 0;

  const temperature = current?.temperature_2m;

  const apparent = current?.apparent_temperature ?? temperature;

  const rainChance = forecast?.rainChance ?? undefined;

  return { code, temperature, apparent, ...atmosphere, rainChance };
}

export function getWeatherModel(forecast?: WeatherForecast) {
  const observations = getWeatherObservations(forecast);
  const {
    code,
    apparent,
    humidity,
    wind,
    windDirection,
    precipitation,
    cloudCover,
  } = observations;
  const condition = getWeatherCondition(code);
  const period = getWeatherPeriod(forecast);

  const thermal =
    apparent === undefined ? "comfortable" : getThermalLevel(apparent);

  return {
    ...observations,
    condition,
    period,
    thermal,

    rainDensity: getRainDensity(condition, code, precipitation),

    rainSlant: getRainSlant(wind, windDirection),

    humidityOpacity: getHumidityOpacity(humidity),

    heatOpacity: getHeatOpacity(apparent),

    windDuration: getWindDuration(wind),

    cloudOpacity: getCloudOpacity(condition, cloudCover),
  };
}

export type WeatherModel = ReturnType<typeof getWeatherModel>;

export function getSceneStyle(model: WeatherModel): WeatherSceneStyle {
  return {
    "--weather-cloud-opacity": model.cloudOpacity,

    "--weather-humidity-opacity": model.humidityOpacity,

    "--weather-rain-opacity": model.condition === "storm" ? 0.65 : 0.42,

    "--weather-wind-duration": `${model.windDuration}s`,

    "--weather-heat-opacity": model.heatOpacity,
  };
}

export function getCelestialOpacity(model: WeatherModel) {
  if (OBSCURED_CONDITIONS.has(model.condition)) {
    return 0;
  }

  if (model.condition === "cloudy" || model.condition === "fog") {
    return 0.28;
  }

  if (model.cloudCover !== undefined) {
    return clamp(1 - model.cloudCover / 115, 0.12, 1);
  }

  return 1;
}
