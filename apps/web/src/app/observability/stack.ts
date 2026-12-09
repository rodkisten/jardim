type SafeFrame = { filename: string; lineno: number; colno: number; in_app: true };

// Retain only compiled first-party asset filenames and numeric positions.
export function safeStackFrames(error: unknown, origin: string): SafeFrame[] {
  if (!(error instanceof Error) || typeof error.stack !== 'string') return [];
  const frames: SafeFrame[] = [];
  for (const line of error.stack.split('\n').slice(1, 40)) {
    const match = /(https?:\/\/[^\s()]+):(\d+):(\d+)\)?\s*$/.exec(line);
    if (!match) continue;
    try {
      const url = new URL(match[1]!);
      if (url.origin !== origin || !/^\/assets\/[a-zA-Z0-9_.-]+\.js$/.test(url.pathname)) continue;
      frames.push({
        filename: url.pathname,
        lineno: Number(match[2]),
        colno: Number(match[3]),
        in_app: true,
      });
    } catch {
      // Ignore malformed or external frames.
    }
  }
  return frames.slice(0, 12).reverse();
}
