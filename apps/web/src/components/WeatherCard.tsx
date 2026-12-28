import type { ReactNode } from "react";
import { WeatherScene, getThermalAppearance } from "./WeatherScene";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "./ui/dropdown-menu";
import { Squircle } from "./ui/squircle";
import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { z } from "@rodkisten/jardim-contracts";
import { Button, Input } from "@rodkisten/girassol/react";
import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  Droplets,
  Ellipsis,
  Flame,
  MapPin,
  MoonStar,
  Snowflake,
  Sun,
  ThermometerSun,
  Umbrella,
  Wind,
} from "lucide-react";
import {
  City,
  Cities,
  Forecast,
  read,
  write,
  condition,
  placeKey,
} from "../utils/weather";
import { integrationRequest } from "../utils/integrations";
import { localDay } from "../utils/timeline";
import { db } from "../utils/db";
import { useMemories } from "../hooks/useMemories";
type Place = z.infer<typeof City>;
export function WeatherCard({ heading }: { heading?: ReactNode }) {
  const [city, setCity] = useState<Place | null>(() => {
      const parsed = City.safeParse(read(placeKey));
      return parsed.success ? parsed.data : null;
    }),
    [q, setQ] = useState(""),
    [message, setMessage] = useState("");
  const [cityPicker, setCityPicker] = useState(false);
  const memories = useMemories();
  const forecast = useQuery({
    queryKey: ["weather-v2", city?.latitude, city?.longitude],
    enabled: !!city,
    queryFn: async () => {
      if (!city) throw new Error("Escolha uma cidade.");
      const value = Forecast.parse(
        await integrationRequest(
          "/v2/weather?latitude=" +
            city.latitude +
            "&longitude=" +
            city.longitude,
        ),
      );
      write("jardim.weather.v2", value);
      return value;
    },
    initialData: () => {
      const cached = Forecast.safeParse(read("jardim.weather.v2"));
      return cached.success &&
        cached.data.current &&
        cached.data.latitude === city?.latitude &&
        cached.data.longitude === city?.longitude
        ? cached.data
        : undefined;
    },
    initialDataUpdatedAt: () => {
      const cached = Forecast.safeParse(read("jardim.weather.v2"));
      return cached.success ? Date.parse(cached.data.retrievedAt) : 0;
    },
    staleTime: 10 * 60000,
    refetchInterval: 10 * 60000,
    retry: 1,
    refetchOnMount: "always",
  });
  const search = useMutation({
    mutationFn: async () =>
      Cities.parse(
        await integrationRequest(
          "/v2/weather/search?q=" + encodeURIComponent(q),
        ),
      ),
  });
  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        const pending = read("jardim.city.pending");
        const local = City.safeParse(read(placeKey));
        if (pending && local.success) {
          await integrationRequest("/v2/preferences", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ city: local.data }),
          });
          if (JSON.stringify(read(placeKey)) === JSON.stringify(local.data))
            write("jardim.city.pending", false);
          return;
        }
        const data = z
          .object({ city: City.nullable().optional() })
          .parse(await integrationRequest("/v2/preferences"));
        if (active && data.city && !read("jardim.city.pending")) {
          setCity(data.city);
          write(placeKey, data.city);
        }
      } catch {
        /* Optional operation failed; retain the existing local state. */
      }
    }
    void restore();
    window.addEventListener("online", restore);
    return () => {
      active = false;
      window.removeEventListener("online", restore);
    };
  }, []);
  const choose = useMutation({
    mutationFn: async (place: Place) => {
      setCity(place);
      write(placeKey, place);
      write("jardim.city.pending", true);
      await integrationRequest("/v2/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ city: place }),
      });
      if (JSON.stringify(read(placeKey)) === JSON.stringify(place))
        write("jardim.city.pending", false);
    },
  });
  const value = forecast.data,
    day = localDay(
      new Date(),
      value?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
    );
  const recorded = memories.memories.some(
    (m) =>
      m.tags.includes("clima") &&
      localDay(
        m.createdAt,
        value?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
      ) === day,
  );
  const save = useMutation({
    mutationFn: async () => {
      if (!value || !city || value.date !== day || recorded) return;
      await db.plant({
        title: "Clima · " + city.label,
        body:
          value.minimum +
          "–" +
          value.maximum +
          " °C · " +
          city.label +
          "\n" +
          condition(value.code) +
          " · Previsão para " +
          value.date +
          "\nFonte: Open-Meteo · https://open-meteo.com\n[clima:" +
          JSON.stringify(value) +
          "]",
        tags: ["clima"],
      });
    },
    onSuccess: () => setMessage("Previsão guardada."),
  });
  const current = value?.current;
  const temperature = current?.temperature_2m;
  const apparent = current?.apparent_temperature;
  const humidity = current?.relative_humidity_2m;
  const wind = current?.wind_speed_10m;
  const thermal = temperature === undefined
    ? undefined
    : getThermalAppearance(temperature);
  const apparentThermal = apparent === undefined
    ? undefined
    : getThermalAppearance(apparent);
  const conditionCode = current?.weather_code ?? value?.code ?? 0;
  const night = current?.is_day === 0;
  const ConditionIcon =
    conditionCode >= 95 ? CloudLightning
    : [71, 73, 75, 77, 85, 86].includes(conditionCode) ? CloudSnow
    : conditionCode >= 61 && conditionCode <= 82 ? CloudRain
    : conditionCode >= 51 && conditionCode <= 57 ? CloudDrizzle
    : conditionCode === 45 || conditionCode === 48 ? CloudFog
    : conditionCode === 3 ? Cloud
    : conditionCode === 1 || conditionCode === 2 ? CloudSun
    : night ? MoonStar : Sun;
  const hourly = value?.hourly && current
    ? value.hourly.time
        .map((time, index) => ({ time, index }))
        .filter(({ time }) => time >= current.time)
        .slice(0, 5)
    : [];

  return (
    <Squircle radius={24} className="daylight-hero p-4 sm:p-6">
      <WeatherScene forecast={value} />
      {heading}
      <div className="mt-5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-xs opacity-80">
            <MapPin className="size-3" />
            {city?.label.split(",")[0] || "Escolher cidade"}
          </span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Opções do clima"
                className="flex size-10 items-center justify-center rounded-full border-0 bg-black/20 text-white shadow-[inset_0_1px_1px_#ffffff1c,0_6px_16px_#0002] backdrop-blur-[12px] backdrop-saturate-[1.8] transition-transform duration-200 active:scale-90 motion-reduce:transition-none"
              >
                <Ellipsis className="size-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem
                disabled={forecast.isFetching || !city}
                onSelect={() => void forecast.refetch()}
              >
                Atualizar clima
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={
                  !value || recorded || save.isPending || value.date !== day
                }
                onSelect={() => save.mutate()}
              >
                Guardar previsão
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setCityPicker(true)}>
                Trocar cidade
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {value ? (
          <>
            {temperature !== undefined ? (
              <p
                className="daylight-degrees tabular-nums"
                style={{ color: thermal?.color }}
              >
                {Math.round(temperature)}°
              </p>
            ) : (
              <p className="text-xs opacity-80">
                Temperatura atual indisponível
              </p>
            )}
            <p className="flex items-center gap-2 text-sm font-medium">
              <ConditionIcon className="size-4 text-amber-100" aria-hidden="true" />
              {condition(conditionCode)}
            </p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className="text-sky-200">↓ {Math.round(value.minimum)}°</span>
              <span className="text-orange-200">↑ {Math.round(value.maximum)}°</span>
              {apparent !== undefined && (
                <span
                  className="inline-flex items-center gap-1 font-medium"
                  style={{ color: apparentThermal?.color }}
                  title="Sensação térmica"
                >
                  {apparent >= 32 ? (
                    <Flame className="size-3.5" aria-hidden="true" />
                  ) : apparent < 12 ? (
                    <Snowflake className="size-3.5" aria-hidden="true" />
                  ) : (
                    <ThermometerSun className="size-3.5" aria-hidden="true" />
                  )}
                  Sensação {Math.round(apparent)}°
                </span>
              )}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {humidity != null && (
                <span className="inline-flex min-h-7 items-center gap-1.5 rounded-full border-0 bg-black/20 px-2.5 py-1 text-[11px] font-medium text-teal-100 shadow-[inset_0_1px_1px_#ffffff1c] backdrop-blur-[12px] backdrop-saturate-[1.8]">
                  <Droplets className="size-3.5" aria-hidden="true" />
                  {Math.round(humidity)}%
                </span>
              )}
              {wind != null && (
                <span className="inline-flex min-h-7 items-center gap-1.5 rounded-full border-0 bg-black/20 px-2.5 py-1 text-[11px] font-medium text-blue-100 shadow-[inset_0_1px_1px_#ffffff1c] backdrop-blur-[12px] backdrop-saturate-[1.8]">
                  <Wind className="size-3.5" aria-hidden="true" />
                  {Math.round(wind)} km/h
                </span>
              )}
              {value.rainChance != null && (
                <span
                  className="inline-flex min-h-7 items-center gap-1.5 rounded-full border-0 bg-black/20 px-2.5 py-1 text-[11px] font-medium text-sky-100 shadow-[inset_0_1px_1px_#ffffff1c] backdrop-blur-[12px] backdrop-saturate-[1.8]"
                  title="Probabilidade máxima de precipitação hoje"
                >
                  <Umbrella className="size-3.5" aria-hidden="true" />
                  {Math.round(value.rainChance)}%
                </span>
              )}
            </div>
            {value.hourly && hourly.length > 0 && (
              <div
                className="mt-3 grid grid-cols-5 gap-1.5"
                aria-label="Previsão horária"
              >
                {hourly.map(({ time, index }) => {
                  const hourlyTemperature =
                    value.hourly!.temperature_2m[index];
                  const hourlyCode = value.hourly!.weather_code[index];
                  const probability =
                    value.hourly!.precipitation_probability[index];
                  if (hourlyTemperature === undefined) return null;
                  const HourIcon =
                    hourlyCode !== undefined && hourlyCode >= 95
                      ? CloudLightning
                      : hourlyCode !== undefined && [71, 73, 75, 77, 85, 86].includes(hourlyCode)
                        ? CloudSnow
                        : hourlyCode !== undefined && hourlyCode >= 51
                          ? CloudRain
                          : hourlyCode === 3 ? Cloud
                          : hourlyCode === 1 || hourlyCode === 2
                            ? CloudSun : Sun;
                  const appearance = getThermalAppearance(hourlyTemperature);
                  return (
                    <div
                      key={time}
                      className="flex min-w-0 flex-col items-center gap-1 rounded-[20px] border-0 bg-black/20 px-1 py-2.5 text-center shadow-[inset_0_1px_1px_#ffffff1c,0_5px_14px_#0002] backdrop-blur-[12px] backdrop-saturate-[1.8]"
                    >
                      <span className="text-[10px] text-white/80">
                        {time.slice(11, 16).replace(":", "h")}
                      </span>
                      <HourIcon className="size-4 text-amber-100" aria-hidden="true" />
                      <span
                        className="text-base font-bold tabular-nums"
                        style={{ color: appearance.color }}
                      >
                        {Math.round(hourlyTemperature)}°
                      </span>
                      <span className="text-[10px] text-sky-100/90">
                        {probability == null ? "–" : String(probability) + "%"}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
            <p className="text-[10px] opacity-70">
              {value.date === day
                ? "Open-Meteo"
                : "Previsão anterior · " + value.date}
            </p>
          </>
        ) : (
          <p className="text-xs opacity-80">
            {city ? "Consultando clima…" : "Configure sua cidade no menu."}
          </p>
        )}
        {cityPicker && (
          <div className="rounded-xl bg-black/30 p-3">
            <button
              type="button"
              className="text-xs"
              onClick={() => setCityPicker(false)}
            >
              Fechar
            </button>
            <form
              className="mt-2 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                search.mutate();
              }}
            >
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                minLength={2}
                maxLength={80}
                required
                placeholder="Buscar cidade"
              />
              <Button disabled={search.isPending}>Buscar</Button>
            </form>
            {search.data?.cities.map((place) => (
              <Button
                key={place.latitude + ":" + place.longitude}
                variant="ghost"
                disabled={choose.isPending}
                onClick={() => {
                  choose.mutate(place);
                  setCityPicker(false);
                }}
              >
                {place.label}
              </Button>
            ))}
          </div>
        )}
        {message && <p role="status">{message}</p>}
        {[forecast.error, search.error, choose.error, save.error]
          .filter(Boolean)
          .map((error, i) => (
            <p key={i} role="alert" className="text-xs">
              {error?.message}
            </p>
          ))}
      </div>
    </Squircle>
  );
}
