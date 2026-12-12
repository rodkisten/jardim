import { useId, useState } from "react";
import { languages } from "../../components/Snippet";

export function GardenCodeToolbar({
  language,
  source,
  editing,
  editable,
  onToggle,
  onLanguage,
}: {
  language: string;
  source: string;
  editing: boolean;
  editable: boolean;
  onToggle: () => void;
  onLanguage: (value: string) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState(language);
  const [status, setStatus] = useState("");
  const options = [
    ...new Set([
      ...languages,
      "mermaid",
      "math",
      "latex",
      "toml",
      "zsh",
      language,
    ]),
  ];
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-border px-2 py-1 text-xs">
      <input
        aria-label="Linguagem do código"
        className="min-w-0 w-28 rounded bg-muted px-2 py-1"
        list={id}
        value={draft}
        disabled={!editable}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => onLanguage(draft.trim() || "plaintext")}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.blur();
          }
        }}
      />
      <datalist id={id}>
        {options.map((value) => (
          <option key={value} value={value} />
        ))}
      </datalist>
      <button
        type="button"
        className="ml-auto rounded px-2 py-1 hover:bg-muted"
        onClick={onToggle}
      >
        {editing ? "Visualizar" : "Editar código"}
      </button>
      <button
        type="button"
        className="rounded px-2 py-1 hover:bg-muted"
        onClick={() => {
          void navigator.clipboard.writeText(source).then(
            () => setStatus("Copiado"),
            () => setStatus("Falha ao copiar"),
          );
        }}
      >
        Copiar
      </button>
      <span role="status">{status}</span>
    </div>
  );
}
