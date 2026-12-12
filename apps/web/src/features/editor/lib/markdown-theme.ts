import { EditorView } from "@codemirror/view";
import {
  syntaxHighlighting,
  HighlightStyle,
  defaultHighlightStyle,
} from "@codemirror/language";
import { oneDark } from "@codemirror/theme-one-dark";
import { tags } from "@lezer/highlight";
export const themes = [
  "girassol",
  "one-dark",
  "dracula",
  "nord",
  "material-darker",
  "light",
] as const;
export type Theme = (typeof themes)[number];
const palettes = {
  girassol: ["#101113", "#f4f4f5", "#ffcb32", "#a6d189", "#c4a7e7"],
  dracula: ["#282a36", "#f8f8f2", "#ff79c6", "#50fa7b", "#bd93f9"],
  nord: ["#2e3440", "#eceff4", "#88c0d0", "#a3be8c", "#b48ead"],
  "material-darker": ["#212121", "#eeffff", "#ffcb6b", "#c3e88d", "#c792ea"],
};
export function themeExtension(theme: Theme) {
  if (theme === "one-dark") return oneDark;
  if (theme === "light")
    return [
      EditorView.theme(
        { "&": { background: "#ffffff", color: "#202124" } },
        { dark: false },
      ),
      syntaxHighlighting(defaultHighlightStyle),
    ];
  const [bg, fg, accent, string, keyword] = palettes[theme];
  return [
    EditorView.theme(
      {
        "&": { background: bg, color: fg },
        ".cm-gutters": {
          background: bg,
          color: fg,
          opacity: ".65",
          border: "none",
        },
        ".cm-cursor": { borderLeftColor: accent },
        ".cm-activeLine": { background: "#ffffff09" },
        ".cm-selectionBackground": { background: "#88888855" },
      },
      { dark: true },
    ),
    syntaxHighlighting(
      HighlightStyle.define([
        { tag: [tags.heading, tags.strong, tags.link], color: accent },
        { tag: [tags.string, tags.url], color: string },
        {
          tag: [tags.keyword, tags.atom, tags.processingInstruction],
          color: keyword,
        },
        { tag: tags.comment, color: "#929299", fontStyle: "italic" },
      ]),
    ),
  ];
}
export function initialTheme(): Theme {
  try {
    const value = localStorage.getItem("jardim:markdown-theme");
    return themes.find((t) => t === value) ?? "girassol";
  } catch {
    return "girassol";
  }
}
