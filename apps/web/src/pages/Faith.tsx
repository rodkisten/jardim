import { DimensionNotes } from '../components/DimensionNotes';
import { Lectio } from '../components/Lectio';
import { getFaith } from '../utils/faith-cache';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, Card, CardContent, Input } from '@rodkisten/girassol/react';
import { Cross, BookOpen, CalendarDays, Heart, Sunrise, NotebookPen, ChevronRight, ArrowLeft } from 'lucide-react';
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
const names: Record<string, string> = {
  creed: 'Creio',
  signOfCross: 'Sinal da cruz',
  ourFather: 'Pai-nosso',
  hailMary: 'Ave Maria',
  gloryBe: 'Glória ao Pai',
  fatima: 'Oração de Fátima',
  hailHolyQueen: 'Salve Rainha',
};
export function Faith() {
  const [date, setDate] = useState(today());
  const [view, setView] = useState('home');
  const [readingIndex, setReadingIndex] = useState(0);
  const [fontSize, setFontSize] = useState(19);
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
  const passages = data?.readings.status === 'available' ? readings(data.readings.items) : [];
  const destinations = [
    { id: 'readings', title: 'Liturgia diária', description: 'Escute a Palavra', icon: BookOpen },
    { id: 'lectio', title: 'Lectio Divina', description: 'Da Palavra à vida', icon: Sunrise },
    { id: 'rosary', title: 'Santo Terço', description: 'Mistérios ' + (rosaryNames[rosary.type] || rosary.type), icon: Cross },
    { id: 'saints', title: 'Santos do dia', description: 'Testemunhas da fé', icon: Heart },
    { id: 'notes', title: 'Vida espiritual', description: 'Orações, intenções e reflexões', icon: NotebookPen },
    { id: 'calendar', title: 'Calendário litúrgico', description: 'O tempo da Igreja', icon: CalendarDays },
  ];
  function open(id: string) {
    setView(id);
    setReadingIndex(0);
  }
  const panels: Record<string, React.ReactNode> = {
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
    rosary: (
      <Card>
        <CardContent className="space-y-3">
          <Cross className="size-5 text-primary" />
          <h2 className="font-semibold">
            Mistérios {rosaryNames[rosary.type] || rosary.type}
          </h2>
          <ol className="list-decimal space-y-2 pl-5 text-sm">
            {rosary.mysteries.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ol>
          {Object.entries(rosary.prayers).map(([name, prayer]) => (
            <details key={name} className="border-t border-border pt-2">
              <summary className="cursor-pointer text-sm font-medium">
                {names[name] || name}
              </summary>
              <p className="mt-2 text-sm leading-relaxed">{prayer}</p>
            </details>
          ))}
        </CardContent>
      </Card>
    ),
    readings: (
      <article className="space-y-6">
        <div className="flex flex-wrap gap-2" aria-label="Leituras do dia">
          {passages.map((entry, i) => (
            <Button key={i} variant={readingIndex === i ? 'default' : 'outline'} onClick={() => setReadingIndex(i)}>
              {entry.label.length > 28 ? 'Leitura ' + (i + 1) : entry.label}
            </Button>
          ))}
        </div>
        <div className="flex items-center justify-end gap-2">
          <Button variant="outline" aria-label="Diminuir fonte" disabled={fontSize <= 16} onClick={() => setFontSize(fontSize - 1)}>A−</Button>
          <Button variant="outline" aria-label="Aumentar fonte" disabled={fontSize >= 28} onClick={() => setFontSize(fontSize + 1)}>A+</Button>
        </div>
        {passages[readingIndex] ? (
          <div className="mx-auto max-w-prose space-y-5">
            <h2 className="jardim-editorial text-2xl">{passages[readingIndex].label}</h2>
            <p className="whitespace-pre-wrap font-serif" style={{ fontSize, lineHeight: 1.75 }}>
              {passages[readingIndex].content.split(/(\d{1,3})(?=[A-Za-zÀ-ÿ])/g).map((part, i) =>
                i % 2 ? <sup key={i} className="mr-1 text-primary">{part}</sup> : part,
              )}
            </p>
          </div>
        ) : <p className="text-sm text-muted-foreground">Leituras indisponíveis nesta data.</p>}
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
                    className="h-28 w-20 rounded-lg object-cover"
                  />
                )}
                <h3 className="font-medium">{text(saint.name)}</h3>
                <p className="whitespace-pre-wrap text-sm">{text(saint.biography)}</p>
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
    notes: (
      <DimensionNotes dimension="fé" kinds={['oração', 'intenção', 'gratidão', 'reflexão']} />
    ),
  };
  return (
    <section className="mx-auto min-w-0 max-w-2xl space-y-6 pb-8">
      {view === 'home' ? (
        <>
          <header className="space-y-1">
            <p className="jardim-eyebrow">Fé e contemplação</p>
            <h1 className="jardim-editorial text-4xl">Santuário</h1>
          </header>
          <div className="relative isolate overflow-hidden rounded-2xl border border-primary/20 bg-card p-6">
            <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-12 -z-10 size-56 rounded-full bg-primary/10 blur-3xl" />
            <Cross aria-hidden="true" className="mb-6 size-8 text-primary" />
            <p className="jardim-eyebrow">{text(data?.calendar.liturgicalSeason) || 'Liturgia do dia'}</p>
            <h2 className="jardim-editorial mt-2 text-3xl">{text(data?.calendar.celebration) || 'Seu encontro de hoje'}</h2>
            <p className="mt-2 text-sm text-muted-foreground">{text(data?.calendar.color)}</p>
            <Button className="mt-5" onClick={() => open('readings')}>Ler a Palavra <ChevronRight className="size-4" /></Button>
          </div>
          <div className="flex items-center gap-2">
            <Input type="date" aria-label="Data da liturgia" value={date} onChange={(e) => { setDate(e.target.value); setReadingIndex(0); }} />
            <Button variant="outline" onClick={() => setDate(today())}>Hoje</Button>
          </div>
          <h2 className="jardim-editorial text-xl">Seu encontro de hoje</h2>
          <nav aria-label="Práticas espirituais" className="divide-y divide-border">
            {destinations.map(({ id, title, description, icon: Icon }) => (
              <button key={id} type="button" onClick={() => open(id)} className="flex w-full items-center gap-4 py-4 text-left">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="size-5" /></span>
                <span className="min-w-0 flex-1"><span className="block font-medium">{title}</span><span className="block text-sm text-muted-foreground">{description}</span></span>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </button>
            ))}
          </nav>
        </>
      ) : (
        <>
          <header className="flex items-center gap-3">
            <Button variant="ghost" aria-label="Voltar ao Santuário" onClick={() => open('home')}><ArrowLeft className="size-5" /></Button>
            <h1 className="jardim-editorial text-2xl">{destinations.find((item) => item.id === view)?.title}</h1>
          </header>
          {panels[view]}
        </>
      )}
      {query.isFetching && <p role="status" className="text-sm text-muted-foreground">Carregando liturgia…</p>}
      {query.isError && <Button variant="outline" onClick={() => void query.refetch()}>Tentar carregar novamente</Button>}
    </section>
  );
}
