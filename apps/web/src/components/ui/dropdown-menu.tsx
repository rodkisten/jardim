
"use client";

import * as React from "react";
import { cn } from "cn";
import {
  CheckIcon,
  ChevronRightIcon,
  CircleIcon,
} from "lucide-react";
import { DropdownMenu as DropdownMenuPrimitive } from "radix-ui";

/* ==================================================
   LIQUID GLASS · OPTICAL MATERIAL
   ================================================== */

const liquidDropdownSurface = [
  // Geometry
  "relative isolate",
  "rounded-[24px]",
  "border-0 ring-0 outline-none",
  "p-1.5",

  // Optical transmission
  "bg-[color-mix(in_srgb,var(--popover)_32%,transparent)]",
  "backdrop-blur-[20px]",
  "backdrop-saturate-[1.8]",

  // Diffused illumination
  "bg-[image:radial-gradient(ellipse_at_15%_0%,rgba(255,255,255,.045),transparent_50%),radial-gradient(ellipse_at_85%_100%,rgba(255,255,255,.015),transparent_45%)]",

  // Optical depth
  "shadow-[0_2px_6px_#0002,0_8px_24px_#0003,0_20px_45px_-12px_#0006,inset_0_1px_1px_rgba(255,255,255,.085),inset_0_-1px_2px_rgba(255,255,255,.035),inset_0_0_12px_rgba(255,255,255,.018)]",

  // Directional reflections
  "before:pointer-events-none",
  "before:absolute before:inset-0",
  "before:rounded-[inherit]",
  "before:content-['']",
  "before:shadow-[inset_0_4px_8px_-6px_rgba(255,255,255,.12),inset_0_-4px_8px_-6px_rgba(255,255,255,.06)]",

  // Semantic colors
  "text-popover-foreground",

  // Fallback
  "supports-[not(backdrop-filter:blur(1px))]:bg-popover",

  // Accessibility
  "contrast-more:bg-popover",
  "contrast-more:ring-1",
  "contrast-more:ring-border",
  "[@media(prefers-reduced-transparency:reduce)]:bg-popover",
  "[@media(prefers-reduced-transparency:reduce)]:backdrop-filter-none",
].join(" ");

/* ==================================================
   LIQUID GLASS · MOTION ENGINE
   ================================================== */

const liquidDropdownMotion = [
  // Transform origin
  "origin-(--radix-dropdown-menu-content-transform-origin)",

  // Opening
  "data-[state=open]:animate-in",
  "data-[state=open]:fade-in-0",
  "data-[state=open]:zoom-in-[.88]",
  "data-[state=open]:duration-[380ms]",
  "data-[state=open]:ease-[cubic-bezier(.2,1.35,.4,1)]",

  // Closing
  "data-[state=closed]:animate-out",
  "data-[state=closed]:fade-out-0",
  "data-[state=closed]:zoom-out-95",
  "data-[state=closed]:duration-[150ms]",
  "data-[state=closed]:ease-in",

  // Directional motion
  "data-[side=bottom]:slide-in-from-top-1",
  "data-[side=top]:slide-in-from-bottom-1",
  "data-[side=left]:slide-in-from-right-1",
  "data-[side=right]:slide-in-from-left-1",

  // Accessibility
  "motion-reduce:animate-none",
].join(" ");

/* ==================================================
   LIQUID GLASS · INTERACTIVE MATERIAL
   ================================================== */

const liquidDropdownItem = [
  // Geometry
  "relative flex min-w-0",
  "min-h-10 items-center gap-2.5",
  "rounded-[17px]",
  "px-3 py-2 text-sm",

  // Interaction
  "cursor-default select-none",
  "outline-hidden touch-manipulation",
  "[-webkit-tap-highlight-color:transparent]",

  // Liquid selection
  "focus:bg-foreground/[.08]",
  "focus:text-popover-foreground",
  "data-[highlighted]:bg-foreground/[.08]",
  "data-[highlighted]:text-popover-foreground",

  // Optical selection depth
  "data-[highlighted]:shadow-[inset_0_1px_1px_rgba(255,255,255,.045)]",

  // Liquid press
  "transition-[background-color,color,scale,box-shadow]",
  "duration-300",
  "ease-[cubic-bezier(.2,1.35,.4,1)]",
  "active:scale-[.96]",
  "active:duration-100",
  "active:ease-out",

  // Disabled
  "data-[disabled]:pointer-events-none",
  "data-[disabled]:opacity-50",

  // Accessibility
  "motion-reduce:transition-none",
  "motion-reduce:active:scale-100",

  // Icons
  "[&_svg]:pointer-events-none",
  "[&_svg]:shrink-0",
  "[&_svg:not([class*='size-'])]:size-4",
].join(" ");

const liquidDropdownIndicator = [
  "pointer-events-none",
  "absolute left-3",
  "flex size-4 items-center justify-center",
].join(" ");

