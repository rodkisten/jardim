
import type { z } from "@rodkisten/jardim-contracts";
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  Droplets,
  Flame,
  MoonStar,
  Snowflake,
  Sun,
  Thermometer,
  ThermometerSnowflake,
  ThermometerSun,
  Wind,
} from "lucide-react";
import { useId, type CSSProperties } from "react";
import type { Forecast } from "../utils/weather";
import "./weather-scene.css";

type WeatherForecast = z.infer<typeof Forecast>;

type WeatherCurrent = NonNullable<
  WeatherForecast["current"]
> & {
  relative_humidity_2m?: number;
  precipitation?: number;
  wind_speed_10m?: number;
  cloud_cover?: number;
};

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
  "partly-cloudy": Cloud,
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
  if (code >= 95 && code <= 99) return "storm";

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

  if (code >= 51 && code <= 57) return "drizzle";
  if (code === 45 || code === 48) return "fog";
  if (code === 3) return "cloudy";
  if (code === 1 || code === 2) return "partly-cloudy";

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

  if (sunsetDistance < 3_600_000) return "sunset";
  if (sunriseDistance < 2_700_000) return "sunrise";

  return current.is_day === 0 ? "night" : "day";
}

function getCloudOpacity(
  condition: WeatherCondition,
  cloudCover?: number,
) {
  if (cloudCover !== undefined) {
    return clamp(cloudCover / 100, 0.04, 0.85);
  }

  const opacity = {
    clear: 0.07,
    "partly-cloudy": 0.28,
    cloudy: 0.65,
    fog: 0.42,
    drizzle: 0.48,
    rain: 0.62,
    snow: 0.48,
    storm: 0.8,
  };

  return opacity[condition];
}

function getRainDensity(
  condition: WeatherCondition,
  code: number,
  precipitation?: number,
) {
  if (
    condition !== "rain" &&
    condition !== "drizzle" &&
    condition !== "storm"
  ) {
    return 0;
  }

  if (precipitation !== undefined) {
    return Math.round(
      clamp(12 + precipitation * 5, 12, 64),
    );
  }

  if (condition === "storm") return 64;
  if (condition === "drizzle") return 18;

  if ([65, 67, 82].includes(code)) return 56;
  if ([63, 81].includes(code)) return 40;

  return 26;
}

function getWeatherModel(
  forecast?: WeatherForecast,
) {
  const current = forecast?.current as
    | WeatherCurrent
    | undefined;

  const code =
    current?.weather_code ?? forecast?.code ?? 0;

  const temperature = current?.temperature_2m;
  const apparent =
    current?.apparent_temperature ?? temperature;

  const humidity = current?.relative_humidity_2m;
  const wind = current?.wind_speed_10m;

  const condition = getWeatherCondition(code);
  const period = getWeatherPeriod(forecast);

  const thermal =
    apparent === undefined
      ? "comfortable"
      : getThermalLevel(apparent);

  const rainDensity = getRainDensity(
    condition,
    code,
    current?.precipitation,
  );

  const humidityOpacity =
    humidity === undefined
      ? 0
      : clamp((humidity - 65) / 35, 0, 1) * 0.38;

  const heatOpacity =
    apparent === undefined
      ? 0
      : clamp((apparent - 30) / 15, 0, 1);

  const windDuration =
    wind === undefined
      ? 24
      : clamp(32 - wind * 0.6, 6, 32);

  return {
    code,
    temperature,
    apparent,
    humidity,
    wind,
    condition,
    period,
    thermal,
    rainDensity,
    humidityOpacity,
    heatOpacity,
    windDuration,
    cloudOpacity: getCloudOpacity(
      condition,
      current?.cloud_cover,
    ),
  };
}

type WeatherModel = ReturnType<typeof getWeatherModel>;

