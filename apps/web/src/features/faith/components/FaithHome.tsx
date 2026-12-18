import { GardenPageHeader } from "@rodkisten/girassol/react"
import { Button, Input } from "@rodkisten/girassol/react"
import { ChevronRight } from "lucide-react"
import { SaintArtwork } from "./SaintArtwork"
import { LiturgicalSeason } from "./FaithLibrary"
import { text, today } from "../../../utils/faith"
import type { useFaithPage } from "../hooks/useFaithPage"
import { faithDestinations } from "../lib/destinations"
export function FaithHome({
  state,
  header,
}: {
  state: ReturnType<typeof useFaithPage>
  header?: import("react").ReactNode
}) {
  const { date, setDate, data, saintImage, tone, open, rosary } = state
  const destinations = faithDestinations(rosary)
  return (
    <>
      {header ?? (
        <GardenPageHeader
          title="Santuário"
          category="Fé e contemplação"
          description="Um espaço para cultivar a vida espiritual."
        />
      )}
      <div
        className="relative isolate overflow-hidden rounded-2xl border border-border bg-card p-6"
        style={{ borderTop: `3px solid ${tone}` }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-12 -z-10 size-56 rounded-full bg-primary/10 blur-3xl"
        />
        {typeof saintImage === "string" ? (
          <SaintArtwork
            date={date}
            index={
              data?.saints.items?.findIndex(
                (saint) => saint.artwork?.url === saintImage,
              ) ?? 0
            }
            original={saintImage}
            alt=""
            className="mb-5 h-48 w-full rounded-xl object-cover object-top"
          />
        ) : (
          <svg
            aria-hidden="true"
            viewBox="0 0 280 100"
            className="mb-5 h-24 w-full text-primary"
          >
            <path
              d="M100 92V45a40 40 0 0 1 80 0v47M110 92V45a30 30 0 0 1 60 0v47"
              fill="none"
              stroke="currentColor"
              opacity=".4"
            />
            <path
              d="M140 28v48m-17-32h34"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M25 92h230M65 82l35-15m115 15-35-15"
              stroke="currentColor"
              opacity=".25"
            />
          </svg>
        )}
        {data?.saints.items?.map((saint) => (
          <div
            key={saint.sourceUrl ?? text(saint.name)}
            className="mb-3 text-sm"
          >
            <p>{text(saint.name)}</p>
            {saint.artwork && (
              <a
                href={saint.artwork.page}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-muted-foreground"
              >
                {saint.artwork.credit} · {saint.artwork.license} · Wikimedia
                Commons
              </a>
            )}
          </div>
        ))}
        <p className="jardim-eyebrow">
          {text(data?.calendar.liturgicalSeason) || "Liturgia do dia"}
        </p>
        <h2 className="jardim-editorial mt-2 text-3xl">
          {text(data?.calendar.celebration) || "Seu encontro de hoje"}
        </h2>
        <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
          <span
            className="size-2 rounded-full"
            style={{ backgroundColor: tone }}
          />
          {text(data?.calendar.color) || "Cor litúrgica"}
        </p>
        <Button className="mt-5" onClick={() => open("readings")}>
          Ler a Palavra <ChevronRight className="size-4" />
        </Button>
      </div>
      <div className="flex items-center gap-2">
        <Input
          type="date"
          aria-label="Data da liturgia"
          value={date}
          onChange={(e) => setDate(e.target.value)}
        />
        <Button variant="outline" onClick={() => setDate(today())}>
          Hoje
        </Button>
      </div>
      <LiturgicalSeason
        season={text(data?.calendar.liturgicalSeason)}
        onOpen={() => open("calendar")}
      />
      <h2 className="jardim-editorial text-xl">Seu encontro de hoje</h2>
      <nav aria-label="Práticas espirituais" className="divide-y divide-border">
        {destinations
          .filter(
            (item) =>
              !["prayers", "ejaculations", "dates", "novenas"].includes(
                item.id,
              ),
          )
          .map(({ id, title, description, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => open(id)}
              className="flex w-full items-center gap-4 py-4 text-left"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <Icon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{title}</span>
                <span className="block text-sm text-muted-foreground">
                  {description}
                </span>
              </span>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </button>
          ))}
      </nav>
      <h2 className="jardim-editorial text-xl">Acervo espiritual</h2>
      <div className="grid grid-cols-2 gap-3">
        {destinations
          .filter((item) =>
            ["prayers", "ejaculations", "dates", "novenas"].includes(item.id),
          )
          .map(({ id, title, description, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => open(id)}
              className="space-y-3 rounded-2xl border border-border bg-card p-4 text-left"
            >
              <Icon className="size-6 text-primary" />
              <span className="block font-medium">{title}</span>
              <span className="block text-xs text-muted-foreground">
                {description}
              </span>
            </button>
          ))}
      </div>
    </>
  )
}
