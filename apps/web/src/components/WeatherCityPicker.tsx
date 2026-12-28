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
