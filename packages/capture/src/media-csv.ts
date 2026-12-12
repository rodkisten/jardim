import { stripControlCharacters } from "./sanitize";

export interface MediaExportRecord {
  readonly provider: "imdb" | "netflix";
  readonly title: string;
  readonly date: string;
  readonly observedAt: string;
  readonly externalId?: string;
  readonly rating?: number;
  readonly metadata?: ImdbMetadata;
  readonly kind: "rating" | "list" | "view";
  readonly isPotentiallyTruncated: boolean;
}

export interface ImdbMetadata {
  readonly originalTitle?: string;
  readonly titleType?: string;
  readonly imdbRating?: number;
  readonly runtimeMinutes?: number;
  readonly year?: number;
  readonly genres?: readonly string[];
  readonly directors?: readonly string[];
  readonly votes?: number;
  readonly releaseDate?: string;
  readonly addedDate?: string;
  readonly ratedDate?: string;
}

export interface MediaBatchResult {
  readonly records: readonly MediaExportRecord[];
  readonly skipped: number;
  readonly duplicates: number;
  readonly truncated: number;
  readonly isIntegrityValid: boolean;
  readonly warnings: readonly string[];
}

const MAX_CSV_ROWS = 250_000;
const MAX_CSV_COLUMNS = 64;
const SAFE_MAX_FIELD_LEN = 4096;
const SAFE_MAX_TITLE_LEN = 1024;

/** Remove caracteres de controle e neutraliza possíveis vetores de CSV/Formula Injection. */
function sanitizeCsvCell(raw: string | undefined, maxLen: number): string {
  if (!raw) return "";
  let cleaned = stripControlCharacters(raw).replace(/\s+/g, " ").trim();

  // Neutraliza payloads de fórmula (=, +, -, @) no início de textos livres
  if (/^[=+\-@]/.test(cleaned)) {
    cleaned = cleaned.replace(/^[=+\-@]+/, "").trim();
  }

  return cleaned.slice(0, maxLen);
}

/** Normaliza datas de exportação do IMDb (YYYY-MM-DD) e Netflix (DD/MM/YY, MM/DD/YY, YYYY-MM-DD). */
function normalizeMediaDate(
  rawDate: string,
  now = Date.now(),
): { date: string; observedAt: string } | null {
  const cleaned = rawDate.trim();
  if (!cleaned || cleaned.length > 32) return null;

  let year: number;
  let month: number;
  let day: number;

  // Formato ISO: YYYY-MM-DD (padrão do IMDb e de algumas regiões da Netflix)
  const isoMatch = cleaned.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  // Formato com barras: DD/MM/YYYY, MM/DD/YYYY, DD/MM/YY ou MM/DD/YY (padrão comum da Netflix)
  const slashMatch = cleaned.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);

  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else if (slashMatch) {
    const part1 = Number(slashMatch[1]);
    const part2 = Number(slashMatch[2]);
    const rawYear = Number(slashMatch[3]);
    year = rawYear < 100 ? 2000 + rawYear : rawYear;

    // Se o primeiro número > 12, certamente é DD/MM; caso contrário, assume MM/DD se part2 > 12, ou DD/MM por padrão
    if (part1 > 12) {
      day = part1;
      month = part2;
    } else if (part2 > 12) {
      month = part1;
      day = part2;
    } else {
      day = part1;
      month = part2;
    }
  } else {
    const parsedTimestamp = Date.parse(cleaned);
    if (!Number.isFinite(parsedTimestamp)) return null;
    const d = new Date(parsedTimestamp);
    year = d.getUTCFullYear();
    month = d.getUTCMonth() + 1;
    day = d.getUTCDate();
  }

  const constructed = new Date(Date.UTC(year, month - 1, day, 12, 0, 0, 0));
  if (
    Number.isNaN(constructed.getTime()) ||
    constructed.getUTCFullYear() !== year ||
    constructed.getUTCMonth() !== month - 1 ||
    constructed.getUTCDate() !== day ||
    constructed.getTime() > now + 86_400_000
  ) {
    return null;
  }

  const normalizedDate = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return {
    date: normalizedDate,
    observedAt: constructed.toISOString(),
  };
}

