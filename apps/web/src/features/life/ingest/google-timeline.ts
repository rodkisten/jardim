// Bounded streaming JSON reader. No whole-file JSON.parse or retained raw export.
const MAX_VALUE = 2 * 1024 * 1024;
const SLICE = 256 * 1024;
type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj => v !== null && typeof v === "object" && !Array.isArray(v) ? v as Obj : {};
const array = (v: unknown): unknown[] => Array.isArray(v) ? v : [];
const string = (v: unknown) => typeof v === "string" ? v : undefined;
const numeric = (v: unknown) => typeof v === "number" && Number.isFinite(v) ? v : undefined;
export type Geo = {kind: "point" | "visit" | "movement"; provenance: "observed" | "provider_inferred" | "unknown"; lat: number; lon: number; at: string; end?: string; offset?: string; accuracy?: number; altitude?: number; speed?: number; activity?: string; originalId?: string};
export type Parsed = {format: string; items: (Geo | null)[]};

async function* tokens(file: Blob, signal: AbortSignal, progress: (n: number) => void) {
  const decoder = new TextDecoder("utf-8", {fatal: true});
  let word = "", quoted = false, escaped = false;
  for (let offset = 0; offset < file.size; offset += SLICE) {
    signal.throwIfAborted();
    const end = Math.min(offset + SLICE, file.size);
    const chunk = decoder.decode(await file.slice(offset, end).arrayBuffer(), {stream: end !== file.size});
    for (const ch of chunk) {
      if (quoted) {
        word += ch;
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === '"') { quoted = false; yield word; word = ""; }
      } else if (ch === '"') {
        if (word) { yield word; word = ""; }
        quoted = true; word = ch;
      } else if (/[\s{}\[\],:]/.test(ch)) {
        if (word) { yield word; word = ""; }
        if (!/\s/.test(ch)) yield ch;
      } else word += ch;
      if (word.length > MAX_VALUE) throw new Error("Token JSON acima do limite");
    }
    progress(end);
  }
  if (quoted) throw new Error("JSON truncado");
  if (word) yield word;
}

async function value(first: string, input: AsyncIterator<string>): Promise<unknown> {
  let raw = first;
  const stack: string[] = [];
  if (first === "{" || first === "[") stack.push(first === "{" ? "}" : "]");
  while (stack.length) {
    const next = await input.next();
    if (next.done) throw new Error("JSON truncado");
    const t = next.value;
    raw += " " + t;
    if (t === "{" || t === "[") stack.push(t === "{" ? "}" : "]");
    else if (t === "}" || t === "]") { if (stack.pop() !== t) throw new Error("JSON inválido"); }
    if (stack.length > 64 || raw.length > MAX_VALUE) throw new Error("Registro JSON acima do limite");
  }
  return JSON.parse(raw) as unknown;
}
const keys = new Set(["locations", "timelineObjects", "semanticSegments", "records", "segments"]);
async function* values(input: AsyncIterator<string>) {
  let next = await input.next();
  if (next.value === "]") return;
  while (!next.done) {
    yield await value(next.value, input);
    const sep = await input.next();
    if (sep.value === "]") return;
    if (sep.value !== ",") throw new Error("Array JSON inválido");
    next = await input.next();
  }
  throw new Error("JSON truncado");
}

export async function* timeline(file: Blob, signal: AbortSignal, progress: (n: number) => void = () => {}) {
  const input = tokens(file, signal, progress);
  try {
    const root = await input.next();
    if (root.value === "[") {
      for await (const row of values(input)) yield {format: "Google Timeline (array)", items: normalize(row)} satisfies Parsed;
    } else if (root.value === "{") {
      let key = await input.next();
      let found = false;
      while (!key.done && key.value !== "}") {
        const name: unknown = JSON.parse(key.value);
        if (typeof name !== "string" || (await input.next()).value !== ":") throw new Error("Objeto JSON inválido");
        const first = await input.next();
        if (first.done) throw new Error("JSON truncado");
        if (keys.has(name) && first.value === "[") {
          found = true;
          for await (const row of values(input)) yield {format: "Google Maps · " + name, items: normalize(row)} satisfies Parsed;
        } else await value(first.value, input);
        const sep = await input.next();
        if (sep.value === "}") break;
        if (sep.value !== ",") throw new Error("Objeto JSON inválido");
        key = await input.next();
        if (key.done || key.value === "}") throw new Error("Objeto JSON truncado");
      }
      if (!found) throw new Error("Formato Google Maps não reconhecido");
    } else throw new Error("Selecione um JSON de histórico geográfico");
    if (!(await input.next()).done) throw new Error("Conteúdo após o JSON");
  } finally { await input.return(undefined); }
}

