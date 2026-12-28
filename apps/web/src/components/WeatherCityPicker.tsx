import { Button, Input } from "@rodkisten/girassol/react";
import type { WeatherCityState } from "./WeatherCard";

export function WeatherCityPicker({
  state,
  onClose,
}: {
  state: WeatherCityState;
  onClose: () => void;
}) {
  const { q, setQ, search, choose } = state;
  return (
    <div className="rounded-xl bg-black/30 p-3">
      <button
        type="button"
        className="min-h-11 rounded-lg px-2 text-sm focus-visible:outline-2 focus-visible:outline-white"
        onClick={onClose}
      >
        Fechar
      </button>
      <form
        className="mt-2 flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          search.mutate();
        }}
      >
        <Input
          className="min-w-0 text-base"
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
