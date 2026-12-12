import { movableDates } from "../../../utils/church-calendar";
import { useState } from "react";
import { Input } from "@rodkisten/girassol/react";
import {
  CalendarDays,
  Cross,
  Flame,
  Leaf,
  Star,
  Sunrise,
  ChevronRight,
  Heart,
  ChevronLeft,
} from "lucide-react";

const saintPrayers = [
  [
    "São José",
    "São José, guardião de Jesus e esposo de Maria, rogai por nós e protegei nossas famílias. Amém.",
  ],
  [
    "Santo Antônio",
    "Santo Antônio, intercedei por nós, para que encontremos em Cristo a verdadeira alegria. Amém.",
  ],
  [
    "São Francisco de Assis",
    "São Francisco, ensinai-nos a viver na simplicidade, na paz e no amor aos irmãos. Rogai por nós.",
  ],
  [
    "Santa Teresinha",
    "Santa Teresinha do Menino Jesus, ajudai-nos a seguir o pequeno caminho da confiança e do amor. Rogai por nós.",
  ],
  [
    "Santa Rita de Cássia",
    "Santa Rita, intercedei por nós em nossas dificuldades e ajudai-nos a perseverar na esperança. Amém.",
  ],
  [
    "São Bento",
    "São Bento, rogai por nós, para que vivamos na oração, no trabalho e na fidelidade a Cristo.",
  ],
  [
    "São Miguel Arcanjo",
    "São Miguel Arcanjo, defendei-nos no combate e protegei-nos do mal. Amém.",
  ],
  [
    "Nossa Senhora",
    "Maria, Mãe de Deus, rogai por nós, pecadores, agora e na hora da nossa morte. Amém.",
  ],
];
const shortPrayers = [
  ["Confiança", "Jesus, eu confio em Vós."],
  [
    "Misericórdia",
    "Senhor Jesus Cristo, Filho de Deus, tende piedade de mim, pecador.",
  ],
  ["Adoração", "Meu Senhor e meu Deus!"],
  ["Espírito Santo", "Vinde, Espírito Santo!"],
  [
    "Amor",
    "Jesus, manso e humilde de coração, fazei o nosso coração semelhante ao Vosso.",
  ],
  [
    "Maria",
    "Ó Maria concebida sem pecado, rogai por nós que recorremos a Vós.",
  ],
  ["Entrega", "Senhor, seja feita a Vossa vontade."],
  ["Gratidão", "Bendito seja Deus!"],
];
export function PrayerLibrary({ category }: { category: "saints" | "short" }) {
  const [search, setSearch] = useState("");
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const value: unknown = JSON.parse(
        localStorage.getItem("jardim.prayer-favorites") ?? "[]",
      );
      return Array.isArray(value)
        ? value.filter((item): item is string => typeof item === "string")
        : [];
    } catch {
      return [];
    }
  });
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  function toggle(title: string) {
    const id = category + ":" + title;
    const next = favorites.includes(id)
      ? favorites.filter((item) => item !== id)
      : [...favorites, id];
    setFavorites(next);
    try {
      localStorage.setItem("jardim.prayer-favorites", JSON.stringify(next));
    } catch {
      /* Keep session state. */
    }
  }
  const normalize = (value: string) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const entries = (category === "saints" ? saintPrayers : shortPrayers).filter(
    (entry) =>
      normalize(entry.join(" ")).includes(normalize(search)) &&
      (!onlyFavorites || favorites.includes(category + ":" + entry[0])),
  );
  return (
    <section className="space-y-5">
      <p className="text-sm text-muted-foreground">
        {category === "saints"
          ? "Orações devocionais breves de intercessão."
          : "Uma pequena oração pode acompanhar cada momento do dia."}
      </p>
      <Input
        aria-label="Buscar orações"
        placeholder="Buscar oração…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="flex gap-2">
        <button
          type="button"
          aria-pressed={!onlyFavorites}
          onClick={() => setOnlyFavorites(false)}
          className={`rounded-full border px-4 py-2 text-sm ${!onlyFavorites ? "border-primary bg-primary/10 text-primary" : "border-border"}`}
        >
          Todas
        </button>
        <button
          type="button"
          aria-pressed={onlyFavorites}
          onClick={() => setOnlyFavorites(true)}
          className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm ${onlyFavorites ? "border-primary bg-primary/10 text-primary" : "border-border"}`}
        >
          <Heart className="size-4" /> Favoritas
        </button>
      </div>
      <div className="space-y-3">
        {entries.map(([title, prayer]) => (
          <article
            key={title}
            className="flex items-start gap-2 rounded-2xl border border-border bg-card p-4"
          >
            <details className="min-w-0 flex-1 py-2">
              <summary className="cursor-pointer font-medium text-foreground">
                {title}
              </summary>
              <p className="mt-4 font-serif text-lg leading-relaxed">
                {prayer}
              </p>
            </details>
            <button
              type="button"
              className="grid size-10 shrink-0 place-items-center rounded-xl text-primary"
              aria-label={`Favoritar ${title}`}
              aria-pressed={favorites.includes(category + ":" + title)}
              onClick={() => toggle(title)}
            >
              <Heart
                className="size-5"
                fill={
                  favorites.includes(category + ":" + title)
                    ? "currentColor"
                    : "none"
                }
              />
            </button>
          </article>
        ))}
      </div>
      {!entries.length && (
        <p className="text-sm text-muted-foreground">
          Nenhuma oração encontrada.
        </p>
      )}
    </section>
  );
}

const seasons = [
  {
    match: "advent",
    title: "Advento",
    color: "#a48ac1",
    icon: Flame,
    description: "Tempo de espera, vigilância e esperança.",
  },
  {
    match: "natal",
    title: "Natal",
    color: "#e9dfc6",
    icon: Star,
    description: "Celebramos o nascimento do Salvador.",
  },
  {
    match: "quares",
    title: "Quaresma",
    color: "#a48ac1",
    icon: Cross,
    description: "Conversão, oração, jejum e caridade.",
  },
  {
    match: "tempo pascal",
    title: "Tempo Pascal",
    color: "#e9dfc6",
    icon: Sunrise,
    description: "A alegria da Ressurreição de Cristo.",
  },
  {
    match: "comum",
    title: "Tempo Comum",
    color: "#77916b",
    icon: Leaf,
    description: "Crescer na fé e seguir Jesus no cotidiano.",
  },
  {
    match: "tríduo",
    title: "Tríduo Pascal",
    color: "#b85c50",
    icon: Cross,
    description: "Paixão, morte e ressurreição do Senhor.",
  },
];
export function LiturgicalSeason({
  season,
  onOpen,
}: {
  season: string;
  onOpen: () => void;
}) {
  const item = seasons.find((entry) =>
    season.toLowerCase().includes(entry.match),
  );
  const Icon = item?.icon ?? CalendarDays;
  const color = item?.color ?? "currentColor";
  return (
    <button
      type="button"
      onClick={onOpen}
      className="relative isolate flex w-full items-center gap-4 overflow-hidden rounded-2xl border border-border bg-card p-5 text-left"
      style={{ borderColor: item ? color : undefined }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 -z-10 opacity-10"
        style={{ background: `linear-gradient(120deg, ${color}, transparent)` }}
      />
      <span
        className="grid size-14 shrink-0 place-items-center rounded-2xl"
        style={{ color, backgroundColor: item ? color + "20" : undefined }}
      >
        <Icon className="size-7" />
      </span>
      <span className="min-w-0 flex-1 space-y-1">
        <span className="block text-xs uppercase tracking-widest text-muted-foreground">
          Tempo litúrgico
        </span>
        <span className="jardim-editorial block text-2xl">
          {item?.title ?? (season || "Calendário litúrgico")}
        </span>
        <span className="block text-sm text-muted-foreground">
          {item?.description ?? "Acompanhe o calendário da Igreja."}
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
    </button>
  );
}
const fixed = [
  ["01-01", "Santa Maria, Mãe de Deus"],
  ["02-02", "Apresentação do Senhor"],
  ["03-19", "São José"],
  ["03-25", "Anunciação do Senhor"],
  ["06-24", "Natividade de São João Batista"],
  ["06-29", "São Pedro e São Paulo"],
  ["08-15", "Assunção de Nossa Senhora"],
  ["10-12", "Nossa Senhora Aparecida"],
  ["11-01", "Todos os Santos"],
  ["11-02", "Fiéis Defuntos"],
  ["12-08", "Imaculada Conceição"],
  ["12-25", "Natal do Senhor"],
];
export function ChurchDates({
  date,
  onSelect,
}: {
  date: string;
  onSelect: (value: string) => void;
}) {
  const year = /^\d{4}-/.test(date)
    ? date.slice(0, 4)
    : String(new Date().getFullYear());
  const [month, setMonth] = useState(
    () =>
      new Date(Date.UTC(Number(year), Number(date.slice(5, 7)) - 1 || 0, 1)),
  );
  const calendarYear = month.getUTCFullYear();
  const calendarMonth = month.getUTCMonth();
  const dates = [...fixed, ...movableDates(calendarYear)].sort((a, b) =>
    a[0].localeCompare(b[0]),
  );
  const prefix = String(calendarMonth + 1).padStart(2, "0");
  const monthly = dates.filter(([day]) => day.startsWith(prefix + "-"));
  const offset = month.getUTCDay();
  const days = new Date(
    Date.UTC(calendarYear, calendarMonth + 1, 0),
  ).getUTCDate();
  const move = (delta: number) =>
    setMonth(new Date(Date.UTC(calendarYear, calendarMonth + delta, 1)));
  return (
    <section className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Datas tradicionais do calendário romano. Algumas celebrações são
        transferidas para domingo no Brasil; consulte a liturgia local. Inclui
        festas móveis calculadas pela data da Páscoa.
      </p>
      <div className="rounded-2xl border border-border bg-card p-4 space-y-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            aria-label="Mês anterior"
            onClick={() => move(-1)}
            className="p-2"
          >
            <ChevronLeft />
          </button>
          <h3 className="font-medium capitalize">
            {new Intl.DateTimeFormat("pt-BR", {
              month: "long",
              year: "numeric",
              timeZone: "UTC",
            }).format(month)}
          </h3>
          <button
            type="button"
            aria-label="Próximo mês"
            onClick={() => move(1)}
            className="p-2"
          >
            <ChevronRight />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {["D", "S", "T", "Q", "Q", "S", "S"].map((label, index) => (
            <span key={index} className="text-xs text-muted-foreground">
              {label}
            </span>
          ))}
          {Array.from({ length: offset }, (_, index) => (
            <span key={`empty-${index}`} />
          ))}
          {Array.from({ length: days }, (_, index) => {
            const day = prefix + "-" + String(index + 1).padStart(2, "0");
            const iso = calendarYear + "-" + day;
            const marked = monthly.some(([value]) => value === day);
            return (
              <button
                key={day}
                type="button"
                aria-label={iso + (marked ? " · celebração" : "")}
                aria-pressed={date === iso}
                onClick={() => onSelect(iso)}
                className={`relative aspect-square rounded-lg text-sm ${date === iso ? "bg-primary text-primary-foreground" : marked ? "bg-primary/10 text-primary" : "hover:bg-muted"}`}
              >
                {index + 1}
                {marked && (
                  <span className="absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full bg-current" />
                )}
              </button>
            );
          })}
        </div>
      </div>
      <h3 className="font-medium">Celebrações do mês</h3>
      {!monthly.length && (
        <p className="text-sm text-muted-foreground">
          Nenhuma data do catálogo neste mês.
        </p>
      )}
      <div className="divide-y divide-border">
        {monthly.map(([day, title]) => (
          <button
            type="button"
            key={day + title}
            onClick={() => onSelect(calendarYear + "-" + day)}
            className="flex min-h-16 w-full items-center gap-4 py-4 text-left"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-sm font-medium text-primary">
              {day.slice(3)}/{day.slice(0, 2)}
            </span>
            <span className="flex-1 font-medium">{title}</span>
            <ChevronRight className="size-4 text-muted-foreground" />
          </button>
        ))}
      </div>
    </section>
  );
}