function readImdbMetadata(
  row: string[],
  columns: string[],
  now: number,
): ImdbMetadata | undefined {
  const cell = (name: string) =>
    sanitizeCsvCell(row[columns.indexOf(name)], SAFE_MAX_FIELD_LEN);
  const number = (name: string, min: number, max: number, integer = true) => {
    const raw = cell(name);
    const value = Number(raw);
    return raw &&
      Number.isFinite(value) &&
      value >= min &&
      value <= max &&
      (!integer || Number.isInteger(value))
      ? value
      : undefined;
  };
  const list = (name: string) => {
    const values = cell(name)
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
    return values.length ? Object.freeze(values) : undefined;
  };
  const date = (name: string) => normalizeMediaDate(cell(name), now)?.date;
  const metadata = {
    originalTitle: cell("original title") || undefined,
    titleType: cell("title type") || undefined,
    imdbRating: number("imdb rating", 0, 10, false),
    runtimeMinutes: number("runtime (mins)", 1, 100000),
    year: number("year", 1800, 2200),
    genres: list("genres"),
    directors: list("directors"),
    votes: number("num votes", 0, Number.MAX_SAFE_INTEGER),
    releaseDate: date("release date"),
    addedDate: date("created"),
    ratedDate: date("date rated"),
  };
  const defined = Object.fromEntries(
    Object.entries(metadata).filter(([, value]) => value !== undefined),
  );
  return Object.keys(defined).length
    ? (Object.freeze(defined) as ImdbMetadata)
    : undefined;
}

/** Parse CSV exports, including quoted commas, escaped quotes and multiline fields, with strict bounds. */
export function parseMediaCsv(input: string): string[][] {
  if (typeof input !== "string") {
    throw new Error("Expected CSV input to be a string");
  }

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const text = input.replace(/^\uFEFF/, "");

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        if (field.length < SAFE_MAX_FIELD_LEN) field += '"';
        i++;
      } else if (quoted || field.length === 0) {
        quoted = !quoted;
      } else {
        throw new Error(`Invalid CSV quote at character ${i}`);
      }
    } else if (!quoted && char === ",") {
      if (row.length >= MAX_CSV_COLUMNS) {
        throw new Error(
          `CSV exceeds maximum allowed columns (${MAX_CSV_COLUMNS})`,
        );
      }
      row.push(field);
      field = "";
    } else if (!quoted && (char === "\n" || char === "\r")) {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((cell) => cell.trim().length > 0)) {
        if (rows.length >= MAX_CSV_ROWS) {
          throw new Error(`CSV exceeds maximum allowed rows (${MAX_CSV_ROWS})`);
        }
        rows.push(row);
      }
      row = [];
      field = "";
    } else {
      if (field.length >= SAFE_MAX_FIELD_LEN) {
        throw new Error(
          `CSV field exceeds safe maximum length (${SAFE_MAX_FIELD_LEN} chars)`,
        );
      }
      field += char;
    }
  }

  if (quoted) {
    throw new Error("Unclosed CSV quote — file may be truncated");
  }

  row.push(field);
  if (row.some((cell) => cell.trim().length > 0)) {
    if (rows.length >= MAX_CSV_ROWS) {
      throw new Error(`CSV exceeds maximum allowed rows (${MAX_CSV_ROWS})`);
    }
    rows.push(row);
  }

  return rows;
}

