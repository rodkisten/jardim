export type SourceFormat = "html" | "epub" | "pdf" | "txt" | "xml";

export type SourceDefinition = {
  id: string;
  hosts: readonly string[];
  formats: readonly SourceFormat[];
};

/** Candidate sources; inclusion does not grant permission to reproduce an edition. */
export const sources: readonly SourceDefinition[] = [
  {
    id: "didasteia",
    hosts: ["didasteia.com.br"],
    formats: ["html", "epub", "pdf"],
  },
  { id: "vatican", hosts: ["vatican.va"], formats: ["html", "pdf"] },
  { id: "wikisource", hosts: ["pt.wikisource.org"], formats: ["html"] },
  { id: "gutenberg", hosts: ["gutenberg.org"], formats: ["html", "epub"] },
];

/** Identify only explicitly registered HTTPS origins. Not a network fetch authorization. */
export function identifySource(input: string): SourceDefinition | undefined {
  const url = new URL(input);
  if (url.protocol !== "https:" || url.username || url.password || url.port)
    return;
  const host = url.hostname.replace(/^www\./, "");
  return sources.find((source) => source.hosts.includes(host));
}
