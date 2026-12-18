export type ReadingUnit = {
  id: number
  reference: string
  ordinal: number
  body: string
}
export type ReadingStats = { total: number; lastOrdinal: number }
export type ReadingFetch = (
  path: string,
  init: RequestInit,
) => Promise<Response>

export async function fetchReadingUnits(
  edition: string,
  after: number,
  signal?: AbortSignal,
  request: ReadingFetch = fetch,
): Promise<ReadingUnit[]> {
  const response = await request(
    "/faith/scriptorium/units?" +
      new URLSearchParams({ edition, after: String(after) }),
    { signal, credentials: "same-origin" },
  )
  if (!response.ok) throw new Error("Leitura indisponível")
  return (await response.json()).items
}

export async function fetchReadingStats(
  edition: string,
  signal?: AbortSignal,
  request: ReadingFetch = fetch,
): Promise<ReadingStats> {
  const response = await request(
    "/faith/scriptorium/stats?" + new URLSearchParams({ edition }),
    { signal, credentials: "same-origin" },
  )
  if (!response.ok) throw new Error("Progresso indisponível")
  return response.json()
}
