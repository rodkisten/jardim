import { createElement } from "react";
import { CloudRain, Droplets, Umbrella, Wind } from "lucide-react";
import {
  CONDITION_LABELS,
  getThermalAppearance,
  getThermalLevel,
  getWeatherConditionIcon,
  type WeatherModel,
} from "./WeatherSceneModel";

function renderWeatherConditionIndicator({ model }: { model: WeatherModel }) {
  const ConditionIcon = getWeatherConditionIcon(
    model.code,
    model.period === "night" ? 0 : 1,
  );

  return (
    <span className="weather-indicator weather-condition-indicator">
      {createElement(ConditionIcon, {
        className: "size-4",
        "aria-hidden": true,
      })}

      {CONDITION_LABELS[model.condition]}
    </span>
  );
}

function renderWeatherThermalIndicator({
  temperature,
  apparent = false,
}: {
  temperature: number;
  apparent?: boolean;
}) {
  const level = getThermalLevel(temperature);
  const thermal = getThermalAppearance(temperature);
  const ThermalIcon = thermal.icon;

  const label = apparent ? "Sensação térmica" : "Temperatura";

  return (
    <span
      className="weather-indicator"
      data-thermal={level}
      title={`${label}: ${temperature}°C · ${thermal.label}`}
    >
      <ThermalIcon className="size-4" aria-hidden="true" />

      <span className="font-semibold tabular-nums">
        {Math.round(temperature)}°
      </span>

      <span className="weather-indicator-label">
        {apparent ? "Sensação" : "Temperatura"}
      </span>
    </span>
  );
}

function renderWeatherHumidityIndicator({ humidity }: { humidity: number }) {
  const level = humidity >= 80 ? "high" : humidity < 30 ? "low" : "normal";

  return (
    <span
      className="weather-indicator weather-humidity-indicator"
      data-humidity={level}
      title={`Umidade relativa: ${Math.round(humidity)}%`}
    >
      <Droplets className="size-4" aria-hidden="true" />

      <span className="font-semibold tabular-nums">
        {Math.round(humidity)}%
      </span>

      <span className="weather-indicator-label">Umidade</span>
    </span>
  );
}

function renderWeatherRainIndicator({ chance }: { chance: number }) {
  return (
    <span
      className="weather-indicator"
      title={`Probabilidade máxima de precipitação hoje: ${chance}%`}
    >
      <Umbrella className="size-4 text-sky-200" aria-hidden="true" />

      <span className="font-semibold text-sky-200 tabular-nums">
        {Math.round(chance)}%
      </span>

      <span className="weather-indicator-label">Chuva</span>
    </span>
  );
}

function renderWeatherWindIndicator({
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
      <Wind className="size-4" aria-hidden="true" />

      <span className="font-semibold tabular-nums">{Math.round(wind)}</span>

      <span className="weather-indicator-label">km/h</span>
    </span>
  );
}

function renderWeatherPrecipitationIndicator({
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
      <CloudRain className="size-4 text-sky-200" aria-hidden="true" />

      <span className="font-semibold text-sky-200 tabular-nums">{amount}</span>

      <span className="weather-indicator-label">mm</span>
    </span>
  );
}

export function WeatherIndicators({ model }: { model: WeatherModel }) {
  return (
    <div
      className="weather-indicators"
      role="group"
      aria-label="Condições meteorológicas"
    >
      {renderWeatherConditionIndicator({ model: model })}

      {model.temperature !== undefined &&
        renderWeatherThermalIndicator({ temperature: model.temperature })}

      {model.apparent !== undefined &&
        renderWeatherThermalIndicator({
          temperature: model.apparent,
          apparent: true,
        })}

      {model.humidity !== undefined &&
        renderWeatherHumidityIndicator({ humidity: model.humidity })}

      {model.rainChance !== undefined &&
        renderWeatherRainIndicator({ chance: model.rainChance })}

      {model.precipitation !== undefined &&
        renderWeatherPrecipitationIndicator({
          precipitation: model.precipitation,
        })}

      {model.wind !== undefined &&
        renderWeatherWindIndicator({
          wind: model.wind,
          gusts: model.windGusts,
        })}
    </div>
  );
}
