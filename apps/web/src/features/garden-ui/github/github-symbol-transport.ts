import type { SymbolRequest, SymbolResponse } from "./github-symbol-protocol";

import { recordSymbolMetric } from "./github-symbol-metrics.ts";
import { symbolPolicy } from "./github-symbol-policy.ts";

function createSymbolWorker(): Worker {
  return new Worker(new URL("./github-symbol.worker.ts", import.meta.url), {
    type: "module",
  });
}

function isSymbolResponse(value: unknown): value is SymbolResponse {
  if (!value || typeof value !== "object") return false;
  if (!("id" in value) || typeof value.id !== "number") return false;
  if (!("status" in value)) return false;

  if (value.status === "error") {
    return "message" in value && typeof value.message === "string";
  }

  return (
    value.status === "ok" &&
    "symbols" in value &&
    Array.isArray(value.symbols) &&
    "durationMs" in value &&
    typeof value.durationMs === "number" &&
    Number.isFinite(value.durationMs) &&
    value.durationMs >= 0
  );
}

interface Pending {
  resolve: (response: SymbolResponse) => void;
  reject: (error: Error) => void;
  timeout: ReturnType<typeof setTimeout>;
}

export class SymbolTransport {
  private worker: Worker | undefined;

  private readonly createWorker: () => Worker;

  constructor(createWorker = createSymbolWorker) {
    this.createWorker = createWorker;
  }
  private nextId = 0;
  private idle: ReturnType<typeof setTimeout> | undefined;
  private readonly pending = new Map<number, Pending>();

  private clearIdle(): void {
    if (this.idle === undefined) return;

    clearTimeout(this.idle);
    this.idle = undefined;
  }

  private scheduleIdle(): void {
    this.clearIdle();

    if (this.pending.size > 0) return;

    this.idle = setTimeout(() => this.dispose(), symbolPolicy.idleMs);
  }

  private receive(response: SymbolResponse): void {
    const pending = this.pending.get(response.id);

    if (!pending) return;

    clearTimeout(pending.timeout);
    this.pending.delete(response.id);
    pending.resolve(response);
    this.scheduleIdle();
  }

  private getWorker(): Worker {
    if (this.worker) return this.worker;

    const worker = this.createWorker();

    worker.onmessage = (event: MessageEvent<SymbolResponse>) => {
      if (this.worker !== worker) return;

      if (!isSymbolResponse(event.data)) {
        this.dispose("Resposta inválida do Worker.");
        return;
      }

      this.receive(event.data);
    };

    worker.onerror = () => {
      if (this.worker === worker) {
        this.dispose("Falha ao inicializar o Oxc WASM.");
      }
    };

    worker.onmessageerror = () => {
      if (this.worker === worker) {
        this.dispose("Resposta inválida do Worker.");
      }
    };

    this.worker = worker;
    recordSymbolMetric("workerStarts");

    return worker;
  }

  request(filename: string, contents: string): Promise<SymbolResponse> {
    if (this.pending.size >= symbolPolicy.maxPending) {
      return Promise.reject(new Error("Fila de símbolos ocupada."));
    }

    this.clearIdle();

    return new Promise((resolve, reject) => {
      const worker = this.getWorker();
      const id = ++this.nextId;

      const timeout = setTimeout(() => {
        this.dispose("Tempo limite da análise de símbolos.");
      }, symbolPolicy.timeoutMs);

      this.pending.set(id, { resolve, reject, timeout });

      const request: SymbolRequest = { id, filename, contents };

      try {
        worker.postMessage(request);
      } catch {
        this.dispose("Falha ao enviar arquivo ao Worker.");
      }
    });
  }

  dispose(message = "Análise de símbolos encerrada."): void {
    this.clearIdle();

    if (this.worker) {
      this.worker.terminate();
      this.worker = undefined;
      recordSymbolMetric("workerStops");
    }

    for (const pending of this.pending.values()) {
      clearTimeout(pending.timeout);
      pending.reject(new Error(message));
    }

    this.pending.clear();
  }
}
