import { createFromReadableStream } from "@vitejs/plugin-rsc/browser";
import { hydrateRoot } from "react-dom/client";
import { rscStream } from "rsc-html-stream/client";
import type { Payload } from "./entry.rsc";

async function main() {
  const payload = await createFromReadableStream<Payload>(rscStream);
  hydrateRoot(document, payload.root);
}
void main();
