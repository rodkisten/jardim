import { createElement } from "react";
import type { z } from "@rodkisten/jardim-contracts";
import { Droplets, Umbrella, Wind, type LucideIcon } from "lucide-react";
import { condition, type Forecast } from "../utils/weather";
import { getHourlyWeather } from "../utils/weather-hourly";
import { getThermalAppearance, getWeatherConditionIcon } from "./WeatherScene";

type WeatherForecast = z.infer<typeof Forecast>;

export const weatherGlassSurface =
  "border-0 bg-[#0c1418]/65 bg-[image:radial-gradient(ellipse_at_92%_0%,rgba(255,255,255,.12),transparent_58%)] shadow-[0_4px_12px_rgba(0,0,0,.12),inset_0_1px_1px_rgba(255,255,255,.12),inset_0_-1px_2px_rgba(255,255,255,.035)] supports-backdrop-filter:bg-[#0c1418]/30 supports-backdrop-filter:backdrop-blur-[12px] supports-backdrop-filter:backdrop-saturate-[1.8]";

function renderWeatherTemperature({ value }: { value: number }) {
  const thermal = getThermalAppearance(value);
  return (
    <p
      className="daylight-degrees tabular-nums"
      style={{ color: thermal.color }}
    >
      <span className="sr-only">Temperatura atual: </span>
      {Math.round(value)}°
      <span className="sr-only"> Celsius, {thermal.label}</span>
    </p>
  );
}

function renderApparentTemperature({ value }: { value: number }) {
  const thermal = getThermalAppearance(value);
  const Icon = thermal.icon;
  return (
    <span
      className="inline-flex items-center gap-1 font-medium"
      style={{ color: thermal.color }}
    >
      {createElement(Icon, {
        className: "size-3.5 shrink-0",
        "aria-hidden": true,
      })}
      Sensação {Math.round(value)}°
      <span className="sr-only"> Celsius, {thermal.label}</span>
    </span>
  );
}

function renderWeatherRange({ forecast }: { forecast: WeatherForecast }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
      <span className="text-sky-200">
        <span aria-hidden="true">↓ </span>
        <span className="sr-only">Mínima: </span>
        {Math.round(forecast.minimum)}°
      </span>
      <span className="text-orange-200">
        <span aria-hidden="true">↑ </span>
        <span className="sr-only">Máxima: </span>
        {Math.round(forecast.maximum)}°
      </span>
      {forecast.current &&
        renderApparentTemperature({
          value: forecast.current.apparent_temperature,
        })}
    </div>
  );
}

function renderWeatherMetric({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  tone: string;
}) {
  return (
    <span
      className={
        weatherGlassSurface +
        " inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium " +
        tone
      }
    >
      {createElement(Icon, {
        className: "size-3.5 shrink-0",
        "aria-hidden": true,
      })}
      <span className="sr-only">{label}: </span>
      {value}
    </span>
  );
}

function renderWeatherMetrics({ forecast }: { forecast: WeatherForecast }) {
  const humidity = forecast.current?.relative_humidity_2m;
  const wind = forecast.current?.wind_speed_10m;
  const chance = forecast.rainChance;
  if (humidity == null && wind == null && chance == null) return null;

  return (
    <div
      className="mt-2 flex flex-wrap items-center gap-1.5"
      role="group"
      aria-label="Condições meteorológicas"
    >
      {humidity != null &&
        renderWeatherMetric({
          icon: Droplets,
          label: "Umidade relativa",
          value: Math.round(humidity) + "%",
          tone: "text-teal-100",
        })}
      {wind != null &&
        renderWeatherMetric({
          icon: Wind,
          label: "Velocidade do vento",
          value: Math.round(wind) + " km/h",
          tone: "text-blue-100",
        })}
      {chance != null &&
        renderWeatherMetric({
          icon: Umbrella,
          label: "Probabilidade máxima de precipitação hoje",
          value: Math.round(chance) + "%",
          tone: "text-sky-100",
        })}
    </div>
  );
}

function renderWeatherHour({
  hour,
}: {
  hour: ReturnType<typeof getHourlyWeather>[number];
}) {
  const Icon = getWeatherConditionIcon(hour.code, hour.isDay);
  const thermal = getThermalAppearance(hour.temperature);
  const description =
    hour.code === undefined ? "Condição indisponível" : condition(hour.code);

  return (
    <li
      key={hour.time}
      className={
        weatherGlassSurface +
        " flex min-w-0 flex-col items-center gap-1 rounded-[20px] px-0.5 py-2.5 text-center"
      }
    >
      <time
        dateTime={hour.time}
        className="text-[10px] text-white/85 tabular-nums"
      >
        {hour.time.slice(11, 16).replace(":", "h")}
      </time>
      {createElement(Icon, {
        className: "size-4 shrink-0 text-amber-100",
        "aria-hidden": true,
      })}
      <span className="sr-only">{description}</span>
      <span
        className="text-sm font-bold tabular-nums sm:text-base"
        style={{ color: thermal.color }}
      >
        {Math.round(hour.temperature)}°
        <span className="sr-only"> Celsius, {thermal.label}</span>
      </span>
      <span className="text-[10px] text-sky-100/90 tabular-nums">
        <span className="sr-only">Probabilidade de precipitação: </span>
        {hour.probability === null ? (
          <>
            <span aria-hidden="true">–</span>
            <span className="sr-only">Indisponível</span>
          </>
        ) : (
          hour.probability + "%"
        )}
      </span>
    </li>
  );
}

function renderWeatherHourly({ forecast }: { forecast: WeatherForecast }) {
  const hours = getHourlyWeather(forecast);
  if (hours.length === 0) return null;
  return (
    <ul
      className="mt-3 grid grid-cols-5 gap-1 sm:gap-1.5"
      aria-label="Previsão horária"
    >
      {hours.map((hour) => renderWeatherHour({ hour }))}
    </ul>
  );
}

export function WeatherDetails({
  forecast,
  day,
}: {
  forecast: WeatherForecast;
  day: string;
}) {
  const current = forecast.current;
  const code = current?.weather_code ?? forecast.code;
  const Icon = getWeatherConditionIcon(code, current?.is_day);
  return (
    <>
      {current ? (
        renderWeatherTemperature({ value: current.temperature_2m })
      ) : (
        <p className="text-xs opacity-80">Temperatura atual indisponível</p>
      )}
      <p className="flex items-center gap-2 text-sm font-medium">
        {createElement(Icon, {
          className: "size-4 shrink-0 text-amber-100",
          "aria-hidden": true,
        })}
        {condition(code)}
      </p>
      {renderWeatherRange({ forecast: forecast })}
      {renderWeatherMetrics({ forecast: forecast })}
      {renderWeatherHourly({ forecast: forecast })}
      <p className="text-[10px] opacity-80">
        {forecast.date === day
          ? "Open-Meteo"
          : "Previsão anterior · " + forecast.date}
      </p>
    </>
  );
}