/** Faz o parse completo com validação de integridade, deduplicação e detecção de linhas truncadas. */
export function parseMediaExportBatch(
  input: string,
  provider: MediaExportRecord["provider"],
  now = Date.now(),
): MediaBatchResult {
  const parsedRows = parseMediaCsv(input);
  const [header, ...rows] = parsedRows;

  if (!header) {
    return Object.freeze({
      records: Object.freeze([]),
      skipped: 0,
      duplicates: 0,
      truncated: 0,
      isIntegrityValid: false,
      warnings: Object.freeze([
        "O arquivo CSV está vazio ou não possui cabeçalho.",
      ]),
    });
  }

  const columns = header.map((value) => value.trim().toLowerCase());
  const titleIndex = columns.indexOf("title");
  const idIndex = columns.indexOf("const");
  const ratingIndex = columns.indexOf("your rating");
  const createdIndex = columns.indexOf("created");
  const isRatingExport =
    provider === "imdb" && createdIndex < 0 && ratingIndex >= 0;
  const dateIndex = columns.indexOf(
    provider === "netflix" ? "date" : isRatingExport ? "date rated" : "created",
  );

  if (titleIndex < 0 || dateIndex < 0 || (provider === "imdb" && idIndex < 0)) {
    throw new Error("Unsupported media CSV headers");
  }

  const warnings: string[] = [];
  const records: MediaExportRecord[] = [];
  const seenFingerprints = new Set<string>();
  let skipped = 0;
  let duplicates = 0;
  let truncated = 0;
  let shortRowCount = 0;

  for (const row of rows) {
    // Detecta linhas com menos colunas que o cabeçalho (sinal de corte/truncamento no arquivo)
    if (row.length < header.length) {
      shortRowCount++;
    }

    const title = sanitizeCsvCell(row[titleIndex], SAFE_MAX_TITLE_LEN);
    const rawDate = row[dateIndex]?.trim() ?? "";
    const parsedDate = normalizeMediaDate(rawDate, now);

    if (!title || !parsedDate) {
      skipped++;
      continue;
    }

    const isPotentiallyTruncated =
      title.endsWith("...") ||
      title.endsWith("…") ||
      title.length >= SAFE_MAX_TITLE_LEN ||
      row.length < header.length;

    if (provider === "netflix") {
      const fingerprint = `netflix|${parsedDate.date}|${title}`;
      if (seenFingerprints.has(fingerprint)) {
        duplicates++;
        continue;
      }
      seenFingerprints.add(fingerprint);

      if (isPotentiallyTruncated) truncated++;

      records.push(
        Object.freeze({
          provider: "netflix",
          title,
          date: parsedDate.date,
          observedAt: parsedDate.observedAt,
          kind: "view",
          isPotentiallyTruncated,
        }),
      );
      continue;
    }

    // Validação específica do IMDb
    const externalId = row[idIndex]?.trim() ?? "";
    if (!/^tt\d{5,12}$/.test(externalId)) {
      skipped++;
      continue;
    }

    const kind: MediaExportRecord["kind"] = isRatingExport ? "rating" : "list";
    const rawRating = ratingIndex >= 0 ? Number(row[ratingIndex]?.trim()) : NaN;
    const validRating =
      Number.isInteger(rawRating) && rawRating >= 1 && rawRating <= 10
        ? rawRating
        : undefined;

    const metadata =
      columns.includes("original title") || columns.includes("title type")
        ? readImdbMetadata(row, columns, now)
        : undefined;
    const fingerprint = `imdb|${externalId}|${kind}|${parsedDate.date}|${validRating ?? ""}`;
    if (seenFingerprints.has(fingerprint)) {
      duplicates++;
      continue;
    }
    seenFingerprints.add(fingerprint);

    if (isPotentiallyTruncated) truncated++;

    records.push(
      Object.freeze({
        provider: "imdb",
        title,
        date: parsedDate.date,
        observedAt: parsedDate.observedAt,
        externalId,
        kind,
        ...(validRating !== undefined ? { rating: validRating } : {}),
        ...(metadata ? { metadata } : {}),
        isPotentiallyTruncated,
      }),
    );
  }

  records.sort((a, b) => b.observedAt.localeCompare(a.observedAt));

  if (shortRowCount > 0) {
    warnings.push(
      `${shortRowCount} linha(s) possuem menos colunas que o cabeçalho e podem estar truncadas.`,
    );
  }
  if (skipped > 0) {
    warnings.push(
      `${skipped} linha(s) ignorada(s) por título, data ou ID inválido.`,
    );
  }
  if (truncated > 0) {
    warnings.push(`${truncated} registro(s) apresentam sinais de truncamento.`);
  }

  const skipRatio = rows.length > 0 ? skipped / rows.length : 0;
  const isIntegrityValid =
    records.length > 0 && skipRatio < 0.1 && shortRowCount === 0;

  return Object.freeze({
    records: Object.freeze(records),
    skipped,
    duplicates,
    truncated,
    isIntegrityValid,
    warnings: Object.freeze(warnings),
  });
}

/** Wrapper retrocompatível que retorna diretamente o array de registros validados. */
export function parseMediaExport(
  input: string,
  provider: MediaExportRecord["provider"],
  now = Date.now(),
): MediaExportRecord[] {
  return [...parseMediaExportBatch(input, provider, now).records];
}
