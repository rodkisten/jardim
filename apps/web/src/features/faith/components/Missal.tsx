import { useEffect, useRef, useState } from "react";
import { useSearch } from "@tanstack/react-router";
import { useLiveQuery } from "dexie-react-hooks";
import { Button, Card, CardContent, Input } from "@rodkisten/girassol/react";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Cross,
  Highlighter,
} from "lucide-react";
import { text, today } from "../../../utils/faith";
import type { useFaithPage } from "../hooks/useFaithPage";
import {
  dailyProper,
  maxMissalBytes,
  missalEntries,
  missalOptions,
  missalProvider,
  missalSections,
  parseMissalEdition,
  type MissalSection,
} from "../lib/missal";
import { missalDb, storeMissal } from "../lib/missal-storage";
import { LectioBibleLink } from "./LectioBibleLink";

const catechismUrl =
  "https://www.vatican.va/archive/cathechism_po/index_new/p2s2cap1_1210-1419_po.html";
const editionUrl =
  "https://www.cnbb.org.br/cnbb-lanca-a-traducao-brasileira-da-terceira-edicao-tipica-do-missal-romano/";

export function Missal({ state }: { state: ReturnType<typeof useFaithPage> }) {
  const search = useSearch({ from: "/faith" });
  const { date, data, fontSize, setFontSize, navigate, tone } = state;
  const section = search.missalSection ?? "initial";
  const massMode = search.missalMode === "mass";
  const sectionIndex = missalSections.findIndex((item) => item.id === section);
  const current = missalSections[sectionIndex] ?? missalSections[0];
  const articleRef = useRef<HTMLElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [importing, setImporting] = useState(false);
  const [marking, setMarking] = useState<string>();
  const active = useLiveQuery(
    () =>
      missalDb.editions
        .get("active")
        .then((record) => ({ record, failed: false }))
        .catch(() => ({ record: undefined, failed: true })),
    [],
  );
  const stored = active?.record;
  const edition = stored?.edition;
  const options = missalOptions(edition, date);
  const option = options.find((item) => item === search.missalPrayer);
  const entries = missalEntries(edition, section, date, option);
  const marked = useLiveQuery<Set<string> | null>(
    () =>
      stored
        ? missalDb.marks
            .where("id")
            .startsWith(stored.importId + ":")
            .toArray()
            .then(
              (rows) =>
                new Set(rows.filter((row) => row.marked).map((row) => row.id)),
            )
            .catch(() => null)
        : Promise.resolve(new Set<string>()),
    [stored?.importId],
  );
  const proper = dailyProper(data, date, section);
  const source = missalProvider(data, date);

  function changeSection(value: MissalSection) {
    void navigate({ search: (old) => ({ ...old, missalSection: value }) });
  }
  function toggleMode() {
    void navigate({
      search: (old) => ({ ...old, missalMode: massMode ? "study" : "mass" }),
      replace: true,
    });
  }
  useEffect(() => {
    if (massMode) articleRef.current?.scrollTo({ top: 0 });
  }, [section, massMode]);

  async function importFile(file: File) {
    if (importing) return;
    if (file.size > maxMissalBytes) {
      setError("O arquivo ultrapassa 12 MB.");
      return;
    }
    setImporting(true);
    setError("");
    try {
      const next = parseMissalEdition(await file.text());
      if (
        !window.confirm(
          "Importar " +
            next.title +
            " neste dispositivo? Confirme que você possui autorização para usar o texto. Isso substituirá apenas a edição ativa; as marcações antigas serão preservadas, mas não migradas.",
        )
      )
        return;
      await storeMissal(next);
    } catch {
      setError(
        "Arquivo inválido ou armazenamento indisponível. A edição anterior foi preservada.",
      );
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function toggleMark(id: string) {
    if (!marked || marking) return;
    setMarking(id);
    setError("");
    try {
      await missalDb.marks.put({ id, marked: !marked.has(id) });
    } catch {
      setError("Não foi possível salvar a marcação neste dispositivo.");
    } finally {
      setMarking(undefined);
    }
  }

  return (
    <article
      ref={articleRef}
      aria-label="Missale Romanum"
      className={
        massMode
          ? "fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-background px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]"
          : "space-y-5"
      }
    >
      <div className="mx-auto max-w-2xl space-y-5">
        <Card
          className="overflow-hidden"
          style={{ borderTop: "3px solid " + tone }}
        >
          <CardContent className="space-y-4">
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-muted text-foreground">
                <Cross className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-muted-foreground">Missal Romano</p>
                <h2 className="jardim-editorial text-2xl">
                  {(data?.date === date && text(data.calendar.celebration)) ||
                    "A Santa Missa"}
                </h2>
                {data?.date === date && (
                  <p className="mt-1 text-sm text-muted-foreground">
                    {[
                      text(data.calendar.liturgicalSeason),
                      text(data.calendar.color),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="date"
                aria-label="Data da celebração"
                value={date}
                onChange={(event) => state.setDate(event.target.value)}
              />
              <Button variant="outline" onClick={() => state.setDate(today())}>
                Hoje
              </Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                variant={massMode ? "default" : "outline"}
                onClick={toggleMode}
              >
                <BookOpen className="size-4" />
                {massMode ? "Sair do modo Missa" : "Modo Missa"}
              </Button>
              <div className="flex items-center gap-1">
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
            </div>
            <p className="text-xs text-muted-foreground">
              {edition
                ? edition.title +
                  " · " +
                  edition.edition +
                  " · " +
                  edition.locale
                : "Guia de acompanhamento e liturgia diária. Texto integral do Missal ainda não importado."}
            </p>
          </CardContent>
        </Card>

        <nav aria-label="Partes da Missa" className="flex flex-wrap gap-2">
          {missalSections.map((item) => (
            <Button
              key={item.id}
              variant={section === item.id ? "default" : "outline"}
              aria-current={section === item.id ? "step" : undefined}
              onClick={() => changeSection(item.id)}
            >
              {item.title}
            </Button>
          ))}
        </nav>

        <section className="space-y-5" aria-labelledby="missal-section-title">
          <h2 className="jardim-editorial text-3xl" id="missal-section-title">
            {current.title}
          </h2>
          {!massMode && (
            <div className="space-y-2 rounded-xl border border-border bg-card p-4">
              <p className="font-medium">Para compreender</p>
              <p className="text-sm text-muted-foreground">{current.study}</p>
              <a
                href={catechismUrl}
                target="_blank"
                rel="noreferrer"
                className="text-sm text-primary underline underline-offset-4"
              >
                Catecismo § {current.catechism}
              </a>
            </div>
          )}
          {(!edition || !massMode) && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium text-muted-foreground">
                Estrutura geral · não é o texto oficial
              </h3>
              <ol className="space-y-2 border-l border-border pl-4 text-sm">
                {current.outline.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              {!edition && (
                <p className="text-xs text-muted-foreground">
                  A sequência pode variar em celebrações especiais.
                </p>
              )}
            </div>
          )}

          {section === "eucharist" && options.length > 0 && (
            <label className="block space-y-2 text-sm font-medium">
              <span>Oração eucarística</span>
              <select
                className="min-h-11 w-full rounded-xl border border-border bg-background px-3"
                value={option ?? ""}
                onChange={(event) => {
                  const value = event.target.value;
                  void navigate({
                    search: (old) => ({
                      ...old,
                      missalPrayer: value || undefined,
                    }),
                  });
                }}
              >
                <option value="">Escolha a oração em uso</option>
                {options.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
          )}

          {stored && (
            <div className="space-y-5">
              <h3 className="text-sm font-semibold">Edição local importada</h3>
              {!entries.length && (
                <p className="text-sm text-muted-foreground">
                  Não há texto importado para esta parte e seleção.
                </p>
              )}
              {entries.map((entry) => {
                const key = stored.importId + ":" + entry.id;
                const isMarked = marked?.has(key) ?? false;
                const rubric = entry.kind === "rubric";
                return (
                  <div
                    key={entry.id}
                    className="space-y-2 border-b border-border pb-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-medium">
                        {entry.title}
                        {entry.page && (
                          <span className="text-muted-foreground">
                            {" "}
                            · p. {entry.page}
                          </span>
                        )}
                        {entry.date && (
                          <span className="text-muted-foreground">
                            {" "}
                            · Próprio
                          </span>
                        )}
                      </h4>
                      {!massMode && (
                        <Button
                          variant={isMarked ? "default" : "ghost"}
                          aria-label={
                            isMarked ? "Remover destaque" : "Destacar texto"
                          }
                          aria-pressed={isMarked}
                          disabled={!marked || Boolean(marking)}
                          onClick={() => void toggleMark(key)}
                        >
                          <Highlighter className="size-4" />
                        </Button>
                      )}
                    </div>
                    <p
                      lang={edition?.locale}
                      className={
                        "whitespace-pre-wrap leading-relaxed " +
                        (rubric
                          ? "italic text-red-700 dark:text-red-300"
                          : "font-serif") +
                        (entry.kind === "response" ? " font-semibold" : "") +
                        (isMarked ? " rounded-lg bg-primary/15 p-2" : "")
                      }
                      style={{
                        fontSize: rubric
                          ? Math.max(15, fontSize - 3)
                          : fontSize,
                      }}
                    >
                      {entry.text}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {(proper.length > 0 || section === "word") && (
            <Card>
              <CardContent className="space-y-5">
                <div>
                  <h3 className="font-semibold">
                    Liturgia diária · {date.split("-").reverse().join("/")}
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Conteúdo complementar do provedor Liturgia Diária; não
                    conferido com a edição oficial do Missal.
                  </p>
                </div>
                {proper.map((entry) => (
                  <div key={entry.title} className="space-y-2">
                    <h4 className="text-sm font-medium text-muted-foreground">
                      {entry.title}
                    </h4>
                    <p
                      className="whitespace-pre-wrap font-serif leading-relaxed"
                      style={{ fontSize }}
                    >
                      {entry.content}
                    </p>
                  </div>
                ))}
                {section === "word" &&
                  (state.passages.length && data?.date === date ? (
                    state.passages.map((passage, index) => (
                      <div key={index} className="space-y-2">
                        <h4 className="font-medium">{passage.label}</h4>
                        {passage.reference &&
                          passage.reference !== passage.label && (
                            <p className="text-xs text-muted-foreground">
                              {passage.reference}
                            </p>
                          )}
                        <p
                          className="whitespace-pre-wrap font-serif leading-relaxed"
                          style={{ fontSize }}
                        >
                          {passage.content}
                        </p>
                        {!massMode && (
                          <LectioBibleLink
                            label={passage.reference ?? passage.label}
                          />
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Leituras indisponíveis para esta data.
                    </p>
                  ))}
                {source && (
                  <a
                    href={source}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-primary underline underline-offset-4"
                  >
                    Fonte da liturgia diária
                  </a>
                )}
                {!massMode && section === "word" && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      onClick={() => state.open("readings")}
                    >
                      Liturgia diária
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => state.open("lectio")}
                    >
                      Lectio Divina
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
          {proper.length === 0 &&
            ["initial", "eucharist", "communion"].includes(section) && (
              <p className="text-sm text-muted-foreground">
                As orações ou antífonas do dia não estão disponíveis nesta parte
                pelo provedor.
              </p>
            )}
        </section>

        <div className="flex items-center justify-between gap-2">
          <Button
            variant="outline"
            disabled={sectionIndex === 0}
            onClick={() => changeSection(missalSections[sectionIndex - 1].id)}
          >
            <ChevronLeft className="size-4" /> Anterior
          </Button>
          <span className="text-xs tabular-nums text-muted-foreground">
            {sectionIndex + 1} de {missalSections.length}
          </span>
          <Button
            disabled={sectionIndex === missalSections.length - 1}
            onClick={() => changeSection(missalSections[sectionIndex + 1].id)}
          >
            Próxima <ChevronRight className="size-4" />
          </Button>
        </div>

        {!massMode && (
          <details className="rounded-xl border border-border bg-card p-4">
            <summary className="cursor-pointer font-medium">
              Edições e fontes
            </summary>
            <div className="mt-4 space-y-3 text-sm">
              {edition ? (
                <div className="space-y-1">
                  <p>
                    {edition.title} · {edition.edition}
                  </p>
                  <p className="text-muted-foreground">
                    {edition.attribution} · {edition.rights}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {edition.entries.length} trechos importados · conteúdo
                    informado pelo usuário, sem certificação editorial.
                  </p>
                </div>
              ) : (
                <p className="text-muted-foreground">
                  Importe um arquivo JSON estruturado de uma edição que você
                  tenha autorização para usar. Consulte o formato na
                  documentação do Jardim.
                </p>
              )}
              <a
                href={editionUrl}
                target="_blank"
                rel="noreferrer"
                className="block text-primary underline underline-offset-4"
              >
                CNBB · terceira edição típica brasileira (2023)
              </a>
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                aria-label="Importar edição autorizada do Missal"
                disabled={importing || !active || active.failed}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void importFile(file);
                }}
                className="block w-full max-w-full text-sm text-muted-foreground"
              />
              <p className="text-xs text-muted-foreground">
                Edição e destaques permanecem no dispositivo. Não há envio ao
                servidor nem sincronização entre aparelhos. Para PDF ou EPUB,
                use o Scriptorium.
              </p>
              {active?.failed && (
                <p role="alert" className="text-destructive">
                  Armazenamento local indisponível.
                </p>
              )}
              {importing && <p role="status">Validando e importando edição…</p>}
              <Button variant="outline" onClick={() => state.open("library")}>
                Abrir Scriptorium
              </Button>
            </div>
          </details>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </article>
  );
}
