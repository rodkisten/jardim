import type { ReactNode } from "react";
import { useNearViewport } from "../../hooks/useNearViewport";
import type { GardenBlock } from "./schema";
import { WidgetSkeleton } from "./WidgetSkeleton";

export function DeferredWidget({
  type,
  children,
}: {
  type: GardenBlock["type"];
  children: ReactNode;
}) {
  const { ref, ready } = useNearViewport<HTMLDivElement>("320px");
  return (
    <div ref={ref} className="min-w-0">
      {ready ? children : <WidgetSkeleton type={type} />}
    </div>
  );
}
