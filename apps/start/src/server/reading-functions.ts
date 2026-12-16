import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { fetchReadingUnits } from "../../../web/src/features/faith/components/scriptorium-source";
import { createReadingTransport } from "./reading-transport";

const input = z.object({ edition: z.string().min(1).max(128), after: z.number().int().nonnegative() });

export const getReadingUnits = createServerFn({ method: "GET" })
  .validator((value: unknown) => input.parse(value))
  .handler(async ({ data }) => {
    const { env } = await import("cloudflare:workers");
    const backend = (env as unknown as { JARDIM_BACKEND?: { fetch(request: Request): Promise<Response> } }).JARDIM_BACKEND;
    const request = getRequest();
    return fetchReadingUnits(data.edition, data.after, request.signal, createReadingTransport(backend, request));
  });
