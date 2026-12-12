import { previewEdition } from "./preview";
import { importHtmlEdition } from "./import-html";
import { discoverWorks } from "./discovery";
import { sources } from "./sources";

export async function alexandriaRoute(
  request: Request,
  db: D1Database,
  bucket: R2Bucket,
  owner: string,
  body: string | null,
) {
  const reply = (data: unknown, status = 200) =>
    Response.json(data, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  if (!owner) return reply({ error: "Unauthorized" }, 401);
  const path = new URL(request.url).pathname;
  if (path === "/faith/alexandria/sources" && request.method === "GET") {
    return reply({ items: sources });
  }
  if (
    ![
      "/faith/alexandria/import",
      "/faith/alexandria/preview",
      "/faith/alexandria/discover",
    ].includes(path) ||
    request.method !== "POST"
  ) {
    return reply({ error: "Not found" }, 404);
  }
  if (body === null) return reply({ error: "Too large" }, 413);
  if (!request.headers.get("content-type")?.startsWith("application/json")) {
    return reply({ error: "Expected JSON" }, 415);
  }
  try {
    const input = JSON.parse(body);
    if (path === "/faith/alexandria/discover") {
      if (typeof input?.url !== "string")
        return reply({ error: "Invalid URL" }, 400);
      return reply(await discoverWorks(input.url));
    }
    if (path === "/faith/alexandria/preview") {
      if (typeof input?.url !== "string")
        return reply({ error: "Invalid URL" }, 400);
      return reply(
        await previewEdition(input.url, input.manifest, input.chapters),
      );
    }
    const result = await importHtmlEdition(db, bucket, owner, input);
    return reply(result, 201);
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    const safe =
      /^(Unsupported source|Redirect outside source|Invalid redirect|Invalid source response \(HTTP \d{3}; (?:[\w/+.-]+|unknown content type)\)|Source exceeds byte limit|Redirect limit exceeded|No readable content found for source|Expected HTML catalog|Catalog page: select a document or chapter instead|Unsupported HTML source|HTML exceeds import limit)$/.test(
        message,
      );
    console.warn(
      "Alexandria operation failed",
      error instanceof Error ? error.name : "Unknown",
    );
    return reply(
      {
        error: safe
          ? message
          : "Import failed; verify source and edition metadata",
      },
      422,
    );
  }
}
