import { useId, useState } from "react";
import { X } from "lucide-react";
import { useHashtagCatalog } from "../hooks/useHashtagCatalog";
import { suggestHashtags } from "../utils/hashtag-suggestions";

export function TagInput({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [pending, setPending] = useState("");
  const [focused, setFocused] = useState(false);
  const [choice, setChoice] = useState(0);
  const [dismissed, setDismissed] = useState(false);
  const listId = useId();
  const { candidates } = useHashtagCatalog();
  const tags = value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  const suggestions = suggestHashtags(candidates, pending, tags);
  const open =
    focused && !!pending.trim() && !dismissed && suggestions.length > 0;
  function commit(raw: string) {
    const seen = new Set(
      tags.map((item) => item.normalize("NFC").toLocaleLowerCase("pt-BR")),
    );
    const next = [...tags];
    for (const item of raw.split(",")) {
      const tag = item.trim().replace(/^#/, "");
      const key = tag.normalize("NFC").toLocaleLowerCase("pt-BR");
      if (tag && !seen.has(key)) {
        next.push(tag);
        seen.add(key);
      }
    }
    if (next.length !== tags.length) onChange(next.join(", "));
    setPending("");
    setChoice(0);
    setDismissed(false);
  }
  return (
    <div className="space-y-1">
      <label htmlFor="memory-tags" className="text-xs text-muted-foreground">
        Tags
      </label>
      <div className="flex min-w-0 flex-wrap items-center gap-1.5 rounded-lg border border-border p-2 focus-within:border-primary">
        {tags.map((item, i) => (
          <span
            key={i}
            className="inline-flex max-w-full items-center gap-1 rounded-full bg-primary/10 px-2 py-1 text-sm text-primary"
          >
            <span className="break-all">{item}</span>
            <button
              type="button"
              aria-label={"Remover " + item}
              className="shrink-0 rounded-full p-1 hover:bg-primary/20"
              onClick={() =>
                onChange(tags.filter((_, j) => i !== j).join(", "))
              }
            >
              <X aria-hidden="true" className="size-3" />
            </button>
          </span>
        ))}
        <input
          id="memory-tags"
          value={pending}
          placeholder="Adicionar tag…"
          autoCapitalize="none"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-activedescendant={
            open ? listId + "-" + (choice % suggestions.length) : undefined
          }
          className="min-w-24 flex-1 bg-transparent p-1 text-base outline-none"
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            commit(pending);
          }}
          onChange={(e) => {
            setChoice(0);
            setDismissed(false);
            if (e.target.value.includes(",")) commit(e.target.value);
            else setPending(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (open && e.key === "ArrowDown") {
              e.preventDefault();
              setChoice((i) => (i + 1) % suggestions.length);
              return;
            }
            if (open && e.key === "ArrowUp") {
              e.preventDefault();
              setChoice(
                (i) => (i - 1 + suggestions.length) % suggestions.length,
              );
              return;
            }
            if (open && e.key === "Escape") {
              e.preventDefault();
              setDismissed(true);
              return;
            }
            if (e.key === "Enter") {
              e.preventDefault();
              commit(
                open ? suggestions[choice % suggestions.length].tag : pending,
              );
            }
            if (e.key === "Backspace" && !pending && tags.length)
              onChange(tags.slice(0, -1).join(", "));
          }}
        />
      </div>
      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label="Hashtags existentes"
          className="max-h-52 overflow-y-auto rounded-xl border border-border bg-card p-1 shadow-sm"
        >
          {suggestions.map((item, i) => (
            <button
              type="button"
              role="option"
              key={item.tag}
              id={listId + "-" + i}
              aria-selected={choice % suggestions.length === i}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => commit(item.tag)}
              className="flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-sm aria-selected:bg-muted hover:bg-muted"
            >
              <span>#{item.tag}</span>
              <span className="text-xs text-muted-foreground">
                {item.count} {item.count === 1 ? "memória" : "memórias"}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
