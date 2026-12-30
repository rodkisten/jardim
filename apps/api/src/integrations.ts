import { enqueueMedia } from "./media-enrichment";
import { readPreferences } from "./preferences";
import { z } from "@rodkisten/jardim-contracts";
import { hash } from "./auth";
import { ExternalServiceError, externalJson } from "./external";
export type IntegrationEnv = Env & {
  SPOTIFY_CLIENT_ID?: string;
  LASTFM_API_KEY?: string;
  LASTFM_USERNAME?: string;
  TMDB_TOKEN?: string;
  YOUTUBE_API_KEY?: string;
  INTEGRATION_KEY?: string;
};
const Token = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  expires_at: z.number(),
});
const TokenResponse = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1).optional(),
  expires_in: z.number().positive().max(86400),
});
const random = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(32)), (value) =>
    value.toString(16).padStart(2, "0"),
  ).join("");
function base64(bytes: Uint8Array) {
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
}
async function key(env: IntegrationEnv) {
  if (!env.INTEGRATION_KEY || !/^[a-f0-9]{64}$/.test(env.INTEGRATION_KEY))
    throw Error("Integração não configurada.");
  return crypto.subtle.importKey(
    "raw",
    Uint8Array.from(env.INTEGRATION_KEY.match(/../g)!, (byte) =>
      parseInt(byte, 16),
    ),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
}
async function encode(env: IntegrationEnv, token: z.infer<typeof Token>) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await key(env),
    new TextEncoder().encode(JSON.stringify(token)),
  );
  return JSON.stringify({
    iv: base64(iv),
    data: base64(new Uint8Array(encrypted)),
  });
}
async function decode(env: IntegrationEnv, text: string) {
  const input = z
    .object({ iv: z.string(), data: z.string() })
    .parse(JSON.parse(text));
  const bytes = (text: string) =>
    Uint8Array.from(atob(text), (character) => character.charCodeAt(0));
  return Token.parse(
    JSON.parse(
      new TextDecoder().decode(
        await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: bytes(input.iv) },
          await key(env),
          bytes(input.data),
        ),
      ),
    ),
  );
}
async function storeToken(env: IntegrationEnv, token: z.infer<typeof Token>) {
  await env.DB.prepare(
    "INSERT INTO integration_tokens(provider,encrypted,expires_at) VALUES(?,?,?) ON CONFLICT(provider) DO UPDATE SET encrypted=excluded.encrypted,expires_at=excluded.expires_at",
  )
    .bind("spotify", await encode(env, token), token.expires_at)
    .run();
}
async function configuredEnv(env: IntegrationEnv): Promise<IntegrationEnv> {
  const settings = await readPreferences(env);
  return {
    ...env,
    SPOTIFY_CLIENT_ID:
      typeof settings.spotifyClientId === "string"
        ? settings.spotifyClientId
        : env.SPOTIFY_CLIENT_ID,
  };
}
export async function integrationStatus(env: IntegrationEnv) {
  env = await configuredEnv(env);
  const row = await env.DB.prepare(
    "SELECT expires_at FROM integration_tokens WHERE provider=?",
  )
    .bind("spotify")
    .first();
  return Response.json({
    spotify: {
      configured: !!env.SPOTIFY_CLIENT_ID && !!env.INTEGRATION_KEY,
      connected: !!row,
      clientId: env.SPOTIFY_CLIENT_ID || "",
      redirectUri: env.APP_ORIGIN + "/v2/spotify/callback",
      missing: !env.SPOTIFY_CLIENT_ID
        ? "client_id"
        : !env.INTEGRATION_KEY
          ? "encryption_key"
          : null,
    },
    lastfm: { configured: !!env.LASTFM_API_KEY && !!env.LASTFM_USERNAME },
    tmdb: { configured: !!env.TMDB_TOKEN },
    youtube: { configured: !!env.YOUTUBE_API_KEY },
  });
}
export async function spotifyStart(env: IntegrationEnv) {
  env = await configuredEnv(env);
  if (!env.SPOTIFY_CLIENT_ID || !env.INTEGRATION_KEY)
    return Response.json(
      { error: "A aplicação Spotify precisa ser configurada." },
      { status: 503 },
    );
  const state = random(),
    verifier = random();
  const challenge = base64(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)),
    ),
  )
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
  await env.DB.batch([
    env.DB.prepare("DELETE FROM oauth_pending WHERE expires_at<?").bind(
      Date.now(),
    ),
    env.DB.prepare(
      "INSERT INTO oauth_pending(state_hash,verifier,expires_at) VALUES(?,?,?)",
    ).bind(await hash(state), verifier, Date.now() + 600000),
  ]);
  const url = new URL("https://accounts.spotify.com/authorize");
  url.search = new URLSearchParams({
    client_id: env.SPOTIFY_CLIENT_ID,
    response_type: "code",
    redirect_uri: env.APP_ORIGIN + "/v2/spotify/callback",
    scope: "user-read-recently-played playlist-read-private playlist-read-collaborative",
    state,
    code_challenge_method: "S256",
    code_challenge: challenge,
  }).toString();
  return Response.json({ url: url.href });
}
export async function spotifyCallback(
  env: IntegrationEnv,
  url: URL,
  fetcher: typeof fetch = fetch,
) {
  env = await configuredEnv(env);
  if (url.searchParams.has("error"))
    return new Response(null, {
      status: 303,
      headers: { Location: "/?spotify=denied#integracoes" },
    });
  const state = url.searchParams.get("state") || "",
    code = url.searchParams.get("code") || "";
  if (
    !env.SPOTIFY_CLIENT_ID ||
    !env.INTEGRATION_KEY ||
    !/^[a-f0-9]{64}$/.test(state) ||
    !code ||
    code.length > 2048
  )
    return new Response(
      "Conexão inválida. Volte ao Jardim e tente novamente.",
      { status: 400 },
    );
  // Consume a one-use state before exchanging the code. The callback is public because Strict cookies do not cross OAuth sites.
  const pending = await env.DB.prepare(
    "DELETE FROM oauth_pending WHERE state_hash=? AND expires_at>? RETURNING verifier",
  )
    .bind(await hash(state), Date.now())
    .first<{ verifier: string }>();
  if (!pending)
    return new Response(
      "Conexão expirada. Abra o Jardim para tentar novamente.",
      { status: 400 },
    );
  try {
    const response = TokenResponse.parse(
      await externalJson(
        "https://accounts.spotify.com/api/token",
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            grant_type: "authorization_code",
            code,
            redirect_uri: env.APP_ORIGIN + "/v2/spotify/callback",
            client_id: env.SPOTIFY_CLIENT_ID,
            code_verifier: pending.verifier,
          }),
        },
        fetcher,
      ),
    );
    if (!response.refresh_token) throw Error("Spotify não forneceu renovação.");
    await storeToken(env, {
      access_token: response.access_token,
      refresh_token: response.refresh_token,
      expires_at: Date.now() + response.expires_in * 1000,
    });
  } catch {
    return new Response(null, {
      status: 303,
      headers: { Location: "/?spotify=failed#integracoes" },
    });
  }
  return new Response(null, {
    status: 303,
    headers: { Location: "/#integracoes" },
  });
}
export async function disconnectSpotify(env: IntegrationEnv) {
  await env.DB.batch([
    env.DB.prepare("DELETE FROM integration_tokens WHERE provider=?").bind(
      "spotify",
    ),
    env.DB.prepare("DELETE FROM oauth_pending"),
  ]);
  return Response.json({ ok: true });
}
class SpotifyConnectionRequired extends Error {}

