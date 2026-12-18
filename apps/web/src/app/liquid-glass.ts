// Shared optical material for floating navigation, compose and their menus.
export const liquidGlassSurface = [
  "border border-white/15",
  "bg-[color-mix(in_srgb,var(--background)_42%,transparent)]",
  "bg-[image:radial-gradient(ellipse_at_92%_0%,rgba(255,255,255,.19),transparent_48%),radial-gradient(ellipse_at_8%_100%,rgba(255,255,255,.055),transparent_55%)]",
  "backdrop-blur-[18px] backdrop-saturate-[1.65]",
  "shadow-[0_1px_2px_rgba(0,0,0,.24),0_4px_8px_-2px_rgba(0,0,0,.22),0_12px_24px_-6px_rgba(0,0,0,.32),0_24px_48px_-12px_rgba(0,0,0,.28),inset_0_1px_1px_rgba(255,255,255,.22),inset_1px_0_1px_rgba(255,255,255,.08),inset_0_-1px_2px_rgba(255,255,255,.09)]",
  "supports-[not(backdrop-filter:blur(1px))]:bg-background/95",
].join(" ")
