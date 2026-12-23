import type { ComponentProps } from "react";
import { Button } from "./button";

type ContainerProps = ComponentProps<"div">;

export function CodeBlock({ className = "", ...props }: ContainerProps) {
  return (
    <div
      {...props}
      data-slot="code-block"
      className={`not-prose min-w-0 overflow-hidden rounded-xl bg-[#f6f6f6] text-foreground [[data-theme=dark]_&]:bg-[#252525] ${className}`}
    />
  );
}

export function CodeBlockHeader({ className = "", ...props }: ContainerProps) {
  return (
    <div
      {...props}
      data-slot="code-block-header"
      className={`flex min-h-12 min-w-0 items-center gap-1.5 border-b border-black/[0.06] px-2 py-1 font-sans [[data-theme=dark]_&]:border-white/[0.07] ${className}`}
    />
  );
}

export function CodeBlockTitle({ className = "", ...props }: ContainerProps) {
  return (
    <div
      {...props}
      data-slot="code-block-title"
      className={`flex min-w-0 flex-1 items-center gap-2 text-xs font-medium ${className}`}
    />
  );
}

export function CodeBlockActions({ className = "", ...props }: ContainerProps) {
  return (
    <div
      {...props}
      data-slot="code-block-actions"
      className={`flex shrink-0 items-center gap-0.5 ${className}`}
    />
  );
}

export function CodeBlockAction({
  className = "",
  ...props
}: ComponentProps<typeof Button>) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      {...props}
      className={`h-11 min-w-11 gap-1.5 rounded-md px-2 text-xs text-muted-foreground hover:text-foreground focus-visible:ring-neutral-400 ${className}`}
    />
  );
}

export function CodeBlockContent({ className = "", ...props }: ContainerProps) {
  return (
    <div
      {...props}
      data-slot="code-block-content"
      className={`min-w-0 overflow-x-auto font-mono ${className}`}
    />
  );
}