/* ==================================================
   01 · ROOT
   ================================================== */

function DropdownMenu({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Root>) {
  return (
    <DropdownMenuPrimitive.Root
      data-slot="dropdown-menu"
      {...props}
    />
  );
}

/* ==================================================
   02 · PORTAL
   ================================================== */

function DropdownMenuPortal({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Portal>) {
  return (
    <DropdownMenuPrimitive.Portal
      data-slot="dropdown-menu-portal"
      {...props}
    />
  );
}

/* ==================================================
   03 · TRIGGER
   ================================================== */

function DropdownMenuTrigger({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Trigger>) {
  return (
    <DropdownMenuPrimitive.Trigger
      data-slot="dropdown-menu-trigger"
      className={cn(
        "touch-manipulation",
        "[-webkit-tap-highlight-color:transparent]",
        className,
      )}
      {...props}
    />
  );
}

/* ==================================================
   04 · CONTENT
   ================================================== */

function DropdownMenuContent({
  className,
  sideOffset = 8,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Content>) {
  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        data-slot="dropdown-menu-content"
        sideOffset={sideOffset}
        className={cn(
          liquidDropdownSurface,
          liquidDropdownMotion,

          // Layout
          "z-50 min-w-[8rem]",
          "max-h-(--radix-dropdown-menu-content-available-height)",
          "max-w-(--radix-dropdown-menu-content-available-width)",

          // Scroll
          "overflow-x-hidden overflow-y-auto",
          "overscroll-contain",
          "[scrollbar-width:thin]",

          className,
        )}
        {...props}
      />
    </DropdownMenuPrimitive.Portal>
  );
}

/* ==================================================
   05 · GROUP
   ================================================== */

function DropdownMenuGroup({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Group>) {
  return (
    <DropdownMenuPrimitive.Group
      data-slot="dropdown-menu-group"
      {...props}
    />
  );
}

/* ==================================================
   06 · ITEM
   ================================================== */

function DropdownMenuItem({
  className,
  inset,
  variant = "default",
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Item> & {
  inset?: boolean;
  variant?: "default" | "destructive";
}) {
  return (
    <DropdownMenuPrimitive.Item
      data-slot="dropdown-menu-item"
      data-inset={inset}
      data-variant={variant}
      className={cn(
        liquidDropdownItem,

        // Indentation
        "data-[inset]:pl-9",

        // Icon colors
        "[&_svg:not([class*='text-'])]:text-muted-foreground",

        // Destructive actions
        "data-[variant=destructive]:text-destructive",
        "data-[variant=destructive]:focus:bg-destructive/10",
        "data-[variant=destructive]:focus:text-destructive",
        "data-[variant=destructive]:data-[highlighted]:bg-destructive/10",
        "data-[variant=destructive]:data-[highlighted]:text-destructive",
        "dark:data-[variant=destructive]:focus:bg-destructive/20",
        "dark:data-[variant=destructive]:data-[highlighted]:bg-destructive/20",
        "data-[variant=destructive]:*:[svg]:text-destructive!",

        className,
      )}
      {...props}
    />
  );
}

/* ==================================================
   07 · CHECKBOX ITEM
   ================================================== */

function DropdownMenuCheckboxItem({
  className,
  children,
  checked,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.CheckboxItem>) {
  return (
    <DropdownMenuPrimitive.CheckboxItem
      data-slot="dropdown-menu-checkbox-item"
      checked={checked}
      className={cn(
        liquidDropdownItem,
        "pr-3 pl-9",

        // Checked state
        "data-[state=checked]:text-popover-foreground",
        "data-[state=indeterminate]:text-popover-foreground",

        className,
      )}
      {...props}
    >
      <span className={liquidDropdownIndicator}>
        <DropdownMenuPrimitive.ItemIndicator
          className={cn(
            "flex items-center justify-center",
            "animate-in fade-in-0 zoom-in-75",
            "duration-200",
            "ease-[cubic-bezier(.2,1.35,.4,1)]",
            "motion-reduce:animate-none",
          )}
        >
          <CheckIcon className="size-4 text-primary" />
        </DropdownMenuPrimitive.ItemIndicator>
      </span>

      {children}
    </DropdownMenuPrimitive.CheckboxItem>
  );
}

/* ==================================================
   08 · RADIO GROUP
   ================================================== */

function DropdownMenuRadioGroup({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.RadioGroup>) {
  return (
    <DropdownMenuPrimitive.RadioGroup
      data-slot="dropdown-menu-radio-group"
      {...props}
    />
  );
}

/* ==================================================
   09 · RADIO ITEM
   ================================================== */

function DropdownMenuRadioItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.RadioItem>) {
  return (
    <DropdownMenuPrimitive.RadioItem
      data-slot="dropdown-menu-radio-item"
      className={cn(
        liquidDropdownItem,
        "pr-3 pl-9",
        "data-[state=checked]:text-popover-foreground",
        className,
      )}
      {...props}
    >
      <span className={liquidDropdownIndicator}>
        <DropdownMenuPrimitive.ItemIndicator
          className={cn(
            "flex items-center justify-center",
            "animate-in fade-in-0 zoom-in-50",
            "duration-200",
            "ease-[cubic-bezier(.2,1.35,.4,1)]",
            "motion-reduce:animate-none",
          )}
        >
          <CircleIcon
            className="size-2.5 fill-current text-primary"
          />
        </DropdownMenuPrimitive.ItemIndicator>
      </span>

      {children}
    </DropdownMenuPrimitive.RadioItem>
  );
}

/* ==================================================
   10 · LABEL
   ================================================== */

function DropdownMenuLabel({
  className,
  inset,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Label> & {
  inset?: boolean;
}) {
  return (
    <DropdownMenuPrimitive.Label
      data-slot="dropdown-menu-label"
      data-inset={inset}
      className={cn(
        "px-3 pt-2.5 pb-1.5",
        "text-[11px] font-medium",
        "tracking-[.035em]",
        "text-muted-foreground",
        "select-none",
        "data-[inset]:pl-9",
        className,
      )}
      {...props}
    />
  );
}

/* ==================================================
   11 · OPTICAL SEPARATOR
   ================================================== */

function DropdownMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Separator>) {
  return (
    <DropdownMenuPrimitive.Separator
      data-slot="dropdown-menu-separator"
      className={cn(
        "pointer-events-none",
        "mx-3 my-1.5 h-px",
        "bg-[linear-gradient(90deg,transparent,var(--color-border,var(--border)),transparent)]",
        "opacity-50",
        className,
      )}
      {...props}
    />
  );
}

/* ==================================================
   12 · KEYBOARD SHORTCUT
   ================================================== */

function DropdownMenuShortcut({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="dropdown-menu-shortcut"
      className={cn(
        "ml-auto shrink-0",
        "pl-3",
        "text-[11px]",
        "tracking-wide",
        "text-muted-foreground/80",
        "tabular-nums",
        className,
      )}
      {...props}
    />
  );
}

/* ==================================================
   13 · SUBMENU ROOT
   ================================================== */

function DropdownMenuSub({
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Sub>) {
  return (
    <DropdownMenuPrimitive.Sub
      data-slot="dropdown-menu-sub"
      {...props}
    />
  );
}

/* ==================================================
   14 · SUBMENU TRIGGER
   ================================================== */

function DropdownMenuSubTrigger({
  className,
  inset,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.SubTrigger> & {
  inset?: boolean;
}) {
  return (
    <DropdownMenuPrimitive.SubTrigger
      data-slot="dropdown-menu-sub-trigger"
      data-inset={inset}
      className={cn(
        liquidDropdownItem,

        // Group animation
        "group/sub-trigger",

        // Indentation
        "data-[inset]:pl-9",

        // Open state
        "data-[state=open]:bg-foreground/[.08]",
        "data-[state=open]:text-popover-foreground",

        // Optical selection
        "data-[state=open]:shadow-[inset_0_1px_1px_rgba(255,255,255,.045)]",

        // Icon colors
        "[&_svg:not([class*='text-'])]:text-muted-foreground",

        className,
      )}
      {...props}
    >
      {children}

      <ChevronRightIcon
        className={cn(
          "ml-auto size-4 shrink-0",
          "text-muted-foreground",
          "transition-[translate,opacity]",
          "duration-300",
          "ease-[cubic-bezier(.2,1.35,.4,1)]",
          "group-data-[state=open]/sub-trigger:translate-x-0.5",
          "group-data-[state=open]/sub-trigger:opacity-100",
          "motion-reduce:transition-none",
          "motion-reduce:translate-x-0",
        )}
      />
    </DropdownMenuPrimitive.SubTrigger>
  );
}

/* ==================================================
   15 · SUBMENU CONTENT
   ================================================== */

function DropdownMenuSubContent({
  className,
  sideOffset = 6,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.SubContent>) {
  return (
    <DropdownMenuPrimitive.SubContent
      data-slot="dropdown-menu-sub-content"
      sideOffset={sideOffset}
      className={cn(
        liquidDropdownSurface,
        liquidDropdownMotion,

        // Layout
        "z-50 min-w-[8rem]",
        "max-h-(--radix-dropdown-menu-content-available-height)",
        "max-w-(--radix-dropdown-menu-content-available-width)",

        // Scroll
        "overflow-x-hidden overflow-y-auto",
        "overscroll-contain",
        "[scrollbar-width:thin]",

        className,
      )}
      {...props}
    />
  );
}

/* ==================================================
   PUBLIC API
   ================================================== */

export {
  DropdownMenu,
  DropdownMenuPortal,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
};
