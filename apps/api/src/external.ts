export class ExternalServiceError extends Error {
  constructor(
    public readonly category: "http" | "timeout" | "network",
    public readonly status?: number,
    public readonly retryAfter?: string,
  ) {
    super(status ? `Serviço externo indisponível (${status}).` : `Falha externa: ${category}.`);
    this.name = "ExternalServiceError";
  }
}

/** Bound third-party responses and their full download lifetime. Never log tokens or private payloads. */
export async function externalJson(
  url: string,
  init: RequestInit = {},
  fetcher: typeof fetch = fetch,
) {
  const { bytes } = await fetchBoundedBytes(url, {
    init,
    fetcher,
    maxBytes: 512 * 1024,
    timeoutMs: 10000,
    truncate: false,
  });

  return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
}

interface BoundedFetchOptions {
  init?: RequestInit;
  fetcher?: typeof fetch;
  maxBytes: number;
  timeoutMs: number;
  truncate?: boolean;
}

export async function fetchBoundedBytes(
  url: string,
  options: BoundedFetchOptions,
): Promise<{ response: Response; bytes: Uint8Array }> {
  const {
    init = {},
    fetcher = fetch,
    maxBytes,
    timeoutMs,
    truncate = false,
  } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetcher(url, { ...init, signal: controller.signal }).catch(() => {
      throw new ExternalServiceError(controller.signal.aborted ? "timeout" : "network");
    });
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      throw new ExternalServiceError("http", response.status, response.headers.get("retry-after") ?? undefined);
    }

    if (!truncate) {
      const contentLength = Number(response.headers.get("content-length") ?? 0);
      if (contentLength > maxBytes) {
        await response.body?.cancel().catch(() => undefined);
        throw Error("Resposta externa muito grande.");
      }
    }

    const reader = response.body?.getReader();
    if (!reader) throw Error("Resposta vazia.");

    let size = 0;
    const chunks: Uint8Array[] = [];

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      if (size + value.length > maxBytes) {
        if (truncate) {
          const remaining = maxBytes - size;
          if (remaining > 0) {
            chunks.push(value.subarray(0, remaining));
            size += remaining;
          }
          await reader.cancel().catch(() => undefined);
          break;
        }
        await reader.cancel().catch(() => undefined);
        throw Error("Resposta externa muito grande.");
      }

      size += value.length;
      chunks.push(value);
    }

    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }

    return { response, bytes };
  } catch (error) {
    if (controller.signal.aborted) throw new ExternalServiceError("timeout");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

