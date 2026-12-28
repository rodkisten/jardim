
import type { z } from "@rodkisten/jardim-contracts";
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  Flame,
  MoonStar,
  Snowflake,
  Sun,
  Thermometer,
  ThermometerSnowflake,
  ThermometerSun,
  Umbrella,
  Wind,
} from "lucide-react";
import { useId, type CSSProperties } from "react";
import type { Forecast } from "../utils/weather";
import "./weather-scene.css";

type WeatherForecast = z.infer<typeof Forecast>;

type WeatherCondition =
  | "clear"
  | "partly-cloudy"
  | "cloudy"
  | "fog"
  | "drizzle"
  | "rain"
  | "snow"
  | "storm";

type WeatherPeriod =
  | "sunrise"
  | "day"
  | "sunset"
  | "night";

type ThermalLevel =
  | "freezing"
  | "cold"
  | "cool"
  | "comfortable"
  | "warm"
  | "hot"
  | "extreme";

interface WeatherSceneProps {
  forecast?: WeatherForecast;
  showIndicators?: boolean;
}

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

const CONDITION_LABELS = {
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

const PRECIPITATION_CONDITIONS =
  new Set<WeatherCondition>([
    "rain",
    "drizzle",
    "storm",
  ]);

const OBSCURED_CONDITIONS =
  new Set<WeatherCondition>([
    "rain",
    "drizzle",
    "storm",
    "snow",
  ]);

function clamp(
  value: number,
  minimum: number,
  maximum: number,
) {
  return Math.min(maximum, Math.max(minimum, value));
}

export function getThermalLevel(
  temperature: number,
): ThermalLevel {
  if (temperature <= 0) return "freezing";
  if (temperature < 12) return "cold";
  if (temperature < 19) return "cool";
  if (temperature < 25) return "comfortable";
  if (temperature < 32) return "warm";
  if (temperature < 40) return "hot";

  return "extreme";
}

export function getThermalAppearance(
  temperature: number,
) {
  return THERMAL_LEVELS[getThermalLevel(temperature)];
}

export function getWeatherCondition(
  code: number,
): WeatherCondition {
  if (code >= 95 && code <= 99) {
    return "storm";
  }

  if (
    (code >= 71 && code <= 77) ||
    code === 85 ||
    code === 86
  ) {
    return "snow";
  }

  if (
    (code >= 61 && code <= 67) ||
    (code >= 80 && code <= 82)
  ) {
    return "rain";
  }

  if (code >= 51 && code <= 57) {
    return "drizzle";
  }

  if (code === 45 || code === 48) {
    return "fog";
  }

  if (code === 3) {
    return "cloudy";
  }

  if (code === 1 || code === 2) {
    return "partly-cloudy";
  }

  return "clear";
}

function getWeatherPeriod(
  forecast?: WeatherForecast,
): WeatherPeriod {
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

function getCloudOpacity(
  condition: WeatherCondition,
  cloudCover?: number,
) {
  if (cloudCover !== undefined) {
    return clamp(cloudCover / 100, 0, 0.85);
  }

  return CONDITION_CLOUD_OPACITY[condition];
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
    return Math.round(
      clamp(12 + precipitation * 5, 12, 64),
    );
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

function getRainSlant(
  wind?: number,
  direction?: number,
) {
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

function getWeatherModel(
  forecast?: WeatherForecast,
) {
  const current = forecast?.current;

  const code =
    current?.weather_code ?? forecast?.code ?? 0;

  const temperature = current?.temperature_2m;

  const apparent =
    current?.apparent_temperature ?? temperature;

  const humidity =
    current?.relative_humidity_2m ?? undefined;

  const wind =
    current?.wind_speed_10m ?? undefined;

  const windDirection =
    current?.wind_direction_10m ?? undefined;

  const windGusts =
    current?.wind_gusts_10m ?? undefined;

  const precipitation =
    current?.precipitation ?? undefined;

  const cloudCover =
    current?.cloud_cover ?? undefined;

  const rainChance =
    forecast?.rainChance ?? undefined;

  const condition = getWeatherCondition(code);
  const period = getWeatherPeriod(forecast);

  const thermal =
    apparent === undefined
      ? "comfortable"
      : getThermalLevel(apparent);

  return {
    code,
    temperature,
    apparent,
    humidity,
    wind,
    windDirection,
    windGusts,
    precipitation,
    cloudCover,
    rainChance,
    condition,
    period,
    thermal,

    rainDensity: getRainDensity(
      condition,
      code,
      precipitation,
    ),

    rainSlant: getRainSlant(
      wind,
      windDirection,
    ),

    humidityOpacity:
      getHumidityOpacity(humidity),

    heatOpacity:
      getHeatOpacity(apparent),

    windDuration:
      getWindDuration(wind),

    cloudOpacity:
      getCloudOpacity(condition, cloudCover),
  };
}

type WeatherModel = ReturnType<
  typeof getWeatherModel
>;

function getSceneStyle(
  model: WeatherModel,
): WeatherSceneStyle {
  return {
    "--weather-cloud-opacity":
      model.cloudOpacity,

    "--weather-humidity-opacity":
      model.humidityOpacity,

    "--weather-rain-opacity":
      model.condition === "storm" ? 0.65 : 0.42,

    "--weather-wind-duration":
      `${model.windDuration}s`,

    "--weather-heat-opacity":
      model.heatOpacity,
  };
}

function getCelestialOpacity(
  model: WeatherModel,
) {
  if (OBSCURED_CONDITIONS.has(model.condition)) {
    return 0;
  }

  if (
    model.condition === "cloudy" ||
    model.condition === "fog"
  ) {
    return 0.28;
  }

  if (model.cloudCover !== undefined) {
    return clamp(
      1 - model.cloudCover / 115,
      0.12,
      1,
    );
  }

  return 1;
}

function WeatherDefinitions({
  gradientId,
  moonMaskId,
}: {
  gradientId: string;
  moonMaskId: string;
}) {
  return (
    <defs>
      <radialGradient id={gradientId}>
        <stop
          offset="0%"
          stopColor="var(--weather-glow, #ffe1a1)"
          stopOpacity=".6"
        />

        <stop
          offset="45%"
          stopColor="var(--weather-glow, #ffc879)"
          stopOpacity=".18"
        />

        <stop
          offset="100%"
          stopColor="var(--weather-glow, #ffc879)"
          stopOpacity="0"
        />
      </radialGradient>

      <mask
        id={moonMaskId}
        maskUnits="userSpaceOnUse"
        x="240"
        y="40"
        width="80"
        height="80"
      >
        <rect
          x="240"
          y="40"
          width="80"
          height="80"
          fill="white"
        />

        <circle
          cx="291"
          cy="70"
          r="23"
          fill="black"
        />
      </mask>
    </defs>
  );
}

function WeatherMoon({
  moonMaskId,
}: {
  moonMaskId: string;
}) {
  return (
    <>
      <circle
        cx="280"
        cy="80"
        r="44"
        className="weather-moon-halo"
      />

      <circle
        cx="280"
        cy="80"
        r="25"
        className="weather-moon"
        mask={`url(#${moonMaskId})`}
      />
    </>
  );
}

function WeatherSun({
  gradientId,
  lowSun,
}: {
  gradientId: string;
  lowSun: boolean;
}) {
  const y = lowSun ? 155 : 80;

  return (
    <>
      <circle
        cx="280"
        cy={y}
        r="75"
        fill={`url(#${gradientId})`}
        className="weather-solar-halo"
      />

      <circle
        cx="280"
        cy={y}
        r={lowSun ? 34 : 28}
        className="daylight-orb"
      />
    </>
  );
}

function WeatherCelestial({
  model,
  gradientId,
  moonMaskId,
}: {
  model: WeatherModel;
  gradientId: string;
  moonMaskId: string;
}) {
  const opacity = getCelestialOpacity(model);

  if (opacity === 0) return null;

  const lowSun =
    model.period === "sunrise" ||
    model.period === "sunset";

  return (
    <g
      className="daylight-depth daylight-depth-sky"
      opacity={opacity}
    >
      {model.period === "night" ? (
        <WeatherMoon moonMaskId={moonMaskId} />
      ) : (
        <WeatherSun
          gradientId={gradientId}
          lowSun={lowSun}
        />
      )}
    </g>
  );
}

function WeatherStars() {
  return (
    <g className="weather-stars">
      {Array.from({ length: 24 }, (_, index) => (
        <circle
          key={index}
          className="daylight-star"
          cx={(index * 73 + 19) % 360}
          cy={(index * 41 + 7) % 170}
          r={index % 3 === 0 ? 1.4 : 0.7}
          style={{
            animationDelay: `${-(index % 7)}s`,
          }}
        />
      ))}
    </g>
  );
}

function WeatherClouds() {
  return (
    <>
      <g className="weather-cloud-layer weather-cloud-far">
        <path d="M-50 70 Q10 38 45 63 Q78 25 115 63 Q158 43 210 78 H-50Z" />

        <path d="M190 39 Q220 13 249 34 Q278 8 306 34 Q340 20 390 55 H190Z" />
      </g>

      <g className="daylight-clouds weather-cloud-layer weather-cloud-near">
        <path d="M-30 110 Q10 83 45 102 Q68 65 104 101 Q146 88 180 117 H-30Z" />

        <path d="M180 65 Q210 43 239 61 Q268 33 292 60 Q325 48 365 78 H180Z" />
      </g>
    </>
  );
}

function WeatherGrass() {
  return (
    <>
      {Array.from({ length: 9 }, (_, index) => (
        <g
          key={index}
          transform={`translate(${index * 43 - 8} ${260 + (index % 3) * 12})`}
        >
          <path
            className="daylight-grass"
            style={{
              animationDelay: `${-(index % 5)}s`,
            }}
            d="M0 65 Q-4 24 0 0 M0 32 Q-14 14 -18 17 M0 22 Q12 5 16 8"
            fill="none"
            strokeWidth="1.3"
          />
        </g>
      ))}
    </>
  );
}

function WeatherLandscape() {
  return (
    <>
      <g className="daylight-depth daylight-depth-far">
        <path
          className="weather-landscape-far"
          d="M-20 197 Q60 137 125 183 T235 163 T380 179 V360 H-20Z"
        />
      </g>

      <g className="daylight-depth daylight-depth-mid">
        <path
          className="weather-landscape-mid"
          d="M-20 224 Q65 176 143 217 T380 191 V360 H-20Z"
        />
      </g>

      <g className="daylight-depth daylight-depth-near">
        <path
          className="weather-landscape-near"
          d="M-20 256 Q87 201 173 246 T380 226 V360 H-20Z"
        />

        <WeatherGrass />
      </g>
    </>
  );
}

function WeatherMist() {
  return (
    <g className="weather-mist">
      {Array.from({ length: 5 }, (_, index) => (
        <ellipse
          key={index}
          className="weather-mist-layer"
          cx={index % 2 === 0 ? 100 : 280}
          cy={155 + index * 35}
          rx={160 + index * 12}
          ry={9 + index * 3}
          style={{
            animationDelay: `${-index * 3}s`,
          }}
        />
      ))}
    </g>
  );
}

function WeatherHeat() {
  return (
    <g className="weather-heat">
      {Array.from({ length: 6 }, (_, index) => (
        <path
          key={index}
          className="weather-heat-wave"
          d={`M${190 + index * 24} 245 q-9 -12 0 -24 t0 -24 t0 -24`}
          style={{
            animationDelay: `${-index * 0.7}s`,
          }}
          fill="none"
          strokeWidth="1.2"
        />
      ))}
    </g>
  );
}

function WeatherRain({
  density,
  slant,
}: {
  density: number;
  slant: number;
}) {
  return (
    <g className="weather-precipitation">
      {Array.from({ length: density }, (_, index) => (
        <path
          key={index}
          className="daylight-rain"
          style={{
            animationDelay: `${-(index % 13) / 10}s`,
          }}
          d={`M${(index * 31) % 390 - 15} ${(index * 47) % 460 - 60} l${slant} ${12 + (index % 4) * 3}`}
          strokeWidth={index % 3 === 0 ? 1.3 : 0.8}
          strokeLinecap="round"
        />
      ))}
    </g>
  );
}

function WeatherSnow() {
  return (
    <g className="weather-snow">
      {Array.from({ length: 38 }, (_, index) => (
        <circle
          key={index}
          className="weather-snowflake"
          cx={(index * 53) % 360}
          cy={(index * 71) % 400 - 30}
          r={index % 3 === 0 ? 2 : 1}
          style={{
            animationDelay: `${-(index % 11)}s`,
            animationDuration: `${8 + (index % 6)}s`,
          }}
        />
      ))}
    </g>
  );
}

function WeatherLightning() {
  return (
    <g className="weather-lightning">
      <path
        d="M265 18 L243 68 L264 64 L238 124 L290 49 L268 54 L285 18Z"
        fill="#e7e9ff"
      />
    </g>
  );
}

function WeatherAtmosphere({
  model,
}: {
  model: WeatherModel;
}) {
  const showMist =
    model.condition === "fog" ||
    model.humidityOpacity > 0.04;

  const showHeat =
    model.heatOpacity > 0 &&
    model.condition !== "snow" &&
    model.condition !== "storm";

  return (
    <>
      {showMist && <WeatherMist />}

      {showHeat && <WeatherHeat />}

      {model.rainDensity > 0 && (
        <WeatherRain
          density={model.rainDensity}
          slant={model.rainSlant}
        />
      )}

      {model.condition === "snow" && (
        <WeatherSnow />
      )}

      {model.condition === "storm" && (
        <WeatherLightning />
      )}
    </>
  );
}

function WeatherConditionIndicator({
  model,
}: {
  model: WeatherModel;
}) {
  const ConditionIcon =
    model.period === "night" &&
    model.condition === "clear"
      ? MoonStar
      : CONDITION_ICONS[model.condition];

  return (
    <span className="weather-indicator weather-condition-indicator">
      <ConditionIcon
        className="size-4"
        aria-hidden="true"
      />

      {CONDITION_LABELS[model.condition]}
    </span>
  );
}

function WeatherThermalIndicator({
  temperature,
  apparent = false,
}: {
  temperature: number;
  apparent?: boolean;
}) {
  const level = getThermalLevel(temperature);
  const thermal = THERMAL_LEVELS[level];
  const ThermalIcon = thermal.icon;

  const label = apparent
    ? "Sensação térmica"
    : "Temperatura";

  return (
    <span
      className="weather-indicator"
      data-thermal={level}
      title={`${label}: ${temperature}°C · ${thermal.label}`}
    >
      <ThermalIcon
        className="size-4"
        aria-hidden="true"
      />

      <span className="font-semibold tabular-nums">
        {Math.round(temperature)}°
      </span>

      <span className="weather-indicator-label">
        {apparent ? "Sensação" : "Temperatura"}
      </span>
    </span>
  );
}

function WeatherHumidityIndicator({
  humidity,
}: {
  humidity: number;
}) {
  const level =
    humidity >= 80
      ? "high"
      : humidity < 30
        ? "low"
        : "normal";

  return (
    <span
      className="weather-indicator weather-humidity-indicator"
      data-humidity={level}
      title={`Umidade relativa: ${Math.round(humidity)}%`}
    >
      <Droplets
        className="size-4"
        aria-hidden="true"
      />

      <span className="font-semibold tabular-nums">
        {Math.round(humidity)}%
      </span>

      <span className="weather-indicator-label">
        Umidade
      </span>
    </span>
  );
}

function WeatherRainIndicator({
  chance,
}: {
  chance: number;
}) {
  return (
    <span
      className="weather-indicator"
      title={`Probabilidade máxima de precipitação hoje: ${chance}%`}
    >
      <Umbrella
        className="size-4 text-sky-200"
        aria-hidden="true"
      />

      <span className="font-semibold text-sky-200 tabular-nums">
        {Math.round(chance)}%
      </span>

      <span className="weather-indicator-label">
        Chuva
      </span>
    </span>
  );
}

function WeatherWindIndicator({
  wind,
  gusts,
}: {
  wind: number;
  gusts?: number;
}) {
  const description =
    gusts === undefined
      ? `Vento: ${Math.round(wind)} km/h`
      : `Vento: ${Math.round(wind)} km/h · Rajadas: ${Math.round(gusts)} km/h`;

  return (
    <span
      className="weather-indicator weather-wind-indicator"
      title={description}
    >
      <Wind
        className="size-4"
        aria-hidden="true"
      />

      <span className="font-semibold tabular-nums">
        {Math.round(wind)}
      </span>

      <span className="weather-indicator-label">
        km/h
      </span>
    </span>
  );
}

function WeatherPrecipitationIndicator({
  precipitation,
}: {
  precipitation: number;
}) {
  if (precipitation <= 0) return null;

  const amount = new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 1,
  }).format(precipitation);

  return (
    <span
      className="weather-indicator"
      title={`Precipitação no intervalo atual: ${amount} mm`}
    >
      <CloudRain
        className="size-4 text-sky-200"
        aria-hidden="true"
      />

      <span className="font-semibold text-sky-200 tabular-nums">
        {amount}
      </span>

      <span className="weather-indicator-label">
        mm
      </span>
    </span>
  );
}

function WeatherIndicators({
  model,
}: {
  model: WeatherModel;
}) {
  return (
    <div
      className="weather-indicators"
      role="group"
      aria-label="Condições meteorológicas"
    >
      <WeatherConditionIndicator model={model} />

      {model.temperature !== undefined && (
        <WeatherThermalIndicator
          temperature={model.temperature}
        />
      )}

      {model.apparent !== undefined && (
        <WeatherThermalIndicator
          temperature={model.apparent}
          apparent
        />
      )}

      {model.humidity !== undefined && (
        <WeatherHumidityIndicator
          humidity={model.humidity}
        />
      )}

      {model.rainChance !== undefined && (
        <WeatherRainIndicator
          chance={model.rainChance}
        />
      )}

      {model.precipitation !== undefined && (
        <WeatherPrecipitationIndicator
          precipitation={model.precipitation}
        />
      )}

      {model.wind !== undefined && (
        <WeatherWindIndicator
          wind={model.wind}
          gusts={model.windGusts}
        />
      )}
    </div>
  );
}

function WeatherArtwork({
  model,
  gradientId,
  moonMaskId,
}: {
  model: WeatherModel;
  gradientId: string;
  moonMaskId: string;
}) {
  const showStars =
    model.period === "night" &&
    (model.condition === "clear" ||
      model.condition === "partly-cloudy");

  return (
    <svg
      viewBox="0 0 360 340"
      preserveAspectRatio="xMidYMid slice"
      focusable="false"
    >
      <WeatherDefinitions
        gradientId={gradientId}
        moonMaskId={moonMaskId}
      />

      {showStars && <WeatherStars />}

      <WeatherCelestial
        model={model}
        gradientId={gradientId}
        moonMaskId={moonMaskId}
      />

      <WeatherClouds />

      <WeatherLandscape />

      <WeatherAtmosphere model={model} />
    </svg>
  );
}

export function WeatherScene({
  forecast,
  showIndicators = false,
}: WeatherSceneProps) {
  const id = useId();

  const gradientId = `${id}-solar-halo`;
  const moonMaskId = `${id}-moon-mask`;

  const model = getWeatherModel(forecast);

  return (
    <>
      <div
        className="daylight-scene"
        data-scene={model.period}
        data-period={model.period}
        data-condition={model.condition}
        data-thermal={model.thermal}
        style={getSceneStyle(model)}
        aria-hidden="true"
      >
        <WeatherArtwork
          model={model}
          gradientId={gradientId}
          moonMaskId={moonMaskId}
        />
      </div>

      {forecast && showIndicators && (
        <WeatherIndicators model={model} />
      )}
    </>
  );
}
