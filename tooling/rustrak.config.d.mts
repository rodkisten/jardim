import type { sentryVitePlugin } from "@sentry/vite-plugin";

export declare function rustrakBuildOptions(
  env?: NodeJS.ProcessEnv,
): Parameters<typeof sentryVitePlugin>[0] | undefined;
