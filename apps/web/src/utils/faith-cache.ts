import Dexie, { type Table } from 'dexie';
import type { FaithData } from './faith';
class FaithDB extends Dexie {
  days!: Table<FaithData, string>;
  images!: Table<{ key: string; blob: Blob }, string>;
  constructor() {
    super('jardim-faith');
    this.version(1).stores({ days: 'date' });
    this.version(2).stores({ days: 'date', images: 'key' });
  }
}
const db = new FaithDB();

export async function getSaintArtwork(date: string, index: number, original: string, signal: AbortSignal) {
  const cached = await db.images.get(original).catch(() => undefined);
  if (cached) return cached.blob;
  const query = new URLSearchParams({ date, index: String(index) });
  const response = await fetch('/faith/saints/image?' + query, { signal, credentials: 'same-origin' });
  if (!response.ok || !/^image\/(jpeg|png|webp|gif)$/.test(response.headers.get('content-type') ?? ''))
    throw Error('Imagem indisponível');
  const blob = await response.blob();
  if (blob.size > 8 * 1024 * 1024) throw Error('Imagem muito grande');
  await db.images.put({ key: original, blob }).catch(() => undefined);
  return blob;
}
export async function getFaith(date: string, signal: AbortSignal): Promise<FaithData> {
  const cached = await db.days.get(date).catch(() => undefined);
  if (!navigator.onLine && cached) return cached;
  try {
    const r = await fetch('/faith/' + encodeURIComponent(date), {
      signal,
      credentials: 'same-origin',
    });
    if (!r.ok || !r.headers.get('content-type')?.includes('application/json'))
      throw Error('Liturgia indisponível');
    const data = (await r.json()) as FaithData;
    if (data.date !== date || !data.readings || !data.rosary || !data.calendar || !data.saints)
      throw Error('Liturgia inválida');
    if (data.readings.status === 'available' || data.saints.status === 'available') {
      if (cached && data.readings.status !== 'available') data.readings = cached.readings;
      if (cached && data.saints.status !== 'available') data.saints = cached.saints;
      await db.days.put(data).catch(() => undefined);
      return data;
    }
    return cached ?? data;
  } catch (error) {
    if (cached && !signal.aborted) return cached;
    throw error;
  }
}
