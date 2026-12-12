import { AstroWidget } from "../../astro/components/LunarCalendar";
import { FaithWidget } from "../../../components/FaithWidget";
import { MoodTrendsWidget } from "../../../components/MoodTrends";
import { MoodWidget } from "../../../components/MoodWidget";
import { moduleForPath, type WidgetId } from "../../../hooks/useModules";
import { type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Cross,
  Layers,
  Search,
  MoonStar,
} from "lucide-react";
import { localDay } from "../../../utils/timeline";
import { feedStacks } from "../../../utils/feed-stacks";
import { activityStackKey } from "../../activity/lib/stack-key";
import { MemoryList } from "../../timeline/components/MemoryList";

const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const dimensions = [
  {
    to: "/astro",
    title: "Astro",
    description: "Entre o céu e a terra",
    icon: MoonStar,
    tone: "astro",
  },
  {
    to: "/herbarium",
    title: "Herbário",
    description: "Palavras que criam raízes",
    icon: BookOpen,
    tone: "faith",
  },
  {
    to: "/faith",
    title: "Santuário",
    description: "Fé e contemplação",
    icon: Cross,
    tone: "faith",
  },
  {
    to: "/acervo",
    title: "Acervo",
    description: "Guarde suas descobertas",
    icon: Search,
    tone: "culture",
  },
  {
    to: "/timeline",
    title: "Memórias",
    description: "O que ficou de cada dia",
    icon: CalendarDays,
    tone: "memory",
  },
  {
    to: "/mood",
    title: "Clima Interior",
    description: "Escreva o que sente",
    icon: BookOpen,
    tone: "interior",
  },
] as const;

import type { useHomeDashboard } from "../hooks/useHomeDashboard";
export function homePanels(dashboard: ReturnType<typeof useHomeDashboard>) {
  const {
    state,
    feed,
    activities,
    activity,
    modules,
    widgets,
    today,
    selected,
    setSelected,
    days,
    current,
    monthly,
    cultural,
    fragments,
  } = dashboard;
  const dailyIds = new Set(
    widgets.daily ? current.map((memory) => memory.id) : [],
  );
  const recent = feedStacks(
    feed.filter((memory) => !dailyIds.has(memory.id)),
    (memory) => {
      const activity = activities.get(memory.id);
      const key = activity && activityStackKey(activity);
      return key ? localDay(memory.createdAt, zone) + ":" + key : undefined;
    },
    (memory) => memory.createdAt,
  )
    .slice(0, 5)
    .flat();
  const panels: Record<WidgetId, ReactNode> = {
    astro: modules.astro && widgets.astro && <AstroWidget />,
    herbarium: modules.herbarium && widgets.herbarium && (
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="jardim-editorial text-xl">Herbário</h2>
          <Link to="/herbarium" className="text-xs text-muted-foreground">
            Abrir coleção
          </Link>
        </div>
        {fragments.length ? (
          <MemoryList {...state} memories={fragments} />
        ) : (
          <Link
            to="/herbarium"
            className="block rounded-xl border border-border p-4 text-sm"
          >
            Guarde seu primeiro fragmento.
          </Link>
        )}
      </section>
    ),
    liturgy: modules.faith && widgets.liturgy && <FaithWidget date={today} />,
    culture: modules.culture && widgets.culture && (
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="jardim-editorial text-xl">Acervo recente</h2>
          <Link to="/acervo" className="text-xs text-muted-foreground">
            Abrir acervo
          </Link>
        </div>
        <MemoryList {...state} memories={cultural} />
      </section>
    ),
    trends: modules.mood && widgets.trends && <MoodTrendsWidget />,
    calendar: widgets.calendar && (
      <section aria-label="Calendário da semana" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="jardim-editorial text-xl">Seus dias</h2>
          {modules.timeline && (
            <Link to="/timeline" className="text-xs text-muted-foreground">
              Calendário completo
            </Link>
          )}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {days.map(({ date, key }) => (
            <button
              key={key}
              type="button"
              aria-pressed={selected === key}
              aria-label={date.toLocaleDateString("pt-BR")}
              onClick={() => setSelected(key)}
              className="jardim-day"
            >
              <span className="text-[10px] uppercase">
                {date
                  .toLocaleDateString("pt-BR", { weekday: "short" })
                  .replace(".", "")}
              </span>
              <span className="text-lg font-semibold">{date.getDate()}</span>
              <span
                className="size-1 rounded-full bg-current"
                style={{
                  opacity: feed.some((m) => localDay(m.createdAt, zone) === key)
                    ? 1
                    : 0,
                }}
              />
            </button>
          ))}
        </div>
      </section>
    ),
    dimensions: widgets.dimensions && (
      <section className="space-y-3">
        <h2 className="jardim-editorial text-xl">Cultive seu mundo</h2>
        <div className="grid grid-cols-2 gap-3">
          {dimensions
            .filter((item) => {
              const module = moduleForPath(item.to);
              return !module || modules[module.id];
            })
            .map(({ to, title, description, icon: Icon, tone }) => (
              <Link
                key={to}
                to={to}
                className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-3"
                data-tone={tone}
              >
                <div className="flex items-center justify-between">
                  <Icon
                    className="size-5 text-muted-foreground"
                    strokeWidth={1.5}
                  />
                  <ArrowUpRight className="size-4 opacity-60" />
                </div>
                <div>
                  <h3 className="font-medium text-sm">{title}</h3>
                  <p className="mt-1 text-xs opacity-80">{description}</p>
                </div>
              </Link>
            ))}
        </div>
      </section>
    ),
    mood: modules.mood && widgets.mood && <MoodWidget />,
    weather: null,
    daily: widgets.daily && (
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="jardim-editorial text-2xl">
            {selected === today ? "Memórias de hoje" : "Memórias do dia"}
          </h2>
          {modules.timeline && (
            <Link to="/timeline" className="text-xs text-muted-foreground">
              Ver todas
            </Link>
          )}
        </div>
        <MemoryList {...state} memories={current} activities={activities} />
        {(activity.google.hasNextPage || activity.youtube.hasNextPage) && (
          <button
            type="button"
            className="w-full rounded-lg border border-border p-2 text-xs"
            disabled={
              activity.google.isFetchingNextPage ||
              activity.youtube.isFetchingNextPage
            }
            onClick={() => {
              if (activity.google.hasNextPage)
                void activity.google.fetchNextPage();
              if (activity.youtube.hasNextPage)
                void activity.youtube.fetchNextPage();
            }}
          >
            Carregar mais atividades
          </button>
        )}
      </section>
    ),
    monthly: widgets.monthly && modules.capsules && (
      <Link
        to="/capsules"
        className="flex items-center gap-4 rounded-2xl border border-border bg-card p-4"
      >
        <Layers className="size-7 text-primary" />
        <div className="flex-1">
          <h2 className="jardim-editorial text-xl">Cápsula do mês</h2>
          <p className="text-xs text-muted-foreground">
            {state.loading
              ? "Carregando…"
              : monthly.length + " memórias neste mês"}
          </p>
        </div>
        <ArrowUpRight className="size-4" />
      </Link>
    ),
    recent: widgets.recent && (state.loading || recent.length > 0) && (
      <section className="space-y-3">
        <h2 className="jardim-editorial text-2xl">Últimas memórias</h2>
        <MemoryList {...state} memories={recent} activities={activities} />
      </section>
    ),
  };
  return panels;
}
