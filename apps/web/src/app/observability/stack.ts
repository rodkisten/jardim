type SafeFrame = {
  filename: string;
  abs_path: string;
  function: string;
  lineno: number;
  colno?: number;
  in_app: true;
};

const ASSET_PATH_RE = /^\/assets\/[a-zA-Z0-9_./-]+\.js$/;
const FRAME_URL_RE = /(https?:\/\/[^\s)@]+?):(\d+)(?::(\d+))?\)?\s*$/;
const FN_NAME_RE = /^\s*(?:at\s+)?([a-zA-Z0-9_.$<>-]+)\s*(?:\(|@)/;

export function safeStackFrames(error: unknown, origin: string): SafeFrame[] {
  if (!(error instanceof Error) || typeof error.stack !== "string") return [];

  const frames: SafeFrame[] = [];

  // Não use slice(1): Safari/Firefox começam o stack trace na linha 0.
  for (const line of error.stack.split("\n").slice(0, 40)) {
    const match = FRAME_URL_RE.exec(line);
    if (!match) continue;

    try {
      const url = new URL(match[1]!);
      if (url.origin !== origin || !ASSET_PATH_RE.test(url.pathname)) continue;

      const lineno = Number(match[2]);
      const colno = match[3] ? Number(match[3]) : undefined;
      if (!Number.isFinite(lineno)) continue;

      const fnMatch = FN_NAME_RE.exec(line);
      const fnName = fnMatch?.[1]?.slice(0, 60) || "?";

      frames.push({
        // Preserve the exact generated asset URL for SDK debug-ID lookup.
        // The origin and static asset pathname have already been allowlisted.
        filename: `${url.origin}${url.pathname}`,
        abs_path: `${url.origin}${url.pathname}`,
        function: fnName,
        lineno,
        ...(colno !== undefined && Number.isFinite(colno) ? { colno } : {}),
        in_app: true,
      });
    } catch {
      // Ignora URLs malformadas
    }
  }

  // Sentry espera frames do mais antigo (base) para o mais recente (topo)
  return frames.slice(0, 12).reverse();
}
