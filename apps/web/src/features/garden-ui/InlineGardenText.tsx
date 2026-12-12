import { useRef } from "react";

export function InlineGardenText({
  value,
  label,
  onSave,
  inputMode,
}: {
  value: string;
  label: string;
  onSave?: (value: string) => void;
  inputMode?: "decimal";
}) {
  const cancelled = useRef(false);
  if (!onSave) return <>{value}</>;
  return (
    <span
      role="textbox"
      aria-label={label}
      aria-multiline={false}
      inputMode={inputMode}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      data-placeholder="Editar…"
      className="inline-block min-h-[1em] max-w-full min-w-2 cursor-text rounded-sm outline-none [overflow-wrap:anywhere] focus:empty:before:text-muted-foreground focus:empty:before:content-[attr(data-placeholder)] focus:ring-1 focus:ring-ring"
      onFocus={() => {
        cancelled.current = false;
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (event.nativeEvent.isComposing) return;
        if (event.key === "Escape" || event.key === "Enter") {
          event.preventDefault();
          cancelled.current = event.key === "Escape";
          event.currentTarget.blur();
        }
      }}
      onBlur={(event) => {
        const next = event.currentTarget.textContent ?? "";
        event.currentTarget.textContent = value;
        if (!cancelled.current && next !== value) onSave(next);
      }}
    >
      {value}
    </span>
  );
}
