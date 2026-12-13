type OcrEnv = Env & {
  ORB_MEDIA?: R2Bucket;
  ORB_MEDIA_API?: Fetcher;
  ORB_MEDIA_TOKEN?: string;
};

/** Stage immutable image content in the existing tenant-scoped media bucket. */
export async function recognizeOrbImage(
  env: OcrEnv,
  image: R2ObjectBody,
  correlationId: string = crypto.randomUUID(),
): Promise<unknown> {
  const { ORB_MEDIA, ORB_MEDIA_API, ORB_MEDIA_TOKEN } = env;
  if (!ORB_MEDIA || !ORB_MEDIA_API || !ORB_MEDIA_TOKEN)
    throw Error("ocr_binding_unavailable");
  const digest = image.customMetadata?.sha256;
  const type = image.httpMetadata?.contentType ?? "";
  if (
    !digest ||
    !/^[a-f0-9]{64}$/.test(digest) ||
    image.size > 12 * 1024 * 1024 ||
    !["image/png", "image/jpeg", "image/webp"].includes(type)
  )
    throw Error("ocr_invalid_source");
  const started = Date.now();
  const key = "originals/tenants/jardim/ocr/" + digest;
  try {
    if (!(await ORB_MEDIA.head(key))) {
      const bytes = await image.arrayBuffer();
      await ORB_MEDIA.put(key, bytes, {
        onlyIf: { etagDoesNotMatch: "*" },
        httpMetadata: { contentType: type },
      });
    }
  } catch {
    throw Error("ocr_r2_stage_failed");
  }

  console.info("ocr.stage", {
    worker: "jardim",
    correlationId,
    stage: "r2_staging",
    durationMs: Date.now() - started,
  });
  const bindingStarted = Date.now();
  let response: Response;
  try {
    response = await ORB_MEDIA_API.fetch(
      new Request("https://media.migos.club/v1/image/ocr", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + ORB_MEDIA_TOKEN,
          "Content-Type": "application/json",
          "X-OCR-Correlation-ID": correlationId,
        },
        body: JSON.stringify({ key }),
        // The binding runtime supports manual redirects; never forward credentials.
        redirect: "manual",
        signal: AbortSignal.timeout(115000),
      }),
    );
  } catch (cause) {
    console.error("[ocr-binding]", {
      code: "ocr_service_binding_failed",
      correlationId,
      stage: "service_binding",
      durationMs: Date.now() - bindingStarted,
      errorType: cause instanceof TypeError ? "TypeError" : "Other",
    });
    throw Error("ocr_service_binding_failed");
  }
  console.info("ocr.stage", {
    worker: "jardim",
    correlationId,
    stage: "service_binding",
    status: response.status,
    durationMs: Date.now() - bindingStarted,
  });
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw Error(`ocr_remote_http_${response.status}`);
  }
  try {
    return await response.json();
  } catch {
    throw Error("ocr_invalid_response");
  }
}
