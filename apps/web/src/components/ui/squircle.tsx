import type { ComponentProps, CSSProperties } from "react";
import { cn } from "cn";
import "./surface-shapes.css";

export function Squircle({
  radius = "18px",
  className,
  style,
  ...props
}: ComponentProps<"div"> & { radius?: string | number }) {
  return (
    <div
      {...props}
      className={cn("jardim-squircle", className)}
      style={
        {
          ...style,
          "--squircle-radius":
            typeof radius === "number" ? radius + "px" : radius,
        } as CSSProperties
      }
    />
  );
}
