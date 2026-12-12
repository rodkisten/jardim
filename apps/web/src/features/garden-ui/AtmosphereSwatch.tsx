import { themeStyle, type themeSchema } from "./theme-tokens";
import type { z } from "zod";

export function AtmosphereSwatch({
  theme,
}: {
  theme: z.infer<typeof themeSchema>;
}) {
  return (
    <div
      aria-hidden="true"
      className="garden-theme-scope w-full"
      style={themeStyle(theme)}
    >
      <div className="garden-ui-card !m-0 flex h-14 flex-col justify-center gap-2 px-3">
        <span className="h-1.5 w-2/3 rounded-full bg-foreground/60" />
        <span className="h-1.5 w-full rounded-full bg-muted">
          <span className="block h-full w-2/3 rounded-full bg-primary" />
        </span>
      </div>
    </div>
  );
}
