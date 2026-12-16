export function rustrakBuildOptions(env = process.env) {
  if (env.RUSTRAK_UPLOAD_SOURCEMAPS !== "1") return undefined;
  const {
    SENTRY_AUTH_TOKEN,
    CF_ACCESS_CLIENT_ID,
    CF_ACCESS_CLIENT_SECRET,
    VITE_APP_RELEASE,
  } = env;
  if (
    !SENTRY_AUTH_TOKEN ||
    !CF_ACCESS_CLIENT_ID ||
    !CF_ACCESS_CLIENT_SECRET ||
    !VITE_APP_RELEASE
  ) {
    throw new Error("Missing Rustrak source map upload configuration");
  }
  return {
    url: "https://errors.migos.club",
    org: "rustrak",
    project: "jardim",
    authToken: SENTRY_AUTH_TOKEN,
    headers: {
      "CF-Access-Client-Id": CF_ACCESS_CLIENT_ID,
      "CF-Access-Client-Secret": CF_ACCESS_CLIENT_SECRET,
    },
    telemetry: false,
    release: {
      name: VITE_APP_RELEASE,
      create: false,
      finalize: false,
    },
  };
}
