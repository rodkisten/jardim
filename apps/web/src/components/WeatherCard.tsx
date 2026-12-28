import type { ReactNode } from "react";
import { WeatherScene } from "./WeatherScene";
import { WeatherDetails, weatherGlassSurface } from "./WeatherDetails";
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
function useWeatherCity() {
  const [city, setCity] = useState<Place | null>(() => {
      const parsed = City.safeParse(read(placeKey));
      return parsed.success ? parsed.data : null;
    }),
    [q, setQ] = useState("");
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
  return { city, q, setQ, search, choose };
}

function useWeatherForecast(city: Place | null) {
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
  return forecast;
}

function useWeatherSave(
  value: z.infer<typeof Forecast> | undefined,
  city: Place | null,
) {
  const [message, setMessage] = useState("");
  const memories = useMemories();
  const day = localDay(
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
  return { day, recorded, save, message };
}

function WeatherMenu({
  refreshDisabled,
  saveDisabled,
  onRefresh,
  onSave,
  onChoose,
}: {
  refreshDisabled: boolean;
  saveDisabled: boolean;
  onRefresh: () => void;
  onSave: () => void;
  onChoose: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Opções do clima"
          className={
            weatherGlassSurface +
            " flex size-11 shrink-0 items-center justify-center rounded-full text-white transition-transform duration-200 active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none"
          }
        >
          <Ellipsis className="size-4" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem disabled={refreshDisabled} onSelect={onRefresh}>
          Atualizar clima
        </DropdownMenuItem>
        <DropdownMenuItem disabled={saveDisabled} onSelect={onSave}>
          Guardar previsão
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onChoose}>Trocar cidade</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function WeatherCityPicker({
  state,
  onClose,
}: {
  state: ReturnType<typeof useWeatherCity>;
  onClose: () => void;
}) {
  const { q, setQ, search, choose } = state;
  return (
    <div className="rounded-xl bg-black/30 p-3">
      <button type="button" className="text-xs" onClick={onClose}>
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
          aria-label="Buscar cidade"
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
            onClose();
          }}
        >
          {place.label}
        </Button>
      ))}
    </div>
  );
}

export function WeatherCard({ heading }: { heading?: ReactNode }) {
  const cityState = useWeatherCity();
  const { city, search, choose } = cityState;
  const [cityPicker, setCityPicker] = useState(false);
  const forecast = useWeatherForecast(city);
  const value = forecast.data;
  const { day, recorded, save, message } = useWeatherSave(value, city);
  return (
    <Squircle radius={24} className="daylight-hero p-4 sm:p-6">
      <WeatherScene forecast={value} />
      {heading}
      <div className="mt-5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1 text-xs opacity-80">
            <MapPin className="size-3 shrink-0" aria-hidden="true" />
            {city?.label.split(",")[0] || "Escolher cidade"}
          </span>
          <WeatherMenu
            refreshDisabled={forecast.isFetching || !city}
            saveDisabled={
              !value || recorded || save.isPending || value.date !== day
            }
            onRefresh={() => void forecast.refetch()}
            onSave={() => save.mutate()}
            onChoose={() => setCityPicker(true)}
          />
        </div>
        {value ? (
          <WeatherDetails forecast={value} day={day} />
        ) : (
          <p className="text-xs opacity-80">
            {city ? "Consultando clima…" : "Configure sua cidade no menu."}
          </p>
        )}
        {cityPicker && (
          <WeatherCityPicker
            state={cityState}
            onClose={() => setCityPicker(false)}
          />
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
