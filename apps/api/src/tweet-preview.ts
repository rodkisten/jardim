type TweetEnv = Env & {
  ORB_MEDIA_API?: Fetcher;
  ORB_MEDIA_TOKEN?: string;
};

/** Resolve only public post IDs through the authenticated Orb service binding. */
export async function tweetPreview(env: TweetEnv, request: URL, incoming?: Request): Promise<Response> {
  const parent = /^00-((?!0{32})[a-f0-9]{32})-((?!0{16})[a-f0-9]{16})-([a-f0-9]{2})$/.exec(incoming?.headers.get("traceparent") ?? "");
  const traceId = parent?.[1] ?? crypto.randomUUID().replaceAll("-", "");
  const spanId = crypto.randomUUID().replaceAll("-", "").slice(0, 16);
  const traceparent = "00-" + traceId + "-" + spanId + "-" + (parent?.[3] ?? "01");
  const started = Date.now();
  const fail = (status: number, code: string) => {
    console.warn("garden.tweet.resolve.failed", { code, status, trace_id: traceId, duration_ms: Date.now() - started });
    return Response.json({ error: { code, retryable: status === 429 || status >= 500 }, trace_id: traceId }, {
      status, headers: { "Cache-Control": "private, no-store", "X-Trace-Id": traceId },
    });
  };
  const raw = request.searchParams.get("url") ?? "";
  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return fail(400, "TWEET_URL_INVALID");
  }
  if (
    target.protocol !== "https:" || target.username || target.password || target.port ||
    !["x.com", "twitter.com", "www.x.com", "www.twitter.com", "mobile.twitter.com"].includes(target.hostname) ||
    !/^\/(?:[A-Za-z0-9_]{1,15}\/status|i\/web\/status)\/\d{1,20}(?:\/(?:photo|video)\/[1-4])?\/?$/.test(target.pathname)
  ) return fail(400, "TWEET_URL_INVALID");
  if (!env.ORB_MEDIA_API || !env.ORB_MEDIA_TOKEN)
    return fail(503, "TWEET_BINDING_UNCONFIGURED");
  target.search = "";
  target.hash = "";
  try {
    const response = await env.ORB_MEDIA_API.fetch(
      new Request("https://media.migos.club/v1/social/tweet", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + env.ORB_MEDIA_TOKEN,
          "Content-Type": "application/json",
          traceparent,
        },
        body: JSON.stringify({ url: target.href }),
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      }),
    );
    if (!response.ok) {
      await response.body?.cancel();
      return fail(response.status, "TWEET_UPSTREAM_FAILED");
    }
    return new Response(response.body, {
      status: response.status,
      headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store", "X-Trace-Id": traceId },
    });
  } catch {
    return fail(502, "TWEET_BINDING_FAILED");
  }
}
