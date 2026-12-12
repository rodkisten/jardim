import type { ComponentProps } from "react";
import { cn } from "cn";
import { Squircle } from "./squircle";

export function Skeleton({
  className,
  radius = 8,
  ...props
}: ComponentProps<"div"> & { radius?: string | number }) {
  return (
    <Squircle
      {...props}
      radius={radius}
      aria-hidden="true"
      className={cn("jardim-skeleton-shape", className)}
    />
  );
}
