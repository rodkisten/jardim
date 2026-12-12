type Document = { content?: unknown[] };

/** Use the first actual H1; fenced examples are not headings. */
export function resolveNoteTitle(
  title: string | undefined,
  body: string,
  document?: Document | null,
): string {
  if (title?.trim()) return title.trim();
  for (const entry of document?.content ?? []) {
    if (!entry || typeof entry !== "object") continue;
    const node = entry as {
      type?: string;
      attrs?: { level?: number };
      content?: { text?: string }[];
    };
    if (node.type === "heading" && node.attrs?.level === 1) {
      const heading = node.content
        ?.map((part) => part.text ?? "")
        .join("")
        .trim();
      if (heading) return heading.slice(0, 160);
    }
  }
  let fence = "";
  let previous = "";
  for (const line of body.split(/\r?\n/)) {
    const delimiter = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (delimiter) {
      const marker = delimiter[1];
      if (!fence) fence = marker;
      else if (
        marker[0] === fence[0] &&
        marker.length >= fence.length &&
        !delimiter[2].trim()
      )
        fence = "";
      previous = "";
      continue;
    }
    if (fence) continue;
    const heading = /^ {0,3}#(?:[ \t]+|$)(.*)$/.exec(line);
    const value =
      heading?.[1].replace(/[ \t]+#+[ \t]*$/, "").trim() ||
      (/^ {0,3}=+[ \t]*$/.test(line) ? previous.trim() : "");
    if (value) return value.slice(0, 160);
    previous = /^ {0,3}[^#>\s]/.test(line) ? line : "";
  }
  return "";
}
