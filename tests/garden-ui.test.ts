import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseGardenBlock } from "../apps/web/src/features/garden-ui/schema";
import {
  gardenMarkdownParts,
  hasGardenMarkdown,
} from "../apps/web/src/utils/markdown-engine";

const fixture = readFileSync(
  new URL("./fixtures/garden-ui-kitchen-sink.txt", import.meta.url),
  "utf8",
);

describe("Garden UI v1", () => {
  it("supports the complete published fixture and isolates invalid blocks", () => {
    const parts = gardenMarkdownParts(fixture);
    const blocks = parts.flatMap((part) =>
      part.type === "garden" ? [parseGardenBlock(part.source)] : [],
    );
    expect(blocks).toHaveLength(23);
    expect(blocks.slice(0, 20).every((b) => b.ok)).toBe(true);
    expect(blocks[20]?.ok).toBe(false);
    expect(blocks[21]?.ok).toBe(false);
    expect(blocks[22]?.ok).toBe(true);
  });
  it("shows concise Portuguese fallbacks for invalid block types, versions and JSON", () => {
    expect(
      parseGardenBlock('{"version":1,"type":"unknown","id":"demo"}'),
    ).toEqual({
      ok: false,
      message: "Tipo de card não suportado.",
    });
    expect(
      parseGardenBlock(
        '{"version":2,"type":"metric","id":"demo","title":"X","value":2}',
      ),
    ).toEqual({ ok: false, message: "Versão do card não suportada." });
    expect(parseGardenBlock("{")).toEqual({
      ok: false,
      message: "JSON inválido.",
    });
  });
  it("never interprets a garden fence inside another code block", () => {
    expect(hasGardenMarkdown("~~~~text\n```garden\n{}\n```\n~~~~")).toBe(false);
  });
  it("keeps ordinary Markdown sanitized and reference links across blocks", () => {
    const parts = gardenMarkdownParts(
      "[Rod][ref]\n\n```garden\n{}\n```\n\n[ref]: https://example.org\n\n<script>alert(1)</script>",
    );
    expect(parts[0]).toMatchObject({
      type: "html",
      html: expect.stringContaining('href="https://example.org"'),
    });
    expect(JSON.stringify(parts)).not.toContain("<script>");
  });
  it("rejects unsafe explicit URLs, unsupported versions and invalid ranges", () => {
    const source = (data: object) =>
      JSON.stringify({ version: 1, id: "demo", ...data });
    expect(
      parseGardenBlock(
        source({
          type: "music",
          title: "x",
          artist: "y",
          url: "javascript:alert(1)",
        }),
      ).ok,
    ).toBe(false);
    expect(
      parseGardenBlock(
        source({ type: "counter", title: "x", initial: 10, min: 0, max: 1 }),
      ).ok,
    ).toBe(false);
    expect(
      parseGardenBlock(
        source({ version: 2, type: "metric", title: "x", value: 0 }),
      ).ok,
    ).toBe(false);
    expect(
      parseGardenBlock(source({ type: "metric", title: "x", value: 0 })).ok,
    ).toBe(true);
  });
});

describe("Garden UI project radar", () => {
  const source = (data: object) =>
    JSON.stringify({ version: 1, id: "radar", ...data });
  const project = {
    id: "one",
    name: "Projeto",
    priority: "P0",
    status: "bloqueado",
    description: "Validação",
  };
  it("validates radar items and rejects duplicate identities or unsafe links", () => {
    const data = { type: "project-board", title: "Radar", items: [project] };
    expect(parseGardenBlock(source(data)).ok).toBe(true);
    expect(
      parseGardenBlock(source({ ...data, items: [project, project] })).ok,
    ).toBe(false);
    expect(
      parseGardenBlock(
        source({ ...data, items: [{ ...project, priority: "P9" }] }),
      ).ok,
    ).toBe(false);
    expect(
      parseGardenBlock(
        source({
          ...data,
          items: [
            { ...project, links: [{ label: "x", url: "javascript:alert(1)" }] },
          ],
        }),
      ).ok,
    ).toBe(false);
  });
  it("validates only declarative diagrams and HTTPS link buttons", () => {
    expect(
      parseGardenBlock(
        source({
          type: "diagram",
          title: "Processo",
          language: "mermaid",
          content: "flowchart TD\n A --> B",
        }),
      ).ok,
    ).toBe(true);
    expect(
      parseGardenBlock(
        source({
          type: "diagram",
          title: "Processo",
          language: "javascript",
          content: "alert(1)",
        }),
      ).ok,
    ).toBe(false);
    expect(
      parseGardenBlock(
        source({
          type: "links",
          title: "Links",
          items: [{ label: "Docs", url: "https://example.org" }],
        }),
      ).ok,
    ).toBe(true);
  });
});
