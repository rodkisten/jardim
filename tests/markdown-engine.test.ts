import { describe, expect, it } from "vitest";
import {
  formatMarkdown,
  gardenMarkdownParts,
  markdownDiagnostics,
  markdownRoundTripMatches,
  markdownMediaIds,
  renderMarkdown,
} from "../apps/web/src/utils/markdown-engine";

describe("Markdown workbench", () => {
  const diary =
    "# 🌻 Diário\n\n| Projeto | Status |\n| --- | --- |\n| Orb | Ativo |\n\n- [ ] Revisar CI\n- [x] Publicar\n\n> Memória\n";
  it("preserves tables and tasks through formatting", () => {
    const html = renderMarkdown(formatMarkdown(diary));
    expect(html).toContain("<table>");
    expect(html).toContain('type="checkbox"');
    expect(html).toContain("Revisar CI");
    expect(html).toContain("<blockquote>");
  });
  it("sanitizes unsafe links and raw HTML", () => {
    const html = renderMarkdown(
      "[link](javascript:alert%281%29)\n\n<script>alert(1)</script>",
    );
    expect(html).not.toContain("javascript:");
    expect(html).not.toContain("<script>");
  });
  it("returns bounded diagnostics without blocking ordinary Markdown", () => {
    expect(
      markdownDiagnostics(diary).every(
        (d) => d.from >= 0 && d.to <= diary.length && d.severity === "warning",
      ),
    ).toBe(true);
  });
});

describe("Private Markdown media", () => {
  const id = "4abf4a39-3f76-416e-a8da-a60e9ad5db1a";
  const marker = "![Imagem de teste sintética](jardim-media:" + id + ")";
  it("renders the persisted OCR canary as an attachment before its prose", () => {
    const source = marker + "\n\nPublicação privada.";
    const parts = gardenMarkdownParts(source);
    expect(parts[0]).toEqual({ type: "media", source: marker, id });
    expect(parts[1]).toMatchObject({
      type: "html",
      html: expect.stringContaining("Publicação privada."),
    });
    expect(markdownMediaIds(source)).toEqual([id]);
  });
  it("deduplicates attachment identifiers without dropping repeated blocks", () => {
    const source = marker + "\n\n" + marker;
    expect(markdownMediaIds(source)).toEqual([id]);
    expect(gardenMarkdownParts(source)).toHaveLength(2);
  });
  it("ignores code samples, invalid IDs and external URLs", () => {
    expect(markdownMediaIds("```md\n" + marker + "\n```")).toEqual([]);
    expect(markdownMediaIds("![Anexo](jardim-media:bad)")).toEqual([]);
    expect(markdownMediaIds("![Anexo](https://example.com/image.png)")).toEqual(
      [],
    );
  });
});

describe("Markdown round-trip guard", () => {
  it("accepts equivalent heading and emphasis delimiters", () => {
    expect(
      markdownRoundTripMatches(
        "# Diário\n\n**texto**",
        "# Diário\n\n__texto__\n",
      ),
    ).toBe(true);
  });
  it("detects lost task state and missing table rows", () => {
    expect(markdownRoundTripMatches("- [x] Feito", "- [ ] Feito")).toBe(false);
    expect(
      markdownRoundTripMatches("| A |\n| --- |\n| B |", "| A |\n| --- |"),
    ).toBe(false);
  });
  it("detects missing frontmatter and links", () => {
    expect(
      markdownRoundTripMatches("---\ntitle: Diário\n---\n\nTexto", "Texto"),
    ).toBe(false);
    expect(
      markdownRoundTripMatches("[site](https://example.com)", "site"),
    ).toBe(false);
  });
});

describe("legacy diary formatting", () => {
  it("renders spaced table rows without modifying fenced payloads", () => {
    const source = "| A | B |\n\n| --- | --- |\n\n| 1 | 2 |";
    expect(renderMarkdown(source)).toContain("<table>");
    expect(
      markdownRoundTripMatches(source, source.replaceAll("\n\n", "\n")),
    ).toBe(true);
    expect(
      renderMarkdown("\x60\x60\x60text\n" + source + "\n\x60\x60\x60"),
    ).not.toContain("<table>");
  });
  it("accepts loose versus tight lists but rejects changed items", () => {
    expect(markdownRoundTripMatches("- A\n\n- B", "- A\n- B")).toBe(true);
    expect(markdownRoundTripMatches("- A\n\n- B", "- A\n- C")).toBe(false);
  });
});

it("preserves Mermaid source in rich Markdown segments", () => {
  const diagram = "flowchart TD\n A --> B";
  const source =
    "# Architecture\n\n" + "\x60\x60\x60mermaid\n" + diagram + "\n\x60\x60\x60";
  expect(gardenMarkdownParts(source)[1]).toEqual({
    type: "mermaid",
    source: diagram,
  });
});
