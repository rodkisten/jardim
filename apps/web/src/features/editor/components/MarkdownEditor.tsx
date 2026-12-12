import {
  beginInputSample,
  endInputSample,
} from "../../../utils/editor-performance";
import { useHashtagCatalog } from "../../../hooks/useHashtagCatalog";
import {
  inlineHashtagAtCursor,
  suggestHashtags,
} from "../../../utils/hashtag-suggestions";
import { syntaxTree } from "@codemirror/language";
import { transferFiles } from "../../../utils/transfer-files";
import { DropdownMenu } from "radix-ui";
import { ChevronDown } from "lucide-react";
import { culturalLink } from "../../../utils/cultural-link";
import { culturalMarker } from "./CulturalEmbedNode";
import { linter, lintGutter, type Diagnostic } from "@codemirror/lint";
import {
  diagnoseInWorker,
  formatInWorker,
} from "../../../utils/markdown-worker-client";
import { Button } from "@rodkisten/girassol/react";
import { LanguageDescription } from "@codemirror/language";
import {
  markdownCommands,
  formatSelection,
} from "../../../utils/markdown-commands";
import { useEffect, useRef, useState } from "react";
import { Compartment, EditorState } from "@codemirror/state";
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  drawSelection,
} from "@codemirror/view";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { markdown } from "@codemirror/lang-markdown";
import { languages } from "@codemirror/language-data";
import {
  themes,
  type Theme,
  themeExtension,
  initialTheme,
} from "../lib/markdown-theme";
export { themes } from "../lib/markdown-theme";
export function MarkdownEditor({
  value,
  onChange,
  insert,
  language = "markdown",
  readOnly = false,
  onFiles,
}: {
  value: string;
  onChange: (value: string) => void;
  insert?: { text: string; nonce: number };
  language?: string;
  readOnly?: boolean;
  onFiles?: (files: File[]) => void;
}) {
  const host = useRef<HTMLDivElement>(null),
    view = useRef<EditorView | null>(null),
    callback = useRef(onChange),
    filesCallback = useRef(onFiles),
    initial = useRef(value),
    compartment = useRef(new Compartment()),
    languageCompartment = useRef(new Compartment()),
    readonlyCompartment = useRef(new Compartment());
  const [font, setFont] = useState(() => {
    try {
      return localStorage.getItem("jardim:editor-font") ?? "monospace";
    } catch {
      return "monospace";
    }
  });
  const fontCompartment = useRef(new Compartment());
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const [diagnostics, setDiagnostics] = useState<Diagnostic[]>([]);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const { candidates } = useHashtagCatalog();
  const [hashtag, setHashtag] = useState<{
    from: number;
    to: number;
    query: string;
  } | null>(null);
  const suggestions =
    language === "markdown" && !readOnly && hashtag
      ? suggestHashtags(candidates, hashtag.query)
      : [];
  const emitted = useRef(value);
  callback.current = onChange;
  filesCallback.current = onFiles;
  useEffect(() => {
    if (!host.current) return;
    const instance = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: initial.current,
        extensions: [
          lineNumbers(),
          history(),
          drawSelection(),
          highlightActiveLine(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          languageCompartment.current.of([]),
          readonlyCompartment.current.of([]),
          EditorView.lineWrapping,
          EditorView.domEventHandlers({
            paste: (event, currentView) => {
              if (currentView.state.readOnly) return false;
              const files = transferFiles(event.clipboardData);
              if (files.length && filesCallback.current) {
                event.preventDefault();
                event.stopPropagation();
                filesCallback.current(files);
                return true;
              }
              if (language !== "markdown") return false;
              const value =
                event.clipboardData?.getData("text/plain").trim() ?? "";
              const link = culturalLink(value);
              if (!link) return false;
              event.preventDefault();
              currentView.dispatch(
                currentView.state.replaceSelection(culturalMarker(link.href)),
              );
              return true;
            },
            drop: (event, currentView) => {
              const files = transferFiles(event.dataTransfer);
              if (!files.length || !filesCallback.current) return false;
              event.preventDefault();
              event.stopPropagation();
              const position = currentView.posAtCoords({
                x: event.clientX,
                y: event.clientY,
              });
              if (position !== null)
                currentView.dispatch({ selection: { anchor: position } });
              filesCallback.current(files);
              return true;
            },
          }),
          fontCompartment.current.of([]),
          EditorView.contentAttributes.of({
            "aria-label": "Editor de código",
            autocapitalize: "off",
            autocorrect: "off",
            spellcheck: "false",
          }),
          EditorView.theme({
            "&": { maxWidth: "100%", minWidth: "0", fontSize: "16px" },
            ".cm-content": {
              fontSize: "16px",
              minHeight: "260px",
              overflowWrap: "anywhere",
            },
            ".cm-scroller": {
              overflow: "auto",
              minWidth: "0",
              maxHeight: "65dvh",
            },
          }),
          compartment.current.of(themeExtension(initialTheme())),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              const started = beginInputSample();
              try {
                const next = update.state.doc.toString();
                emitted.current = next;
                callback.current(next);
              } finally {
                endInputSample(started);
              }
            }
            if (
              update.docChanged ||
              update.selectionSet ||
              update.focusChanged
            ) {
              const state = update.state;
              const cursor = state.selection.main;
              if (!update.view.hasFocus || state.readOnly || !cursor.empty) {
                setHashtag(null);
                return;
              }
              const line = state.doc.lineAt(cursor.head);
              const match = inlineHashtagAtCursor(
                state.sliceDoc(line.from, cursor.head),
              );
              if (!match) {
                setHashtag(null);
                return;
              }
              let node = syntaxTree(state).resolveInner(cursor.head, -1);
              while (node) {
                if (/Code|Link|URL|Autolink/.test(node.name)) {
                  setHashtag(null);
                  return;
                }
                if (!node.parent) break;
                node = node.parent;
              }
              const next = {
                from: cursor.head - match.length,
                to: cursor.head,
                query: match.query,
              };
              setHashtag((previous) =>
                previous?.from === next.from &&
                previous.to === next.to &&
                previous.query === next.query
                  ? previous
                  : next,
              );
            }
          }),
        ],
      }),
    });
    view.current = instance;
    return () => {
      instance.destroy();
      view.current = null;
    };
  }, []);
  useEffect(() => {
    let active = true;
    const apply = (extension: import("@codemirror/state").Extension) => {
      if (active)
        view.current?.dispatch({
          effects: languageCompartment.current.reconfigure(extension),
        });
    };
    if (language === "markdown") {
      apply([
        markdown({ codeLanguages: languages }),
        lintGutter(),
        linter(
          async (editor) => {
            const source = editor.state.doc.toString();
            const next = await diagnoseInWorker(source);
            if (active && editor.state.doc.toString() === source)
              setDiagnostics(next);
            return next;
          },
          { delay: 500 },
        ),
      ]);
    } else {
      const description = LanguageDescription.matchLanguageName(
        languages,
        language,
        true,
      );
      if (description)
        void description
          .load()
          .then(apply)
          .catch(() => apply([]));
      else apply([]);
    }
    return () => {
      active = false;
    };
  }, [language]);
  useEffect(() => {
    view.current?.dispatch({
      effects: readonlyCompartment.current.reconfigure([
        EditorState.readOnly.of(readOnly),
        EditorView.editable.of(!readOnly),
      ]),
    });
  }, [readOnly]);
  useEffect(() => {
    view.current?.dispatch({
      effects: compartment.current.reconfigure(themeExtension(theme)),
    });
    try {
      localStorage.setItem("jardim:markdown-theme", theme);
    } catch {
      /* Optional preference. */
    }
  }, [theme]);
  useEffect(() => {
    const families: Record<string, string> = {
      monospace: "ui-monospace, monospace",
      serif: "Fraunces Variable, Georgia, serif",
      sans: "Inter Variable, system-ui, sans-serif",
      georgia: "Georgia, serif",
    };
    view.current?.dispatch({
      effects: fontCompartment.current.reconfigure(
        EditorView.theme({
          ".cm-scroller": { fontFamily: families[font] ?? families.monospace },
        }),
      ),
    });
    try {
      localStorage.setItem("jardim:editor-font", font);
    } catch {
      /* optional */
    }
  }, [font]);
  useEffect(() => {
    const editor = view.current;
    if (editor && emitted.current !== value) {
      emitted.current = value;
      editor.dispatch({
        changes: { from: 0, to: editor.state.doc.length, insert: value },
      });
    }
  }, [value]);
  useEffect(() => {
    const editor = view.current;
    if (!editor || !insert) return;
    editor.dispatch(
      editor.state.replaceSelection("\n\n" + insert.text + "\n\n"),
    );
    editor.focus();
  }, [insert]);
  return (
    <div className="min-w-0 max-w-full overflow-hidden">
      <div className="flex min-w-0 flex-wrap items-center gap-2 border-b border-border px-2 py-1">
        <label className="flex min-w-0 items-center gap-2 text-xs">
          Tema{" "}
          <select
            className="rounded border border-border bg-card p-2 text-base"
            value={theme}
            onChange={(e) => setTheme(e.target.value as Theme)}
          >
            {themes.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 items-center gap-2 text-xs">
          Fonte
          <select
            className="min-w-0 rounded border border-border bg-card p-2 text-base"
            value={font}
            onChange={(event) => setFont(event.target.value)}
          >
            <option value="monospace">Monospace</option>
            <option value="serif">Fraunces</option>
            <option value="sans">Inter</option>
            <option value="georgia">Georgia</option>
          </select>
        </label>
      </div>
      {language === "markdown" && !readOnly && (
        <div className="flex flex-wrap gap-1 border-b border-border p-1">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={async () => {
              const editor = view.current;
              if (!editor) return;
              const source = editor.state.doc.toString();
              const formatted = await formatInWorker(source);
              if (
                view.current !== editor ||
                editor.state.doc.toString() !== source
              )
                return;
              editor.dispatch({
                changes: { from: 0, to: source.length, insert: formatted },
              });
            }}
          >
            Formatar
          </Button>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <Button type="button" variant="ghost" size="sm">
                Inserir e estilizar <ChevronDown className="size-3" />
              </Button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="start"
                sideOffset={5}
                className="z-50 max-h-72 min-w-44 overflow-y-auto rounded-xl border border-border bg-card p-1 shadow-xl"
              >
                {markdownCommands.map((command) => (
                  <DropdownMenu.Item
                    key={command.label}
                    className="cursor-pointer rounded-md px-3 py-2 text-sm outline-none focus:bg-muted"
                    onSelect={() => {
                      const editor = view.current;
                      if (!editor) return;
                      const { from, to } = editor.state.selection.main;
                      const selected = editor.state.sliceDoc(from, to);
                      const result = formatSelection(selected, command);
                      editor.dispatch({
                        changes: { from, to, insert: result.text },
                        selection: {
                          anchor: from + result.start,
                          head: from + result.end,
                        },
                      });
                      editor.focus();
                    }}
                  >
                    {command.label}
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>
        </div>
      )}
      <div
        ref={host}
        className="min-w-0 max-w-full overflow-hidden rounded-b-xl"
      />
      {hashtag && suggestions.length > 0 && (
        <div
          className="flex flex-wrap gap-2 border-t border-border p-2"
          aria-label="Sugestões de hashtags"
        >
          {suggestions.map((item) => (
            <button
              key={item.tag}
              type="button"
              className="min-h-11 rounded-lg border border-border px-3 text-sm hover:bg-muted"
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => {
                const editor = view.current;
                if (
                  !editor ||
                  editor.state.readOnly ||
                  editor.state.sliceDoc(hashtag.from, hashtag.to) !==
                    "#" + hashtag.query
                )
                  return;
                const insert = "#" + item.tag + " ";
                editor.dispatch({
                  changes: { from: hashtag.from, to: hashtag.to, insert },
                  selection: { anchor: hashtag.from + insert.length },
                });
                setHashtag(null);
                editor.focus();
              }}
            >
              #{item.tag}{" "}
              <span className="text-xs text-muted-foreground">
                {item.count}
              </span>
            </button>
          ))}
        </div>
      )}
      {language === "markdown" && (
        <section className="border-t border-border p-2 text-xs">
          <button
            type="button"
            className="flex w-full items-center justify-between rounded-md p-2 text-left hover:bg-muted"
            aria-expanded={diagnosticsOpen}
            onClick={() => setDiagnosticsOpen((open) => !open)}
          >
            <span className="font-medium">Diagnósticos Markdown</span>
            <span className="text-muted-foreground">
              {diagnostics.filter((item) => item.severity === "error").length}{" "}
              erros ·{" "}
              {diagnostics.filter((item) => item.severity === "warning").length}{" "}
              avisos
            </span>
          </button>
          {diagnosticsOpen && (
            <div className="max-h-56 space-y-1 overflow-y-auto">
              {diagnostics.length === 0 && (
                <p className="p-2 text-muted-foreground">
                  Nenhum diagnóstico encontrado.
                </p>
              )}
              {diagnostics.map((item, index) => {
                const offset = Math.min(value.length, item.from);
                const prefix = value.slice(0, offset);
                const line = prefix.split("\n").length;
                const column = offset - prefix.lastIndexOf("\n");
                return (
                  <button
                    key={index}
                    type="button"
                    className="block w-full rounded-md border border-border p-2 text-left hover:bg-muted"
                    onClick={() => {
                      const editor = view.current;
                      if (!editor) return;
                      const from = Math.min(item.from, editor.state.doc.length);
                      const to = Math.min(item.to, editor.state.doc.length);
                      editor.dispatch({
                        selection: { anchor: from, head: to },
                        scrollIntoView: true,
                      });
                      editor.focus();
                    }}
                  >
                    <span className="block font-medium text-primary">
                      {item.severity === "error" ? "Erro" : "Aviso"} · {line}:
                      {column}
                    </span>
                    <span className="block break-words">{item.message}</span>
                    {item.source && (
                      <span className="text-muted-foreground">
                        {item.source}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
