import {
  formatMarkdown,
  markdownDiagnostics,
  renderMarkdown,
} from "./markdown-engine";
import type {
  MarkdownRequest,
  MarkdownResponse,
} from "./markdown-worker-client";

self.addEventListener("message", (event: MessageEvent<MarkdownRequest>) => {
  const { id, operation, source } = event.data;
  let response: MarkdownResponse;
  try {
    const result =
      operation === "diagnostics"
        ? markdownDiagnostics(source)
        : operation === "format"
          ? formatMarkdown(source)
          : renderMarkdown(source);
    response = { id, result };
  } catch (error) {
    response = {
      id,
      error: error instanceof Error ? error.message : String(error),
    };
  }
  self.postMessage(response);
});
