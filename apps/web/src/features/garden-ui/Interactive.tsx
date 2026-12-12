import {
  GardenSortableCollection,
  GardenSortableItem,
} from "./GardenSortableCollection";
import {
  GardenCollectionAdd,
  GardenCollectionControls,
} from "./GardenCollectionControls";
import { EditableText, useGardenInline } from "./inline-editing";
import { useState } from "react";
import { Checkbox, Slider } from "radix-ui";
import { Check, Minus, Plus } from "lucide-react";
import { Textarea } from "../../components/ui/textarea";
import { Button } from "../../components/ui/button";
import { Progress } from "../../components/ui/progress";
import { type GardenBlock } from "./schema";
import { useGardenState } from "./state";

import { Frame, SyncStatus } from "./widget-shared";
export function Interactive({
  block,
  scope,
}: {
  block: Extract<GardenBlock, { type: "checklist" | "counter" | "form" }>;
  scope?: string;
}) {
  const editor = useGardenInline();
  const state = useGardenState(scope, block.id);
  const [notice, setNotice] = useState("");
  const [draft, setDraft] = useState<Record<string, string | number>>({});
  if (!state.ready)
    return (
      <Frame title={block.title}>{state.error || "Carregando estado…"}</Frame>
    );
  if (block.type === "checklist") {
    const checked = (item: (typeof block.items)[number]) =>
      typeof state.values[item.id] === "boolean"
        ? state.values[item.id] === true
        : item.checked;
    const count = block.items.filter(checked).length;
    return (
      <Frame title={block.title}>
        <div className="flex items-center justify-between">
          <strong className="garden-ui-kpi">
            {block.items.length
              ? Math.round((count / block.items.length) * 100)
              : 0}
            %
          </strong>
          <span className="garden-ui-caption">
            {count}/{block.items.length}
          </span>
        </div>
        <Progress
          aria-label="Tarefas concluídas"
          value={block.items.length ? (100 * count) / block.items.length : 0}
        />
        <div className="garden-ui-list">
          <GardenSortableCollection path="items" items={block.items}>
            {block.items.map((item, index) => (
              <GardenSortableItem
                key={item.id}
                id={item.id}
                className={
                  editor
                    ? "garden-ui-check-row flex-wrap"
                    : "garden-ui-check-row"
                }
              >
                <Checkbox.Root
                  className="garden-ui-checkbox"
                  checked={checked(item)}
                  aria-label={item.label}
                  onCheckedChange={(value) =>
                    void state.update({ [item.id]: value === true })
                  }
                >
                  <Checkbox.Indicator>
                    <Check size={14} strokeWidth={2.5} />
                  </Checkbox.Indicator>
                </Checkbox.Root>
                <span
                  className={
                    checked(item) ? "line-through text-muted-foreground" : ""
                  }
                >
                  <EditableText
                    path={`items.${index}.label`}
                    value={item.label}
                  />
                </span>
                <GardenCollectionControls
                  path="items"
                  items={block.items}
                  index={index}
                />
              </GardenSortableItem>
            ))}
          </GardenSortableCollection>
          <GardenCollectionAdd
            path="items"
            items={block.items}
            label="Adicionar tarefa"
            create={() => ({
              id: crypto.randomUUID(),
              label: "Nova tarefa",
              checked: false,
            })}
          />
        </div>
        <SyncStatus error={state.error} status={state.syncState} />
      </Frame>
    );
  }
  if (block.type === "counter") {
    const readCount = (stored: unknown) =>
      typeof stored === "number"
        ? Math.max(block.min, Math.min(block.max, stored))
        : block.initial;
    const value = readCount(state.values.count);
    return (
      <Frame title={block.title}>
        <div className="garden-ui-inset flex items-center justify-between gap-4">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="garden-ui-touch min-w-11"
            aria-label="Diminuir"
            disabled={value <= block.min}
            onClick={() =>
              state.update((current) => ({
                count: Math.max(block.min, readCount(current.count) - 1),
              }))
            }
          >
            <Minus size={18} />
          </Button>
          <strong className="garden-ui-kpi" aria-live="polite">
            {value}
          </strong>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="garden-ui-touch min-w-11"
            aria-label="Aumentar"
            disabled={value >= block.max}
            onClick={() =>
              state.update((current) => ({
                count: Math.min(block.max, readCount(current.count) + 1),
              }))
            }
          >
            <Plus size={18} />
          </Button>
        </div>
        <SyncStatus error={state.error} status={state.syncState} />
      </Frame>
    );
  }
  const get = (field: (typeof block.fields)[number]) => {
    const value = draft[field.id] ?? state.values[field.id];
    if (field.type === "slider")
      return typeof value === "number"
        ? Math.max(field.min, Math.min(field.max, value))
        : field.default;
    if (field.type === "select")
      return typeof value === "string" && field.options.includes(value)
        ? value
        : (field.options[0] ?? "");
    return typeof value === "string" ? value : "";
  };
  return (
    <Frame title={block.title}>
      <div className="grid gap-4">
        {block.fields.map((field) => (
          <label key={field.id} className="garden-ui-field">
            <span className="garden-ui-field-label">
              {field.label}{" "}
              {field.type === "slider" && (
                <span className="garden-ui-field-value">{get(field)}</span>
              )}
            </span>
            {field.type === "slider" ? (
              <Slider.Root
                className="garden-ui-slider"
                min={field.min}
                max={field.max}
                value={[Number(get(field))]}
                onValueChange={([value]) => {
                  if (value !== undefined) {
                    setDraft((d) => ({ ...d, [field.id]: value }));
                    setNotice("");
                  }
                }}
              >
                <Slider.Track className="garden-ui-slider-track">
                  <Slider.Range className="garden-ui-slider-range" />
                </Slider.Track>
                <Slider.Thumb
                  className="garden-ui-slider-thumb"
                  aria-label={field.label}
                />
              </Slider.Root>
            ) : field.type === "textarea" ? (
              <Textarea
                maxLength={12000}
                value={get(field)}
                onChange={(e) => {
                  setDraft({ ...draft, [field.id]: e.target.value });
                  setNotice("");
                }}
              />
            ) : (
              <select
                aria-label={field.label}
                value={get(field)}
                onChange={(e) => {
                  setDraft({ ...draft, [field.id]: e.target.value });
                  setNotice("");
                }}
              >
                {field.options.map((option, i) => (
                  <option key={i}>{option}</option>
                ))}
              </select>
            )}
          </label>
        ))}
        <Button
          type="button"
          className="garden-ui-touch w-full"
          onClick={() => {
            void state
              .update(
                Object.fromEntries(block.fields.map((f) => [f.id, get(f)])),
              )
              .then((saved) => {
                if (saved) {
                  setDraft({});
                  setNotice(
                    scope
                      ? "Guardado neste dispositivo."
                      : "Alterações aplicadas na prévia.",
                  );
                }
              });
          }}
        >
          Guardar
        </Button>
        <SyncStatus error={state.error} status={state.syncState || notice} />
      </div>
    </Frame>
  );
}
