import * as Sentry from "@sentry/cloudflare";
import { createWorker } from "./index";
import { createFailureReporter, sentryOptions } from "./observability";

const handler = createWorker(createFailureReporter(Sentry.captureException));

export default Sentry.withSentry(
  (env: Env & { RUSTRAK_DSN?: string; APP_RELEASE?: string }) =>
    sentryOptions(env),
  handler,
);
