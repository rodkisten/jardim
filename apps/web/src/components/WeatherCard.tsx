import type { ReactNode } from "react";
import { WeatherScene } from "./WeatherScene";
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
import { Ellipsis, MapPin } from "lucide-react";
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
                className="rounded-full bg-black/20 p-2"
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
            {value.current ? (
              <p className="daylight-degrees tabular-nums">
                {Math.round(value.current.temperature_2m)}°
              </p>
            ) : (
              <p className="text-xs opacity-80">
                Temperatura atual indisponível
              </p>
            )}
            <p className="text-sm font-medium">
              {condition(value.current?.weather_code ?? value.code)}
            </p>
            <p className="text-xs opacity-80">
              {Math.round(value.minimum)}° / {Math.round(value.maximum)}°
              {value.current &&
                " · Sensação " +
                  Math.round(value.current.apparent_temperature) +
                  "°"}
            </p>
            {value.hourly && value.current && (
              <div className="mt-3 flex gap-2 overflow-x-auto rounded-2xl bg-black/25 p-3">
                {value.hourly.time
                  .map((time, index) => ({ time, index }))
                  .filter(({ time }) => time >= value.current!.time)
                  .slice(0, 5)
                  .map(({ time, index }) => (
                    <div
                      key={time}
                      className="min-w-10 flex-1 text-center text-xs"
                    >
                      <div className="opacity-70">
                        {time.slice(11, 16).replace(":", "h")}
                      </div>
                      <div className="my-1 font-bold text-lg">
                        {Math.round(value.hourly!.temperature_2m[index]!)}°
                      </div>
                      <div className="opacity-70">
                        {value.hourly!.precipitation_probability[index] ?? "–"}%
                      </div>
                    </div>
                  ))}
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
