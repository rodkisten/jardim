type OcrEnv = Env & {
  ORB_MEDIA?: R2Bucket;
  ORB_MEDIA_API?: Fetcher;
  ORB_MEDIA_TOKEN?: string;
};

/** Stage immutable image content in the existing tenant-scoped media bucket. */
export async function recognizeOrbImage(
  env: OcrEnv,
  image: R2ObjectBody,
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
  const key = "originals/tenants/jardim/ocr/" + digest;
  if (!(await ORB_MEDIA.head(key))) {
    await ORB_MEDIA.put(key, image.body, {
      onlyIf: { etagDoesNotMatch: "*" },
      httpMetadata: { contentType: type },
    });
  }
  const response = await ORB_MEDIA_API.fetch(
    new Request("https://media.migos.club/v1/image/ocr", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + ORB_MEDIA_TOKEN,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ key }),
      redirect: "error",
      signal: AbortSignal.timeout(115000),
    }),
  );
  if (!response.ok) {
    await response.body?.cancel();
    throw Error(`ocr_remote_http_${response.status}`);
  }
  return response.json();
}
