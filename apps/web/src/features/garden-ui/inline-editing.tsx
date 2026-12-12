import { createContext, useContext, type ReactNode } from "react";

import { GardenImageEditor } from "./GardenImageEditor";
import { InlineGardenText } from "./InlineGardenText";
import { parseDashboardNumber } from "./dashboard-number";

type EditContext = { update: (path: string, value: unknown) => boolean };
const InlineContext = createContext<EditContext | null>(null);

export function GardenInlineProvider({
  update,
  children,
}: EditContext & { children: ReactNode }) {
  return (
    <InlineContext.Provider value={{ update }}>
      {children}
    </InlineContext.Provider>
  );
}

export function EditableText({ path, value }: { path: string; value: string }) {
  const editor = useContext(InlineContext);
  return (
    <InlineGardenText
      label={path}
      value={value}
      onSave={editor ? (next) => editor.update(path, next) : undefined}
    />
  );
}

export function EditableNumber({
  path,
  value,
}: {
  path: string;
  value: number;
}) {
  const editor = useContext(InlineContext);
  return (
    <InlineGardenText
      label={path}
      value={value.toLocaleString("pt-BR", { maximumFractionDigits: 20 })}
      inputMode="decimal"
      onSave={
        editor
          ? (raw) => {
              const next = parseDashboardNumber(raw);
              if (next !== null && next !== value) editor.update(path, next);
            }
          : undefined
      }
    />
  );
}

export function useGardenInline() {
  return useContext(InlineContext);
}

export function EditableProgress({
  path,
  value,
  label,
}: {
  path: string;
  value: number;
  label: string;
}) {
  const editor = useGardenInline();
  if (!editor)
    return (
      <progress
        className="w-full accent-primary"
        max={1}
        value={value}
        aria-label={label}
      />
    );
  return (
    <input
      className="w-full accent-primary"
      type="range"
      min={0}
      max={1}
      step={0.01}
      value={value}
      aria-label={label}
      onChange={(event) =>
        editor.update(path, event.currentTarget.valueAsNumber)
      }
    />
  );
}

export function EditableImage({
  path,
  value,
  className,
}: {
  path: string;
  value: string;
  className: string;
}) {
  const editor = useGardenInline();
  const image = <img src={value} alt="" loading="lazy" className={className} />;
  if (!editor) return image;
  return (
    <GardenImageEditor
      value={value}
      onSave={(next) => editor.update(path, next)}
    >
      {image}
    </GardenImageEditor>
  );
}
