import { measureAsync } from "./editor-performance";
import type { Diagnostic } from "@codemirror/lint";

type Operation = "diagnostics" | "format" | "render";
type Result = string | Diagnostic[];
export type MarkdownRequest = {
  id: number;
  operation: Operation;
  source: string;
};
export type MarkdownResponse =
  | { id: number; result: Result }
  | { id: number; error: string };

let worker: Worker | undefined;
let sequence = 0;
const pending = new Map<
  number,
  {
    resolve: (value: Result) => void;
    reject: (error: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  }
>();

function resetWorker(error: Error) {
  worker?.terminate();
  worker = undefined;
  for (const request of pending.values()) {
    clearTimeout(request.timer);
    request.reject(error);
  }
  pending.clear();
}

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL("./markdown.worker.ts", import.meta.url), {
    type: "module",
  });
  worker.onmessage = (event: MessageEvent<MarkdownResponse>) => {
    const response = event.data;
    const request = pending.get(response.id);
    if (!request) return;
    pending.delete(response.id);
    clearTimeout(request.timer);
    if ("error" in response) request.reject(new Error(response.error));
    else request.resolve(response.result);
  };
  worker.onerror = () => resetWorker(new Error("Markdown worker failed"));
  worker.onmessageerror = () =>
    resetWorker(new Error("Markdown worker message failed"));
  return worker;
}

async function request(operation: Operation, source: string): Promise<Result> {
  try {
    const instance = getWorker();
    return await new Promise<Result>((resolve, reject) => {
      const id = ++sequence;
      const timer = setTimeout(
        () => resetWorker(new Error("Markdown worker timeout")),
        15000,
      );
      pending.set(id, { resolve, reject, timer });
      try {
        instance.postMessage({
          id,
          operation,
          source,
        } satisfies MarkdownRequest);
      } catch (error) {
        clearTimeout(timer);
        pending.delete(id);
        reject(error);
      }
    });
  } catch {
    // Keep editing available on browsers where module workers cannot start.
    const engine = await import("./markdown-engine");
    if (operation === "diagnostics") return engine.markdownDiagnostics(source);
    if (operation === "format") return engine.formatMarkdown(source);
    return engine.renderMarkdown(source);
  }
}

export async function diagnoseInWorker(source: string): Promise<Diagnostic[]> {
  return (await measureAsync("markdown.diagnostics", () =>
    request("diagnostics", source),
  )) as Diagnostic[];
}

export async function renderInWorker(source: string): Promise<string> {
  return (await measureAsync("markdown.render", () =>
    request("render", source),
  )) as string;
}

export async function formatInWorker(source: string): Promise<string> {
  return (await measureAsync("markdown.format", () =>
    request("format", source),
  )) as string;
}