function spotifyFailureStatus(error: unknown) {
  if (error instanceof SpotifyConnectionRequired) return 401;
  if (!(error instanceof ExternalServiceError)) return 502;
  if (error.status && [401, 403, 404, 429].includes(error.status)) return error.status;
  return error.category === "timeout" ? 504 : 502;
}

function spotifyRetryHeader(error: unknown) {
  if (!(error instanceof ExternalServiceError) || error.status !== 429) return undefined;
  return error.retryAfter && /^\d{1,9}$/.test(error.retryAfter) ? error.retryAfter : "60";
}

function spotifyFailure(error: unknown, message: string) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  const retry = spotifyRetryHeader(error);
  if (retry) headers.set("Retry-After", retry);
  return Response.json({ error: message }, { status: spotifyFailureStatus(error), headers });
}

async function spotifyAccess(env: IntegrationEnv, fetcher: typeof fetch) {
  env = await configuredEnv(env);
  const row = await env.DB.prepare(
    "SELECT encrypted FROM integration_tokens WHERE provider=?",
  )
    .bind("spotify")
    .first<{ encrypted: string }>();
  if (!row || !env.SPOTIFY_CLIENT_ID) throw new SpotifyConnectionRequired("Conecte o Spotify.");
  let token = await decode(env, row.encrypted);
  if (token.expires_at < Date.now() + 60000) {
    const next = TokenResponse.parse(
      await externalJson(
        "https://accounts.spotify.com/api/token",
        {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams({
            grant_type: "refresh_token",
            refresh_token: token.refresh_token,
            client_id: env.SPOTIFY_CLIENT_ID,
          }),
        },
        fetcher,
      ).catch((error: unknown) => {
        if (error instanceof ExternalServiceError && [400, 401].includes(error.status ?? 0))
          throw new SpotifyConnectionRequired("Reconecte o Spotify.");
        throw error;
      }),
    );
    token = {
      access_token: next.access_token,
      refresh_token: next.refresh_token || token.refresh_token,
      expires_at: Date.now() + next.expires_in * 1000,
    };
    await storeToken(env, token);
  }
  return token.access_token;
}
export async function stableId(value: string) {
  const digest = await hash(value);
  return `${digest.slice(0, 8)}-${digest.slice(8, 12)}-8${digest.slice(13, 16)}-a${digest.slice(17, 20)}-${digest.slice(20, 32)}`;
}
export async function lastfmRecentHistory(
  env: IntegrationEnv,
  url: URL,
  fetcher: typeof fetch = fetch,
) {
  if (!env.LASTFM_API_KEY || !env.LASTFM_USERNAME)
    return Response.json({ error: "Last.fm não configurado" }, { status: 503 });
  const page = Number(url.searchParams.get("page") ?? "1");
  if (!Number.isInteger(page) || page < 1 || page > 10000)
    return Response.json({ error: "Página inválida" }, { status: 400 });
  const upstream = new URL("https://ws.audioscrobbler.com/2.0/");
  upstream.search = new URLSearchParams({
    method: "user.getrecenttracks",
    user: env.LASTFM_USERNAME,
    api_key: env.LASTFM_API_KEY,
    format: "json",
    limit: "200",
    page: String(page),
  }).toString();
  const to = url.searchParams.get("to");
  const from = url.searchParams.get("from");
  if ([to, from].some((value) => value !== null && !/^\d{1,10}$/.test(value)))
    return Response.json({ error: "Janela inválida" }, { status: 400 });
  if (to && from && Number(from) > Number(to))
    return Response.json({ error: "Janela inválida" }, { status: 400 });
  if (to) upstream.searchParams.set("to", to);
  if (from) upstream.searchParams.set("from", from);
  try {
    const result = z
      .object({
        recenttracks: z.object({
          track: z
            .array(
              z.object({
                name: z.string(),
                artist: z.object({ "#text": z.string() }),
                album: z.object({ "#text": z.string() }).optional(),
                date: z.object({ uts: z.string().regex(/^\d+$/) }).optional(),
              }),
            )
            .max(201),
          "@attr": z.object({
            totalPages: z.coerce.number().int().nonnegative(),
          }),
        }),
      })
      .parse(await externalJson(upstream.toString(), {}, fetcher));
    return Response.json(
      {
        recenttracks: { track: result.recenttracks.track },
        nextPage:
          page < Math.min(result.recenttracks["@attr"].totalPages, 10000)
            ? page + 1
            : null,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return Response.json({ error: "Last.fm indisponível" }, { status: 502 });
  }
}

export async function spotifyRecentHistory(
  env: IntegrationEnv,
  url: URL,
  fetcher: typeof fetch = fetch,
) {
  const before = url.searchParams.get("before");
  if (before !== null && !/^\d{1,15}$/.test(before))
    return Response.json({ error: "Cursor inválido" }, { status: 400 });
  try {
  const token = await spotifyAccess(env, fetcher);
  const upstream = new URL(
    "https://api.spotify.com/v1/me/player/recently-played",
  );
  upstream.searchParams.set("limit", "50");
  if (before) upstream.searchParams.set("before", before);
  const page = z
    .object({
      items: z
        .array(
          z.object({
            played_at: z.iso.datetime(),
            track: z.object({
              id: z.string().nullable(),
              name: z.string(),
              artists: z.array(z.object({ name: z.string() })),
              album: z
                .object({ name: z.string(), id: z.string().optional() })
                .optional(),
            }),
            context: z.object({ uri: z.string().optional() }).nullish(),
          }),
        )
        .max(50),
      cursors: z
        .object({ before: z.string().optional() })
        .nullable()
        .optional(),
      next: z.string().nullable().optional(),
    })
    .parse(
      await externalJson(
        upstream.toString(),
        { headers: { Authorization: "Bearer " + token } },
        fetcher,
      ),
    );
  return Response.json(
    {
      items: page.items.filter(
        (item) => item.track.id && item.track.artists.length,
      ),
      before: page.next ? page.cursors?.before : undefined,
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
  } catch (error) {
    return spotifyFailure(error, "Histórico do Spotify indisponível.");
  }
}

export async function syncSpotify(
  env: IntegrationEnv,
  fetcher: typeof fetch = fetch,
) {
  const token = await spotifyAccess(env, fetcher);
  const data = z
    .object({
      items: z
        .array(
          z.object({
            played_at: z.iso.datetime(),
            track: z.object({
              id: z
                .string()
                .regex(/^[A-Za-z0-9]{22}$/)
                .nullable(),
              name: z.string(),
              artists: z.array(z.object({ name: z.string() })),
              album: z
                .object({
                  id: z.string(),
                  name: z.string(),
                  images: z.array(z.object({ url: z.string() })).optional(),
                })
                .optional(),
            }),
            context: z.object({ uri: z.string().optional() }).nullish(),
          }),
        )
        .max(50),
    })
    .parse(
      await externalJson(
        "https://api.spotify.com/v1/me/player/recently-played?limit=50",
        { headers: { Authorization: "Bearer " + token } },
        fetcher,
      ),
    );
  const statements: D1PreparedStatement[] = [];
  let count = 0;
  for (const event of data.items) {
    if (!event.track.id) continue;
    const sourceKey = event.played_at + ":" + event.track.id,
      id = await stableId("spotify:" + sourceKey),
      title = event.track.name.slice(0, 160),
      body = `${event.track.artists
        .slice(0, 10)
        .map((artist) => artist.name)
        .join(
          ", ",
        )}\nOuvida em: ${event.played_at}\nhttps://open.spotify.com/track/${event.track.id}`;
    statements.push(
      env.DB.prepare(
        "INSERT INTO integration_events(id,source,source_key,payload,received_at) VALUES(?,?,?,?,?) ON CONFLICT DO NOTHING",
      ).bind(
        id,
        "spotify",
        sourceKey,
        JSON.stringify({
          trackId: event.track.id,
          title,
          playedAt: event.played_at,
          artists: event.track.artists,
          album: event.track.album,
          playbackContext: event.context?.uri,
        }),
        new Date().toISOString(),
      ),
      env.DB.prepare(
        "INSERT INTO memories(id,operation_id,title,body,tags,created_at) VALUES(?,?,?,?,?,?) ON CONFLICT DO NOTHING",
      ).bind(id, id, title, body, '["spotify","música"]', event.played_at),
    );
    count++;
  }
  if (statements.length) await env.DB.batch(statements);
  try {
    const ids = new Set(
      data.items.flatMap((event) => (event.track.id ? [event.track.id] : [])),
    );
    const jobs = [...ids].flatMap((id) => {
      const job = enqueueMedia(env, "https://open.spotify.com/track/" + id);
      return job ? [job] : [];
    });
    if (jobs.length) await env.DB.batch(jobs);
  } catch {
    console.warn("media.enqueue_spotify_failed");
  }
  return Response.json({
    processed: count,
    coverage:
      "Até 50 músicas recentes; não é histórico completo nem histórico de podcasts.",
  });
}
export async function searchTmdb(
  env: IntegrationEnv,
  url: URL,
  fetcher: typeof fetch = fetch,
) {
  if (!env.TMDB_TOKEN)
    return Response.json(
      { error: "A conexão TMDB precisa ser configurada." },
      { status: 503 },
    );
  const query = (url.searchParams.get("q") || "").trim();
  if (query.length < 2 || query.length > 100)
    return Response.json({ error: "Busca inválida" }, { status: 400 });
  const data = z
    .object({
      results: z
        .array(
          z.object({
            id: z.number().int(),
            media_type: z.string(),
            title: z.string().optional(),
            name: z.string().optional(),
            overview: z.string().optional(),
            poster_path: z.string().nullable().optional(),
            release_date: z.string().optional(),
            first_air_date: z.string().optional(),
          }),
        )
        .max(30),
    })
    .parse(
      await externalJson(
        "https://api.themoviedb.org/3/search/multi?language=pt-BR&query=" +
          encodeURIComponent(query),
        { headers: { Authorization: "Bearer " + env.TMDB_TOKEN } },
        fetcher,
      ),
    );
  return Response.json({
    results: data.results
      .filter((item) => ["movie", "tv"].includes(item.media_type))
      .map((item) => ({
        id: item.id,
        type: item.media_type,
        title: item.title || item.name || "Sem título",
        description: item.overview || "",
        year: (item.release_date || item.first_air_date || "").slice(0, 4),
        poster:
          item.poster_path && /^\/[a-zA-Z0-9_.-]+$/.test(item.poster_path)
            ? "https://image.tmdb.org/t/p/w342" + item.poster_path
            : undefined,
      })),
  });
}

const SPOTIFY_CACHE_TTL = 24 * 60 * 60 * 1000;
const SPOTIFY_CACHE_MAX_AGE = 7 * SPOTIFY_CACHE_TTL;
async function cachedSpotifyMetadata(
  env: IntegrationEnv,
  cacheKey: string,
  load: () => Promise<object>,
) {
  const now = Date.now();
  let cached: { payload: string; fetched_at: number; expires_at: number } | null = null;
  try {
    cached = await env.DB.prepare(
      "SELECT payload,fetched_at,expires_at FROM spotify_metadata_cache WHERE cache_key=?",
    ).bind(cacheKey).first<{ payload: string; fetched_at: number; expires_at: number }>();
  } catch {
    console.warn("spotify.cache_read_failed");
  }
  const respond = (payload: object, state: string, retry?: string) => {
    const headers = new Headers({ "Cache-Control": "private, no-store", "X-Spotify-Cache": state });
    if (retry) headers.set("Retry-After", retry);
    return Response.json(payload, { headers });
  };
  let previous: object | undefined;
  if (cached) {
    try {
      previous = JSON.parse(cached.payload) as object;
      if (cached.expires_at > now) return respond(previous, "HIT");
    } catch {
      previous = undefined;
    }
  }
  let payload: object;
  try {
    payload = await load();
  } catch (error) {
    if (error instanceof SpotifyConnectionRequired)
      return Response.json({ error: "Conecte o Spotify." }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
    if (previous && cached && now - cached.fetched_at <= SPOTIFY_CACHE_MAX_AGE && !(error instanceof ExternalServiceError && [401, 403, 404].includes(error.status ?? 0)))
      return respond(previous, "STALE", spotifyRetryHeader(error));
    if (error instanceof ExternalServiceError) {
      const status =
        error.status === 401 ? 401 :
        error.status === 403 ? 403 :
        error.status === 404 ? 404 :
        error.status === 429 ? 429 :
        error.category === "timeout" ? 504 : 502;
      const headers = new Headers({ "Cache-Control": "private, no-store" });
      if (status === 429 && error.retryAfter && /^\d{1,9}$/.test(error.retryAfter)) {
        headers.set("Retry-After", error.retryAfter);
      }
      console.warn("spotify.metadata_external_failure", {
        category: error.category,
        upstreamStatus: error.status,
      });
      return Response.json({ error: "Metadados do Spotify indisponíveis." }, { status, headers });
    }
    throw error;
  }
  try {
    const fetchedAt = Date.now();
    await env.DB.prepare(
      "INSERT INTO spotify_metadata_cache(cache_key,payload,fetched_at,expires_at) VALUES(?,?,?,?) ON CONFLICT(cache_key) DO UPDATE SET payload=excluded.payload,fetched_at=excluded.fetched_at,expires_at=excluded.expires_at",
    ).bind(cacheKey, JSON.stringify(payload), fetchedAt, fetchedAt + SPOTIFY_CACHE_TTL).run();
  } catch {
    console.warn("spotify.cache_write_failed");
  }
  return respond(payload, "MISS");
}

export async function spotifyTrackMetadata(
  env: IntegrationEnv,
  url: URL,
  fetcher: typeof fetch = fetch,
) {
  const id = url.searchParams.get("id") ?? "";
  if (!/^[A-Za-z0-9]{22}$/.test(id))
    return Response.json({ error: "Faixa inválida" }, { status: 400 });
  return cachedSpotifyMetadata(env, "track:" + id, async () => {
  const token = await spotifyAccess(env, fetcher);
  const track = z
    .object({
      id: z.string().regex(/^[A-Za-z0-9]{22}$/),
      name: z.string(),
      duration_ms: z.number().nonnegative(),
      explicit: z.boolean().optional(),
      artists: z.array(z.object({ id: z.string(), name: z.string() })),
      album: z.object({
        id: z.string(),
        name: z.string(),
        release_date: z.string().optional(),
      }),
      external_ids: z.object({ isrc: z.string().optional() }).optional(),
    })
    .parse(
      await externalJson(
        "https://api.spotify.com/v1/tracks/" + id,
        { headers: { Authorization: "Bearer " + token } },
        fetcher,
      ),
    );
  if (track.id !== id) throw Error("Spotify identity mismatch");
  return track;
  });
}


const playlistItemSchema = z.object({
  id: z.string().nullish(),
  name: z.string(),
  type: z.enum(["track", "episode"]).optional(),
  duration_ms: z.number().nonnegative().optional(),
  artists: z.array(z.object({ name: z.string() })).optional(),
});

const playlistPageSchema = z.object({
  items: z.array(z.object({
    item: z.unknown().optional(),
    track: z.unknown().optional(),
    is_local: z.boolean().optional(),
  }).nullable()).max(20),
  total: z.number().int().nonnegative(),
  next: z.string().nullable(),
});

export async function spotifyPlaylistItems(
  env: IntegrationEnv,
  url: URL,
  fetcher: typeof fetch = fetch,
) {
  const id = url.searchParams.get("id") ?? "";
  const rawOffset = url.searchParams.get("offset") ?? "0";
  const offset = Number(rawOffset);
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  if (!/^[A-Za-z0-9]{22}$/.test(id) || !/^\d{1,6}$/.test(rawOffset) || !Number.isSafeInteger(offset) || offset < 0 || offset > 100_000)
    return Response.json({ error: "Playlist inválida" }, { status: 400, headers });
  const started = Date.now();
  try {
    const token = await spotifyAccess(env, fetcher);
    const page = playlistPageSchema.parse(await externalJson(
      "https://api.spotify.com/v1/playlists/" + id + "/items?limit=20&offset=" + offset,
      { headers: { Authorization: "Bearer " + token } },
      fetcher,
    ));
    const items = page.items.map((entry) => {
      if (!entry) return null;
      const parsed = playlistItemSchema.safeParse(entry.item ?? entry.track);
      if (!parsed.success) return null;
      const itemId = parsed.data.id;
      return { ...parsed.data, id: !entry.is_local && itemId && /^[A-Za-z0-9]{22}$/.test(itemId) ? itemId : null };
    });
    if (page.next && (!items.length || offset + items.length > 100_000))
      throw Error("Invalid playlist cursor");
    const nextOffset = page.next ? offset + items.length : null;
    console.info("spotify.playlist.page", { status: 200, durationMs: Date.now() - started });
    return Response.json({ items, total: page.total, offset, nextOffset }, { headers });
  } catch (error) {
    const status = spotifyFailureStatus(error);
    console.warn("spotify.playlist.page", { status, durationMs: Date.now() - started });
    return spotifyFailure(error, "Itens da playlist indisponíveis.");
  }
}

const spotifyArtistSchema = z.object({
  id: z.string(),
  name: z.string(),
});

const spotifyAlbumTrackSchema = z.object({
  id: z.string(),
  name: z.string(),
  duration_ms: z.number().nonnegative(),
  track_number: z.number().int().positive(),
  disc_number: z.number().int().positive(),
  artists: z.array(spotifyArtistSchema),
});

export async function spotifyAlbumMetadata(
  env: IntegrationEnv,
  url: URL,
  fetcher: typeof fetch = fetch,
) {
  const id = url.searchParams.get("id") ?? "";
  if (!/^[A-Za-z0-9]{22}$/.test(id))
    return Response.json({ error: "Álbum inválido" }, { status: 400 });
  return cachedSpotifyMetadata(env, "album:" + id, async () => {
  const token = await spotifyAccess(env, fetcher);
  const headers = { Authorization: "Bearer " + token };
  const base = "https://api.spotify.com/v1/albums/" + id;
  const album = z.object({
    id: z.string(),
    name: z.string(),
    artists: z.array(spotifyArtistSchema),
    release_date: z.string(),
    album_type: z.string(),
    total_tracks: z.number().int().nonnegative(),
    label: z.string().optional(),
    images: z.array(z.object({ url: z.string().url() })),
  }).parse(await externalJson(base, { headers }, fetcher));
  if (album.id !== id) throw Error("Spotify identity mismatch");
  const tracks: z.infer<typeof spotifyAlbumTrackSchema>[] = [];
  for (let offset = 0; offset < Math.min(album.total_tracks, 1000); offset += 50) {
    const page = z.object({
      items: z.array(spotifyAlbumTrackSchema).max(50),
    }).parse(await externalJson(
      base + "/tracks?limit=50&offset=" + offset,
      { headers },
      fetcher,
    ));
    tracks.push(...page.items);
    if (page.items.length < 50) break;
  }
  return {
    ...album,
    tracks,
    complete: tracks.length === album.total_tracks,
  };
  });
}

export async function spotifyArtistMetadata(
  env: IntegrationEnv,
  url: URL,
  fetcher: typeof fetch = fetch,
) {
  const id = url.searchParams.get("id") ?? "";
  if (!/^[A-Za-z0-9]{22}$/.test(id))
    return Response.json({ error: "Artista inválido" }, { status: 400 });
  return cachedSpotifyMetadata(env, "artist:v2:" + id, async () => {
    const token = await spotifyAccess(env, fetcher);
    const headers = { Authorization: "Bearer " + token };
    const artist = z.object({
      id: z.string(),
      name: z.string(),
      genres: z.array(z.string()).optional(),
      images: z.array(z.object({ url: z.string().url() })),
    }).parse(await externalJson(
      "https://api.spotify.com/v1/artists/" + id,
      { headers },
      fetcher,
    ));
    if (artist.id !== id) throw Error("Spotify identity mismatch");
    const releaseSchema = z.object({
      id: z.string().regex(/^[A-Za-z0-9]{22}$/),
      name: z.string(),
      album_type: z.string(),
      release_date: z.string(),
      total_tracks: z.number().int().nonnegative(),
      images: z.array(z.object({ url: z.string().url() })),
    });
    const releases: z.infer<typeof releaseSchema>[] = [];
    let complete = false;
    for (let offset = 0; offset < 200; offset += 20) {
      const page = z.object({
        items: z.array(releaseSchema).max(20),
        total: z.number().int().nonnegative(),
      }).parse(await externalJson(
        "https://api.spotify.com/v1/artists/" + id +
          "/albums?include_groups=album,single,compilation&limit=20&offset=" + offset,
        { headers },
        fetcher,
      ));
      releases.push(...page.items);
      if (offset + page.items.length >= page.total) {
        complete = true;
        break;
      }
      if (page.items.length < 20) break;
    }
    return {
      ...artist,
      releases: [...new Map(releases.map((release) => [release.id, release])).values()],
      complete,
    };
  });
}

export async function spotifyEditorialMetadata(
  env: IntegrationEnv,
  url: URL,
  fetcher: typeof fetch = fetch,
) {
  const kind = url.searchParams.get("kind");
  const id = url.searchParams.get("id") ?? "";
  if ((kind !== "album" && kind !== "artist") || !/^[A-Za-z0-9]{22}$/.test(id))
    return Response.json({ error: "Mídia inválida" }, { status: 400 });
  return cachedSpotifyMetadata(env, "editorial:v1:" + kind + ":" + id, async () => {
    const config = await configuredEnv(env);
    if (!config.LASTFM_API_KEY) throw Error("Last.fm não configurado");
    const source = new URL("https://jardim.internal");
    source.searchParams.set("id", id);
    const response = kind === "album"
      ? await spotifyAlbumMetadata(env, source, fetcher)
      : await spotifyArtistMetadata(env, source, fetcher);
    const media = z.object({
      name: z.string(),
      artists: z.array(z.object({ name: z.string() })).optional(),
    }).parse(await response.json());
    const artist = kind === "artist" ? media.name : media.artists?.[0]?.name;
    if (!artist) throw Error("Artista indisponível");
    const query = new URLSearchParams({
      method: kind + ".getInfo",
      api_key: config.LASTFM_API_KEY,
      format: "json",
      artist,
      autocorrect: "0",
      lang: "pt",
    });
    if (kind === "album") query.set("album", media.name);
    const result = z.object({
      album: z.unknown().optional(),
      artist: z.unknown().optional(),
    }).parse(await externalJson("https://ws.audioscrobbler.com/2.0/?" + query, {}, fetcher));
    const info = z.object({
      name: z.string(),
      url: z.string().url(),
      artist: z.string().optional(),
      wiki: z.object({ summary: z.string().optional() }).optional(),
      bio: z.object({ summary: z.string().optional() }).optional(),
      tags: z.object({ tag: z.array(z.object({ name: z.string() })).optional() }).optional(),
    }).parse(result[kind]);
    const normalize = (value: string) => value.normalize("NFKC").trim().toLowerCase();
    if (normalize(info.name) !== normalize(media.name) ||
        (kind === "album" && (!info.artist || normalize(info.artist) !== normalize(artist))))
      throw Error("Last.fm identity mismatch");
    const summary = (info.wiki?.summary ?? info.bio?.summary ?? "")
      .replace(/<[^>]*>/g, "").trim().slice(0, 4000);
    return {
      source: "Last.fm",
      url: info.url,
      summary,
      tags: [...new Set(info.tags?.tag?.map((tag) => tag.name) ?? [])].slice(0, 20),
    };
  });
}

export async function spotifyCulturalMetadata(env: IntegrationEnv, url: URL, fetcher: typeof fetch = fetch) {
  const kind = url.searchParams.get("kind");
  const id = url.searchParams.get("id") ?? "";
  if ((kind !== "album" && kind !== "artist") || !/^[A-Za-z0-9]{22}$/.test(id))
    return Response.json({ error: "Mídia inválida" }, { status: 400 });
  return cachedSpotifyMetadata(env, "cultural:v3:" + kind + ":" + id, async () => {
    const source = new URL("https://jardim.internal");
    source.searchParams.set("id", id);
    const response = kind === "album"
      ? await spotifyAlbumMetadata(env, source, fetcher)
      : await spotifyArtistMetadata(env, source, fetcher);
    const media = z.object({
      name: z.string(),
      artists: z.array(z.object({ name: z.string() })).optional(),
    }).parse(await response.json());
    const normalize = (value: string) => value.normalize("NFKC").trim().toLowerCase();
    const escape = (value: string) => value.replace(/[^\p{L}\p{N}\s]/gu, " ").trim();
    const artist = media.artists?.[0]?.name;
    if (kind === "album" && !artist) throw Error("Artista indisponível");
    const entity = kind === "album" ? "release-group" : "artist";
    const search = kind === "album"
      ? 'releasegroup:"' + escape(media.name) + '" AND artist:"' + escape(artist!) + '"'
      : 'artist:"' + escape(media.name) + '"';
    const headers = { "User-Agent": "JardimResonance/1.0 (https://jardim.migos.club)", Accept: "application/json" };
    const raw = await externalJson("https://musicbrainz.org/ws/2/" + entity + "?" + new URLSearchParams({ query: search, fmt: "json", limit: "10" }), { headers }, fetcher);
    const candidate = z.object({
      id: z.string().uuid(),
      name: z.string().optional(),
      title: z.string().optional(),
      disambiguation: z.string().optional(),
      "artist-credit": z.array(z.object({ name: z.string() })).optional(),
      "first-release-date": z.string().optional(),
    });
    const result = z.record(z.string(), z.unknown()).parse(raw);
    const matches = z.array(candidate).parse(result[entity + "s"] ?? []).filter((item) =>
      normalize(item.name ?? item.title ?? "") === normalize(media.name) &&
      (kind === "artist" || item["artist-credit"]?.some((credit) => normalize(credit.name) === normalize(artist!))));
    if (matches.length !== 1) return { source: "MusicBrainz", status: "unresolved", candidates: matches.length };
    const match = matches[0]!;
    const detail = z.object({
      relations: z.array(z.object({
        type: z.string(),
        url: z.object({ resource: z.string().url() }).optional(),
      })).optional(),
    }).parse(await externalJson("https://musicbrainz.org/ws/2/" + entity + "/" + match.id + "?inc=url-rels&fmt=json", { headers }, fetcher));
    const wikipedia = detail.relations?.find((relation) => {
      if (relation.type !== "wikipedia" || !relation.url) return false;
      const target = new URL(relation.url.resource);
      return target.protocol === "https:" && /^(pt|en)\.wikipedia\.org$/.test(target.hostname) && target.pathname.startsWith("/wiki/");
    })?.url?.resource;
    let editions: { id: string; title: string; date?: string; country?: string; status?: string }[] | undefined;
    if (kind === "album") {
      try {
        const releases = z.object({
          releases: z.array(z.object({
            id: z.string().uuid(), title: z.string(),
            date: z.string().optional(), country: z.string().optional(),
            status: z.string().optional(),
          })),
        }).parse(await externalJson(
          "https://musicbrainz.org/ws/2/release?" + new URLSearchParams({
            "release-group": match.id, fmt: "json", limit: "50",
          }), { headers }, fetcher));
        editions = releases.releases;
      } catch {
        // Preserve identity if edition lookup fails.
      }
    }
    let encyclopedia: { title: string; extract: string; url: string; language: string } | undefined;
    if (wikipedia) {
      try {
        const target = new URL(wikipedia);
        const title = decodeURIComponent(target.pathname.slice(6));
        const query = new URLSearchParams({
          action: "query", prop: "extracts", exintro: "1", explaintext: "1",
          titles: title, format: "json", formatversion: "2", redirects: "1",
        });
        const wiki = z.object({
          query: z.object({ pages: z.array(z.object({
            title: z.string(), extract: z.string().optional(), missing: z.boolean().optional(),
          })) }),
        }).parse(await externalJson(target.origin + "/w/api.php?" + query, { headers }, fetcher));
        const page = wiki.query.pages[0];
        if (page && !page.missing && page.extract) encyclopedia = {
          title: page.title, extract: page.extract.slice(0, 5000),
          url: target.origin + "/wiki/" + encodeURIComponent(page.title.replace(/ /g, "_")),
          language: target.hostname.split(".")[0]!,
        };
      } catch {
        // Encyclopedia failure must not discard the resolved identity.
      }
    }
    return {
      source: "MusicBrainz",
      status: "matched",
      encyclopedia,
      editions,
      url: "https://musicbrainz.org/" + entity + "/" + match.id,
      name: match.name ?? match.title,
      disambiguation: match.disambiguation,
      firstReleaseDate: match["first-release-date"],
      wikipedia,
    };
  });
}

export async function spotifyVideoDiscovery(env: IntegrationEnv, url: URL, fetcher: typeof fetch = fetch) {
  const kind = url.searchParams.get("kind");
  const id = url.searchParams.get("id") ?? "";
  if ((kind !== "track" && kind !== "album") || !/^[A-Za-z0-9]{22}$/.test(id))
    return Response.json({ error: "Mídia inválida" }, { status: 400 });
  if (!env.YOUTUBE_API_KEY)
    return Response.json({ error: "YouTube não configurado" }, { status: 503 });
  return cachedSpotifyMetadata(env, "youtube:v1:" + kind + ":" + id, async () => {
    const source = new URL("https://jardim.internal");
    source.searchParams.set("id", id);
    const response = kind === "track"
      ? await spotifyTrackMetadata(env, source, fetcher)
      : await spotifyAlbumMetadata(env, source, fetcher);
    const media = z.object({ name: z.string(), artists: z.array(z.object({ name: z.string() })) }).parse(await response.json());
    const params = new URLSearchParams({
      part: "snippet", type: "video", videoEmbeddable: "true",
      maxResults: "12", q: [media.artists.map((artist) => artist.name).join(" "), media.name, kind === "track" ? "official music video" : "official album"].join(" ").slice(0, 300),
      key: env.YOUTUBE_API_KEY!,
    });
    const result = z.object({ items: z.array(z.object({
      id: z.object({ videoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/) }),
      snippet: z.object({ title: z.string(), channelTitle: z.string(), publishedAt: z.string() }),
    })).max(12) }).parse(await externalJson("https://www.googleapis.com/youtube/v3/search?" + params, {}, fetcher));
    return { source: "YouTube", videos: [...new Map(result.items.map((item) => [item.id.videoId, {
      id: item.id.videoId, title: item.snippet.title, channel: item.snippet.channelTitle,
      publishedAt: item.snippet.publishedAt,
    }])).values()] };
  });
}
