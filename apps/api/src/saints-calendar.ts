import { calendarLink, saintSourceFetch } from "./saints";
import { fetchBoundedBytes } from "./external";

const origin = "https://santo.cancaonova.com";

export function datesInMonth(year: number, month: number): string[] {
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length: count }, (_, index) =>
    [
      year,
      String(month).padStart(2, "0"),
      String(index + 1).padStart(2, "0"),
    ].join("-"),
  );
}

export async function saintCalendar(
  url: URL,
  db: D1Database,
  fetcher: typeof fetch = fetch,
) {
  const year = Number(url.searchParams.get("year"));
  const month = Number(url.searchParams.get("month"));
  if (
    !Number.isInteger(year) ||
    year < 1900 ||
    year > 2100 ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  )
    return Response.json({ error: "Ano ou mês inválido" }, { status: 400 });
  const dates = datesInMonth(year, month);
  const key = dates[0].slice(0, 7);
  const cached = await db
    .prepare("SELECT payload, fetched_at FROM faith_saint_months WHERE month=?")
    .bind(key)
    .first<{ payload: string; fetched_at: number }>();
  const headers = { "Cache-Control": "private, no-store" };
  if (cached && Date.now() - cached.fetched_at < 86400000 * 7)
    return new Response(cached.payload, {
      headers: { ...headers, "Content-Type": "application/json" },
    });
  try {
    const query = new URLSearchParams({
      sAno: String(year),
      sMes: String(month),
      sDia: "1",
    });
    const { bytes } = await fetchBoundedBytes(origin + "/?" + query, {
      fetcher: (input, init) => saintSourceFetch(input, init, fetcher),
      maxBytes: 2 * 1024 * 1024,
      timeoutMs: 10000,
    });
    const links = new Map<string, string>();
    await new HTMLRewriter()
      .on("a[href]", {
        element(element) {
          const href = element.getAttribute("href") ?? "";
          for (const date of dates) {
            const link = calendarLink(href, date);
            if (link) links.set(date, link);
          }
        },
      })
      .transform(
        new Response(new TextDecoder().decode(bytes), {
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }),
      )
      .text();
    const data = {
      year,
      month,
      complete: links.size === dates.length,
      days: dates.map((date) => ({ date, sourceUrl: links.get(date) ?? null })),
    };
    if (data.complete)
      await db
        .prepare(
          "INSERT INTO faith_saint_months(month,payload,fetched_at) VALUES(?,?,?) ON CONFLICT(month) DO UPDATE SET payload=excluded.payload,fetched_at=excluded.fetched_at",
        )
        .bind(key, JSON.stringify(data), Date.now())
        .run();
    if (!data.complete && cached)
      return new Response(cached.payload, {
        headers: { ...headers, "Content-Type": "application/json" },
      });
    return Response.json(data, { headers });
  } catch (error) {
    console.warn("faith.saints.month_failed", {
      year,
      month,
      message: error instanceof Error ? error.message : "Unknown error",
    });
    return cached
      ? new Response(cached.payload, {
          headers: { ...headers, "Content-Type": "application/json" },
        })
      : Response.json({ error: "Calendário indisponível" }, { status: 503 });
  }
}
