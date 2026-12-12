import { z } from "@rodkisten/jardim-contracts";
import { externalJson, fetchBoundedBytes } from "./external";

const origin = "https://santo.cancaonova.com";
const source = z
  .string()
  .url()
  .refine((value) => new URL(value).origin === origin);
const imageSchema = z.object({
  url: z
    .string()
    .url()
    .refine(
      (value) => new URL(value).origin === "https://upload.wikimedia.org",
    ),
  credit: z.string().min(1),
  license: z.enum(["Public domain", "CC0", "CC BY 4.0", "CC BY-SA 4.0"]),
  page: z
    .string()
    .url()
    .refine(
      (value) => new URL(value).origin === "https://commons.wikimedia.org",
    ),
});
const saintSchema = z.object({
  name: z.string().trim().min(1).max(300),
  sourceUrl: source,
  artwork: imageSchema.nullable(),
});
const daySchema = z.object({
  status: z.literal("available"),
  source: z.literal(origin),
  items: z.array(saintSchema).min(1),
});
type SaintDay = z.infer<typeof daySchema>;
export { daySchema };
const unavailable = {
  status: "unavailable",
  items: [],
  reason: "Santo do dia indisponível na fonte.",
};

function params(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return new URLSearchParams({
    sAno: String(year),
    sMes: String(month),
    sDia: String(day),
  });
}
export function calendarLink(href: string, date: string): string | null {
  try {
    const url = new URL(href, origin);
    const expected = params(date);
    if (url.origin !== origin || !url.pathname.startsWith("/santo/"))
      return null;
    return [...expected].every(
      ([key, value]) =>
        /^\d+$/.test(url.searchParams.get(key) ?? "") &&
        Number(url.searchParams.get(key)) === Number(value),
    )
      ? url.href
      : null;
  } catch {
    return null;
  }
}
export async function saintSourceFetch(
  input: RequestInfo | URL,
  init?: RequestInit,
  fetcher: typeof fetch = fetch,
): Promise<Response> {
  let url = new URL(input instanceof Request ? input.url : input.toString());
  for (let hop = 0; hop < 5; hop++) {
    if (url.origin !== origin) throw Error("Unexpected saint source origin");
    const response = await fetcher(url.href, { ...init, redirect: "manual" });
    if (![301, 302, 303, 307, 308].includes(response.status)) return response;
    const location = response.headers.get("location");
    await response.body?.cancel();
    if (!location) throw Error("Missing redirect location");
    url = new URL(location, url);
  }
  throw Error("Too many saint source redirects");
}
async function html(url: string, fetcher: typeof fetch) {
  const { bytes } = await fetchBoundedBytes(url, {
    fetcher: (input, init) => saintSourceFetch(input, init, fetcher),
    maxBytes: 2 * 1024 * 1024,
    timeoutMs: 10000,
  });
  return new Response(new TextDecoder().decode(bytes), {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}
const metadata = z.object({ value: z.string() });
const commons = z.object({
  query: z.object({
    pages: z.array(
      z.object({
        imageinfo: z
          .array(
            z.object({
              url: z.string(),
              descriptionurl: z.string(),
              extmetadata: z.object({
                Artist: metadata,
                LicenseShortName: metadata,
              }),
            }),
          )
          .min(1),
      }),
    ),
  }),
});
const wikipedia = z.object({
  query: z.object({
    pages: z.array(
      z.object({
        title: z.string(),
        pageimage: z.string().optional(),
      }),
    ),
  }),
});
function normalized(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/^(sao|santo|santa)\s+/, "")
    .trim();
}
async function artwork(name: string, fetcher: typeof fetch) {
  try {
    const subject = name.split(",")[0].trim();
    const query = new URLSearchParams({
      action: "query",
      format: "json",
      formatversion: "2",
      redirects: "1",
      prop: "pageimages",
      piprop: "name",
      titles: subject,
    });
    const wiki = wikipedia.parse(
      await externalJson(
        "https://pt.wikipedia.org/w/api.php?" + query,
        {},
        fetcher,
      ),
    );
    const candidate = wiki.query.pages[0];
    // Reject ambiguous or unrelated pages rather than attach a guessed portrait.
    if (
      !candidate?.pageimage ||
      normalized(candidate.title) !== normalized(subject)
    )
      return null;
    const request = new URLSearchParams({
      action: "query",
      format: "json",
      formatversion: "2",
      prop: "imageinfo",
      iiprop: "url|extmetadata",
      titles: "File:" + candidate.pageimage,
    });
    const info = commons.parse(
      await externalJson(
        "https://commons.wikimedia.org/w/api.php?" + request,
        {},
        fetcher,
      ),
    ).query.pages[0]?.imageinfo[0];
    if (!info) return null;
    let credit = "";
    await new HTMLRewriter()
      .on("body", {
        text(chunk) {
          credit += chunk.text;
        },
      })
      .transform(
        new Response("<body>" + info.extmetadata.Artist.value + "</body>"),
      )
      .text();
    const parsed = imageSchema.safeParse({
      url: info.url,
      page: info.descriptionurl,
      credit: credit.trim(),
      license: info.extmetadata.LicenseShortName.value,
    });
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
export async function saintsForDate(
  date: string,
  fetcher: typeof fetch,
  db?: D1Database,
) {
  let cached: SaintDay | undefined;
  try {
    const row = await db
      ?.prepare("SELECT payload, fetched_at FROM faith_saints WHERE day=?")
      .bind(date)
      .first<{ payload: string; fetched_at: number }>();
    if (row) {
      const parsed = daySchema.safeParse(JSON.parse(row.payload));
      if (parsed.success) {
        cached = parsed.data;
        if (Date.now() - row.fetched_at < 7 * 86400000) return cached;
      }
    }
  } catch {
    /* A cache outage must not block the source. */
  }
  try {
    const landing = origin + "/?" + params(date);
    let link: string | null = null;
    await new HTMLRewriter()
      .on("a[href]", {
        element(element) {
          link ??= calendarLink(element.getAttribute("href") ?? "", date);
        },
      })
      .transform(await html(landing, fetcher))
      .text();
    if (!link) {
      console.warn("faith.saints.calendar_link_missing", { date });
      return (
        cached ?? {
          ...unavailable,
          reason:
            "Nenhum link correspondente à data encontrado na Canção Nova.",
        }
      );
    }
    const articleUrl: string = link;
    let title = "";
    const headings: string[] = [];
    let heading = "";
    await new HTMLRewriter()
      .on('meta[property="og:title"]', {
        element(element) {
          title = element.getAttribute("content") ?? "";
        },
      })
      .on("h1", {
        element(element) {
          heading = "";
          element.onEndTag(() => {
            headings.push(heading.trim());
          });
        },
        text(chunk) {
          heading += chunk.text;
        },
      })
      .transform(await html(articleUrl, fetcher))
      .text();
    title = (
      headings.find((value) => value && !/^Santo do Dia$/i.test(value)) || title
    ).replace(/\s*[-–|]\s*Santo do Dia\s*$/i, "");
    if (!title || title === "Santo do Dia") return cached ?? unavailable;
    const saint = saintSchema.parse({
      name: title.trim(),
      sourceUrl: articleUrl,
      artwork: await artwork(title.trim(), fetcher),
    });
    const result = daySchema.parse({
      status: "available",
      source: origin,
      items: [saint],
    });
    try {
      await db
        ?.prepare(
          "INSERT INTO faith_saints(day,payload,fetched_at) VALUES(?,?,?) ON CONFLICT(day) DO UPDATE SET payload=excluded.payload,fetched_at=excluded.fetched_at",
        )
        .bind(date, JSON.stringify(result), Date.now())
        .run();
    } catch {
      /* The validated result is still usable. */
    }
    return result;
  } catch (error) {
    console.warn("faith.saints.source_failed", {
      date,
      message: error instanceof Error ? error.message : "Unknown error",
    });
    return cached ?? unavailable;
  }
}