function coords(v: unknown): {lat: number; lon: number} | undefined {
  const o = obj(v);
  if (o.latLng && typeof o.latLng === "object") return coords(o.latLng);
  if (o.point && typeof o.point === "object") return coords(o.point);
  const latE7 = numeric(o.latitudeE7), lonE7 = numeric(o.longitudeE7);
  let lat = latE7 === undefined ? numeric(o.latitude ?? o.lat) : latE7 / 1e7;
  let lon = lonE7 === undefined ? numeric(o.longitude ?? o.lng ?? o.lon) : lonE7 / 1e7;
  const str = string(v) ?? string(o.latLng ?? o.point ?? o.geo);
  if (str) {
    const match = str.match(/^\s*(?:geo:)?\s*(-?\d+(?:\.\d+)?)\s*°?\s*,\s*(-?\d+(?:\.\d+)?)\s*°?\s*$/);
    if (match) { lat = Number(match[1]); lon = Number(match[2]); }
  }
  return lat !== undefined && lon !== undefined && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? {lat, lon} : undefined;
}
function date(v: unknown): string | undefined {
  const raw = typeof v === "string" && /^\d{11,16}$/.test(v) ? Number(v) : v;
  if (typeof raw !== "string" && typeof raw !== "number") return undefined;
  if (typeof raw === "string" && !/(?:Z|[+-]\d{2}:\d{2})$/i.test(raw)) return undefined;
  const d = new Date(raw);
  return Number.isFinite(d.getTime()) && d.getUTCFullYear() >= 1900 && d.getUTCFullYear() <= 2200 ? d.toISOString() : undefined;
}
function duration(o: Obj) {
  const d = obj(o.duration);
  return {start: o.startTime ?? o.startTimestamp ?? d.startTimestamp ?? d.startTimestampMs, end: o.endTime ?? o.endTimestamp ?? d.endTimestamp ?? d.endTimestampMs};
}
function make(kind: Geo["kind"], provenance: Geo["provenance"], location: unknown, time: unknown, endTime: unknown, original: Obj, activity?: string): Geo | null {
  const p = coords(location), at = date(time), end = date(endTime);
  if (!p || !at || endTime !== undefined && (!end || end < at)) return null;
  const accuracy = numeric(original.accuracy ?? original.accuracyMeters);
  const speed = numeric(original.velocity ?? original.speed);
  const altitude = numeric(original.altitude ?? original.altitudeMeters);
  const offset = string(time)?.match(/(Z|[+-]\d{2}:\d{2})$/i)?.[0] ?? (typeof original.startTimeTimezoneUtcOffsetMinutes === "number" ? String(original.startTimeTimezoneUtcOffsetMinutes) : undefined);
  return {kind, provenance, ...p, at, ...(end ? {end} : {}), ...(offset ? {offset} : {}), ...(accuracy !== undefined && accuracy >= 0 ? {accuracy} : {}), ...(speed !== undefined && speed >= 0 ? {speed} : {}), ...(altitude !== undefined ? {altitude} : {}),
    ...(activity ? {activity: activity.slice(0,100)} : {}), ...(string(original.placeId ?? original.id) ? {originalId: string(original.placeId ?? original.id)?.slice(0,256)} : {})};
}
export function normalize(row: unknown): (Geo | null)[] {
  const o = obj(row), result: (Geo | null)[] = [];
  const segment = obj(o.activitySegment ?? o.activity);
  const visit = obj(o.placeVisit ?? o.visit);
  const times = duration(o);
  if (Object.keys(visit).length) {
    const t = duration(visit);
    const candidate = obj(visit.topCandidate);
    const location = visit.location ?? candidate.placeLocation ?? candidate.location;
    result.push(make("visit","provider_inferred",location,t.start ?? times.start,t.end ?? times.end,{...o,...visit, ...obj(location), placeId: candidate.placeId ?? obj(location).placeId}));
  }
  if (Object.keys(segment).length) {
    const t = duration(segment);
    const activity = string(segment.activityType ?? obj(segment.topCandidate).type);
    result.push(make("movement","provider_inferred",segment.startLocation ?? segment.start,t.start ?? times.start,t.end ?? times.end,segment,activity));
    const end = segment.endLocation ?? segment.end;
    if (end !== undefined) result.push(make("point","provider_inferred",end,t.end ?? times.end,undefined,segment,activity));
    const path = array(obj(segment.simplifiedRawPath).points ?? obj(segment.waypointPath).waypoints);
    for (const raw of path) {
      const point = obj(raw);
      result.push(make("point","provider_inferred",point,point.timestamp ?? point.timestampMs ?? point.time,undefined,point));
    }
  }
  const path = array(o.timelinePath ?? o.path);
  for (const raw of path) {
    const point = obj(raw);
    const mins = typeof point.durationMinutesOffsetFromStartTime === "string" ? Number(point.durationMinutesOffsetFromStartTime) : numeric(point.durationMinutesOffsetFromStartTime);
    const start = date(times.start);
    const derived = mins !== undefined && Number.isFinite(mins) && start ? Date.parse(start) + mins * 60000 : undefined;
    result.push(make("point","provider_inferred",point.point ?? point.location ?? point,point.time ?? point.timestamp ?? point.timestampMs ?? derived,undefined,point));
  }
  if (!result.length) result.push(make("point","observed",o.location ?? o,o.timestamp ?? o.timestampMs ?? o.time ?? o.timestampMillis,undefined,o));
  return result;
}

export async function fingerprintFile(file: Blob, signal: AbortSignal, progress: (n: number) => void) {
  // Domain-separated hash of ordered SHA-256 chunks; bounded reads, stable across sessions.
  let chain: Uint8Array<ArrayBuffer> = new TextEncoder().encode("life-google-json-v1:"+file.size);
  const hex = (buffer: ArrayBuffer) => Array.from(new Uint8Array(buffer), b => b.toString(16).padStart(2,"0")).join("");
  for (let pos=0; pos<file.size; pos+=1024*1024) {
    signal.throwIfAborted();
    const end = Math.min(file.size,pos+1024*1024);
    const digest = new Uint8Array(await crypto.subtle.digest("SHA-256",await file.slice(pos,end).arrayBuffer()));
    const combined = new Uint8Array(chain.length+digest.length);
    combined.set(chain); combined.set(digest,chain.length);
    chain = new Uint8Array(await crypto.subtle.digest("SHA-256",combined));
    progress(end);
  }
  return hex(await crypto.subtle.digest("SHA-256",chain));
}
