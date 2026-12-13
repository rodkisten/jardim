type TweetEnv = Env & {
  ORB_MEDIA_API?: Fetcher;
  ORB_MEDIA_TOKEN?: string;
};

/** Resolve only public post IDs through the authenticated Orb service binding. */
export async function tweetPreview(env: TweetEnv, request: URL): Promise<Response> {
  const raw = request.searchParams.get("url") ?? "";
  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (
    target.protocol !== "https:" || target.username || target.password || target.port ||
    !["x.com", "twitter.com", "www.x.com", "www.twitter.com", "mobile.twitter.com"].includes(target.hostname) ||
    !/^\/(?:[A-Za-z0-9_]{1,15}\/status|i\/web\/status)\/\d{1,20}(?:\/(?:photo|video)\/[1-4])?\/?$/.test(target.pathname)
  ) return new Response(null, { status: 400 });
  if (!env.ORB_MEDIA_API || !env.ORB_MEDIA_TOKEN)
    return new Response(null, { status: 503 });
  target.search = "";
  target.hash = "";
  try {
    const response = await env.ORB_MEDIA_API.fetch(
      new Request("https://media.migos.club/v1/social/tweet", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + env.ORB_MEDIA_TOKEN,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url: target.href }),
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      }),
    );
    return new Response(response.body, {
      status: response.status,
      headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store" },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
