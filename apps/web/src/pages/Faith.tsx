import { PrayerLibrary, ChurchDates, LiturgicalSeason } from '../components/FaithLibrary';
import { Novena } from '../components/Novena';
import { ScriptureText } from '../components/ScriptureText';
import { DimensionNotes } from '../components/DimensionNotes';
import { Rosarium } from '../components/Rosarium';
import { Lectio } from '../components/Lectio';
import { getFaith } from '../utils/faith-cache';
import { useState } from 'react';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, CardContent, Input } from '@rodkisten/girassol/react';
import {
  Cross,
  BookOpen,
  CalendarDays,
  Heart,
  Sunrise,
  NotebookPen,
  ChevronRight,
  ArrowLeft,
  Sparkles,
  HandHeart,
} from 'lucide-react';
import {
  today,
  validDate,
  mysteryFor,
  mysteries,
  prayers,
  readings,
  text,
  rosaryNames,
  type FaithData,
} from '../utils/faith';
export function Faith() {
  const search = useSearch({ from: '/faith' });
  const navigate = useNavigate({ from: '/faith' });
  const date = search.date && validDate(search.date) ? search.date : today();
  const view = [
    'prayers',
    'ejaculations',
    'dates',
    'readings',
    'lectio',
    'rosary',
    'saints',
    'notes',
    'calendar',
    'novenas',
  ].includes(search.view ?? '')
    ? search.view!
    : 'home';
  const readingIndex = search.reading ?? 0;
  function setDate(value: string) {
    if (validDate(value))
      void navigate({ search: (old) => ({ ...old, date: value, reading: undefined }) });
  }
  function setReadingIndex(value: number) {
    void navigate({ search: (old) => ({ ...old, reading: value || undefined }), replace: true });
  }
  const [fontSize, updateFontSize] = useState(() => {
    try {
      const value = Number(localStorage.getItem('jardim.faith.font-size'));
      return value >= 16 && value <= 28 ? value : 19;
    } catch {
      return 19;
    }
  });
  function setFontSize(value: number) {
    updateFontSize(value);
    try {
      localStorage.setItem('jardim.faith.font-size', String(value));
    } catch {
      /* Session only. */
    }
  }
  const [immersive, setImmersive] = useState(false);
  const query = useQuery({
    queryKey: ['faith', date],
    enabled: validDate(date),
    staleTime: 3600000,
    networkMode: 'always',
    queryFn: ({ signal }): Promise<FaithData> => getFaith(date, signal),
  });
  const key = mysteryFor(validDate(date) ? date : today()),
    rosary = query.data?.rosary ?? { type: key, mysteries: mysteries[key], prayers };
  const data = query.data;
  const saintImage = data?.saints.items?.find((saint) =>
    text(saint.image).startsWith('https://'),
  )?.image;
  const liturgicalColor = text(data?.calendar.color).toLowerCase();
  const tone =
    (
      {
        vermelho: '#b85c50',
        verde: '#77916b',
        roxo: '#a48ac1',
        branco: '#e9dfc6',
        rosa: '#d29aa8',
      } as Record<string, string>
    )[liturgicalColor] ?? 'var(--primary)';
  const passages = data?.readings.status === 'available' ? readings(data.readings.items) : [];
  const destinations = [
    { id: 'novenas', title: 'Novenas', description: 'Nove dias de oração', icon: Heart },
    {
      id: 'prayers',
      title: 'Orações aos santos',
      description: 'Intercessão e devoção',
      icon: HandHeart,
    },
    {
      id: 'ejaculations',
      title: 'Jaculatórias',
      description: 'Pequenas orações ao longo do dia',
      icon: Sparkles,
    },
    {
      id: 'dates',
      title: 'Datas da Igreja',
      description: 'Solenidades, festas e memórias',
      icon: CalendarDays,
    },
    { id: 'readings', title: 'Liturgia diária', description: 'Escute a Palavra', icon: BookOpen },
    { id: 'lectio', title: 'Lectio Divina', description: 'Da Palavra à vida', icon: Sunrise },
    {
      id: 'rosary',
      title: 'Santo Terço',
      description: 'Mistérios ' + (rosaryNames[rosary.type] || rosary.type),
      icon: Cross,
    },
    { id: 'saints', title: 'Santos do dia', description: 'Testemunhas da fé', icon: Heart },
    {
      id: 'notes',
      title: 'Vida espiritual',
      description: 'Orações, intenções e reflexões',
      icon: NotebookPen,
    },
    {
      id: 'calendar',
      title: 'Calendário litúrgico',
      description: 'O tempo da Igreja',
      icon: CalendarDays,
    },
  ];
  function open(id: string) {
    setImmersive(false);
    void navigate({
      search: (old) => ({ ...old, view: id === 'home' ? undefined : id, reading: undefined }),
    });
  }
  const panels: Record<string, React.ReactNode> = {
    novenas: <Novena />,
    prayers: <PrayerLibrary category="saints" />,
    ejaculations: <PrayerLibrary category="short" />,
    dates: (
      <ChurchDates
        date={date}
        onSelect={(value) => {
          void navigate({
            search: (old) => ({ ...old, date: value, view: 'calendar', reading: undefined }),
          });
        }}
      />
    ),
    calendar: (
      <Card>
        <CardContent className="space-y-2">
          <CalendarDays className="size-5 text-primary" />
          <h2 className="font-semibold">Calendário litúrgico</h2>
          <p>{text(data?.calendar.celebration) || 'Celebração indisponível'}</p>
          <p className="text-sm text-muted-foreground">
            {text(data?.calendar.liturgicalSeason)} {text(data?.calendar.color)}
          </p>
        </CardContent>
      </Card>
    ),
    rosary: <Rosarium key={date + rosary.type} date={date} rosary={rosary} />,
    readings: (
      <article
        className={
          immersive
            ? 'fixed inset-0 z-50 overflow-y-auto bg-background px-5 pb-12 pt-[max(1rem,env(safe-area-inset-top))]'
            : 'space-y-6'
        }
      >
        <div className="mx-auto mb-4 flex max-w-prose justify-end">
          <Button
            variant="outline"
            aria-pressed={immersive}
            onClick={() => setImmersive(!immersive)}
          >
            {immersive ? 'Sair do modo leitura' : 'Modo leitura'}
          </Button>
        </div>
        <div className="flex flex-wrap gap-2" aria-label="Leituras do dia">
          {passages.map((entry, i) => (
            <Button
              key={i}
              variant={readingIndex === i ? 'default' : 'outline'}
              onClick={() => setReadingIndex(i)}
            >
              {entry.label.length > 28 ? 'Leitura ' + (i + 1) : entry.label}
            </Button>
          ))}
        </div>
        <div className="flex items-center justify-end gap-2">
          <Button
            variant="outline"
            aria-label="Diminuir fonte"
            disabled={fontSize <= 16}
            onClick={() => setFontSize(fontSize - 1)}
          >
            A−
          </Button>
          <Button
            variant="outline"
            aria-label="Aumentar fonte"
            disabled={fontSize >= 28}
            onClick={() => setFontSize(fontSize + 1)}
          >
            A+
          </Button>
        </div>
        {passages[readingIndex] ? (
          <div className="mx-auto max-w-prose space-y-5">
            <h2 className="jardim-editorial text-2xl">{passages[readingIndex].label}</h2>
            <ScriptureText
              key={date + ':' + readingIndex}
              id={date + ':' + readingIndex}
              content={passages[readingIndex].content}
              fontSize={fontSize}
            />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Leituras indisponíveis nesta data.</p>
        )}
      </article>
    ),
    lectio: validDate(date) && (
      <Lectio
        key={date}
        date={date}
        passages={data?.readings.status === 'available' ? readings(data.readings.items) : []}
      />
    ),
    saints: (
      <Card>
        <CardContent className="space-y-3">
          <Heart className="size-5 text-primary" />
          <h2 className="font-semibold">Santos do dia</h2>
          {data?.saints.items?.length ? (
            data.saints.items.map((saint, i) => (
              <article key={i} className="space-y-2 border-t border-border pt-3">
                {typeof saint.image === 'string' && saint.image.startsWith('https://') && (
                  <img
                    src={saint.image}
                    alt={text(saint.name)}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="max-h-80 w-full rounded-xl object-contain bg-muted/30"
                  />
                )}
                <h3 className="jardim-editorial text-2xl">{text(saint.name)}</h3>
                <p className="whitespace-pre-wrap font-serif text-lg leading-relaxed">
                  {text(saint.biography)}
                </p>
                {text(saint.prayer) && (
                  <details>
                    <summary>Oração</summary>
                    <p className="text-sm">{text(saint.prayer)}</p>
                  </details>
                )}
              </article>
            ))
          ) : (
            <p className="text-sm text-muted-foreground">
              Santos indisponíveis neste ambiente ou data.
            </p>
          )}
        </CardContent>
      </Card>
    ),
    notes: <DimensionNotes dimension="fé" kinds={['oração', 'intenção', 'gratidão', 'reflexão']} />,
  };
  return (
    <section className="mx-auto min-w-0 max-w-2xl space-y-6 pb-8">
      {view === 'home' ? (
        <>
          <header className="space-y-1">
            <p className="jardim-eyebrow">Fé e contemplação</p>
            <h1 className="jardim-editorial text-4xl">Santuário</h1>
          </header>
          <div
            className="relative isolate overflow-hidden rounded-2xl border border-border bg-card p-6"
            style={{ borderTop: `3px solid ${tone}` }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-8 -top-12 -z-10 size-56 rounded-full bg-primary/10 blur-3xl"
            />
            {typeof saintImage === 'string' ? (
              <img
                src={saintImage}
                alt=""
                referrerPolicy="no-referrer"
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
                <path d="M25 92h230M65 82l35-15m115 15-35-15" stroke="currentColor" opacity=".25" />
              </svg>
            )}
            <p className="jardim-eyebrow">
              {text(data?.calendar.liturgicalSeason) || 'Liturgia do dia'}
            </p>
            <h2 className="jardim-editorial mt-2 text-3xl">
              {text(data?.calendar.celebration) || 'Seu encontro de hoje'}
            </h2>
            <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
              <span className="size-2 rounded-full" style={{ backgroundColor: tone }} />
              {text(data?.calendar.color) || 'Cor litúrgica'}
            </p>
            <Button className="mt-5" onClick={() => open('readings')}>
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
            onOpen={() => open('calendar')}
          />
          <h2 className="jardim-editorial text-xl">Seu encontro de hoje</h2>
          <nav aria-label="Práticas espirituais" className="divide-y divide-border">
            {destinations
              .filter((item) => !['prayers', 'ejaculations', 'dates', 'novenas'].includes(item.id))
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
                    <span className="block text-sm text-muted-foreground">{description}</span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </button>
              ))}
          </nav>
          <h2 className="jardim-editorial text-xl">Acervo espiritual</h2>
          <div className="grid grid-cols-2 gap-3">
            {destinations
              .filter((item) => ['prayers', 'ejaculations', 'dates', 'novenas'].includes(item.id))
              .map(({ id, title, description, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => open(id)}
                  className="space-y-3 rounded-2xl border border-border bg-card p-4 text-left"
                >
                  <Icon className="size-6 text-primary" />
                  <span className="block font-medium">{title}</span>
                  <span className="block text-xs text-muted-foreground">{description}</span>
                </button>
              ))}
          </div>
        </>
      ) : (
        <>
          <header className="flex items-center gap-3">
            <Button variant="ghost" aria-label="Voltar ao Santuário" onClick={() => open('home')}>
              <ArrowLeft className="size-5" />
            </Button>
            <h1 className="jardim-editorial text-2xl">
              {destinations.find((item) => item.id === view)?.title}
            </h1>
          </header>
          {panels[view]}
        </>
      )}
      {query.isFetching && (
        <p role="status" className="text-sm text-muted-foreground">
          Carregando liturgia…
        </p>
      )}
      {query.isError && (
        <Button variant="outline" onClick={() => void query.refetch()}>
          Tentar carregar novamente
        </Button>
      )}
    </section>
  );
}
