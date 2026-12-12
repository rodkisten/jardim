import { WeatherCard } from "../../../components/WeatherCard";
import { Link } from "@tanstack/react-router";
import { Flower2, Plus } from "lucide-react";
export function HomeHero({
  now,
  diary,
  weather = false,
}: {
  now: Date;
  diary: boolean;
  weather?: boolean;
}) {
  const heading = (
    <div className="relative z-10">
      <p className="text-xs opacity-80">
        {now.toLocaleDateString("pt-BR", {
          weekday: "long",
          day: "numeric",
          month: "long",
        })}
      </p>
      <h1 className="jardim-editorial mt-1 text-2xl sm:text-3xl">
        O jardim do Rod
      </h1>
      <p className="mt-1 text-xs italic opacity-80">
        Todas as minhas eras florescem aqui.
      </p>
      {diary && !weather && (
        <Link
          to="/diary"
          className="mt-3 inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground"
        >
          <Plus className="size-4" /> Nova memória
        </Link>
      )}
    </div>
  );
  if (weather) return <WeatherCard heading={heading} />;
  return (
    <section className="relative overflow-hidden rounded-2xl border border-border bg-card px-4 py-4 sm:px-6">
      {heading}
      <Flower2
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-8 -right-5 size-36 text-primary opacity-10"
        strokeWidth={0.65}
      />
    </section>
  );
}