function WeatherCelestial({
  model,
  gradientId,
  moonMaskId,
}: {
  model: WeatherModel;
  gradientId: string;
  moonMaskId: string;
}) {
  const night = model.period === "night";

  const obscured =
    model.condition === "storm" ||
    model.condition === "rain" ||
    model.condition === "snow" ||
    model.condition === "drizzle";

  if (obscured) return null;

  const opacity =
    model.condition === "cloudy" ||
    model.condition === "fog"
      ? 0.28
      : 1;

  const lowSun =
    model.period === "sunrise" ||
    model.period === "sunset";

  return (
    <g
      className="daylight-depth daylight-depth-sky"
      opacity={opacity}
    >
      {night ? (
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
      ) : (
        <>
          <circle
            cx="280"
            cy={lowSun ? 155 : 80}
            r="75"
            fill={`url(#${gradientId})`}
            className="weather-solar-halo"
          />

          <circle
            cx="280"
            cy={lowSun ? 155 : 80}
            r={lowSun ? 34 : 28}
            className="daylight-orb"
          />
        </>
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
}: {
  density: number;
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
          d={`M${(index * 31) % 390 - 15} ${(index * 47) % 460 - 60} l-5 ${12 + (index % 4) * 3}`}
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

function WeatherIndicators({
  model,
}: {
  model: WeatherModel;
}) {
  const thermal = THERMAL_LEVELS[model.thermal];

  const ThermalIcon = thermal.icon;

  const ConditionIcon =
    model.period === "night" &&
    model.condition === "clear"
      ? MoonStar
      : CONDITION_ICONS[model.condition];

  return (
    <div className="weather-indicators">
      <span className="weather-indicator weather-condition-indicator">
        <ConditionIcon className="size-4" />

        {CONDITION_LABELS[model.condition]}
      </span>

      {model.apparent !== undefined && (
        <span
          className="weather-indicator"
          data-thermal={model.thermal}
          title={`Sensação térmica: ${model.apparent}°C`}
        >
          <ThermalIcon className="size-4" />

          <span>{Math.round(model.apparent)}°</span>

          <span className="weather-indicator-label">
            Sensação
          </span>
        </span>
      )}

      {model.humidity !== undefined && (
        <span
          className="weather-indicator weather-humidity-indicator"
          data-humidity={
            model.humidity >= 80
              ? "high"
              : model.humidity < 30
                ? "low"
                : "normal"
          }
        >
          <Droplets className="size-4" />

          {Math.round(model.humidity)}%
        </span>
      )}

      {model.wind !== undefined && (
        <span className="weather-indicator weather-wind-indicator">
          <Wind className="size-4" />

          {Math.round(model.wind)} km/h
        </span>
      )}
    </div>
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

  const style: WeatherSceneStyle = {
    "--weather-cloud-opacity": model.cloudOpacity,
    "--weather-humidity-opacity": model.humidityOpacity,
    "--weather-rain-opacity":
      model.condition === "storm" ? 0.65 : 0.42,
    "--weather-wind-duration": `${model.windDuration}s`,
    "--weather-heat-opacity": model.heatOpacity,
  };

  const showStars =
    model.period === "night" &&
    (model.condition === "clear" ||
      model.condition === "partly-cloudy");

  const showMist =
    model.condition === "fog" ||
    model.humidityOpacity > 0.04;

  const showHeat =
    model.heatOpacity > 0 &&
    model.condition !== "snow" &&
    model.condition !== "storm";

  return (
    <>
      <div
        className="daylight-scene"
        data-scene={model.period}
        data-period={model.period}
        data-condition={model.condition}
        data-thermal={model.thermal}
        style={style}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 360 340"
          preserveAspectRatio="xMidYMid slice"
          focusable="false"
        >
          <defs>
            <radialGradient id={gradientId}>
              <stop
                offset="0%"
                stopColor="#ffe1a1"
                stopOpacity=".6"
              />

              <stop
                offset="45%"
                stopColor="#ffc879"
                stopOpacity=".18"
              />

              <stop
                offset="100%"
                stopColor="#ffc879"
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

          {showStars && <WeatherStars />}

          <WeatherCelestial
            model={model}
            gradientId={gradientId}
            moonMaskId={moonMaskId}
          />

          <WeatherClouds />

          <WeatherLandscape />

          {showMist && <WeatherMist />}

          {showHeat && <WeatherHeat />}

          {model.rainDensity > 0 && (
            <WeatherRain density={model.rainDensity} />
          )}

          {model.condition === "snow" && (
            <WeatherSnow />
          )}

          {model.condition === "storm" && (
            <WeatherLightning />
          )}
        </svg>
      </div>

      {showIndicators && (
        <WeatherIndicators model={model} />
      )}
    </>
  );
}
