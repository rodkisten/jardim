import { useState, type ReactNode } from "react";
import { LayoutSortable, LayoutItem } from "./LayoutSortable";
import { LayoutEditToggle } from "./LayoutEditToggle";
import { useLayoutEditing } from "../hooks/useLayoutEditing";
import {
  useSurfaceLayout,
  reorderSurface,
  type Surface,
} from "../hooks/useSurfaceLayout";
export function SurfacePanels({
  surface,
  panels,
  labels,
}: {
  surface: Surface;
  panels: Record<string, ReactNode>;
  labels: Record<string, string>;
}) {
  const editing = useLayoutEditing();
  const order = useSurfaceLayout(surface).filter(
    (id) => panels[id] != null && panels[id] !== false,
  );
  const [error, setError] = useState("");
  if (surface === "diary") {
    return (
      <div className="min-w-0 max-w-full space-y-5">
        {panels.title}
        {panels.notes}
        <details className="rounded-xl border border-border/70 bg-card/30 p-3">
          <summary className="cursor-pointer select-none text-sm font-medium">
            Publicação · tags
          </summary>
          <div className="mt-3 space-y-4">
            {panels.tags}
            {panels.previews}
          </div>
        </details>
        <details className="rounded-xl border border-border/70 bg-card/30 p-3">
          <summary className="cursor-pointer select-none text-sm font-medium">
            Mídia e ajustes de imagem
          </summary>
          <div className="mt-3 space-y-4">
            {panels.attachments}
            {panels.compression}
          </div>
        </details>
        <details className="px-2">
          <summary className="cursor-pointer select-none text-xs text-muted-foreground">
            Personalizar disposição
          </summary>
          <div className="mt-2">
            <LayoutEditToggle />
          </div>
        </details>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <LayoutEditToggle />
      {error && <p role="alert">{error}</p>}
      <LayoutSortable
        order={order}
        onChange={(next) => {
          try {
            reorderSurface(surface, next);
            setError("");
          } catch {
            setError("Não foi possível salvar o layout.");
          }
        }}
      >
        {order.map((id) => (
          <LayoutItem
            key={id}
            id={id}
            label={labels[id] ?? id}
            enabled={editing}
          >
            {panels[id]}
          </LayoutItem>
        ))}
      </LayoutSortable>
    </div>
  );
}
