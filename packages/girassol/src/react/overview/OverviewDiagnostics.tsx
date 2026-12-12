export function OverviewDiagnostics({
  events,
}: {
  events: Record<string, unknown>[];
}) {
  return (
    <div className="max-h-96 overflow-auto space-y-2">
      {events.map((event, i) => {
        const { level, code, message } = normalizeDiagnostic(event);
        const original = originalDiagnosticText(event, message);
        return (
          <article
            key={i}
            className="rounded-md border border-border p-2 text-xs space-y-1"
          >
            <div className="flex flex-wrap gap-2">
              <span
                className={
                  level === "error"
                    ? "text-red-500"
                    : level === "warning"
                      ? "text-amber-500"
                      : "text-muted-foreground"
                }
              >
                {level}
              </span>
              {typeof code === "string" && <code>{code}</code>}
              {typeof event.diagnosticOccurrence === "number" &&
                event.diagnosticOccurrence > 1 && (
                  <span className="text-muted-foreground">
                    ×{event.diagnosticOccurrence}
                  </span>
                )}
            </div>
            <div className="whitespace-pre-wrap break-words text-foreground">
              {String(message)}
            </div>
            {original !== null && (
              <details>
                <summary className="cursor-pointer text-muted-foreground">
                  Saída original
                </summary>
                <pre className="whitespace-pre-wrap break-all">{original}</pre>
              </details>
            )}
          </article>
        );
      })}
    </div>
  );
}

function diagnosticRecord(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
}

function normalizeDiagnostic(event: Record<string, unknown>) {
  const raw = event.diagnostic;
  const d = diagnosticRecord(raw);
  const level = String(event.level ?? d.level ?? d.Level ?? "info");
  const code = d.code ?? d.Code;
  const message = d.message ?? d.Message ?? event.text ?? "Diagnóstico";

  return { level, code, message };
}

function originalDiagnosticText(
  event: Record<string, unknown>,
  message: unknown,
): string | null {
  const text = event.text;
  return typeof text === "string" && text.trim() !== String(message).trim()
    ? text
    : null;
}
