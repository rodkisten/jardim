
export const liquidGlassSurface = [
  "relative isolate rounded-[32px]",
  "border border-white/[.19]",

  // Optical transmission
  "bg-[color-mix(in_srgb,var(--background)_11%,transparent)]",
  "backdrop-blur-[12px]",
  "backdrop-saturate-[1.8]",

  // Surface illumination
  "bg-[image:radial-gradient(ellipse_at_12%_0%,rgba(255,255,255,.0132),transparent_48%)]",

  // Optical depth
  "shadow-[0_2px_5px_#0002,0_10px_25px_#0003,inset_0_1px_1px_rgba(255,255,255,.06),inset_0_-1px_2px_rgba(255,255,255,.03),inset_0_0_9px_rgba(255,255,255,.0096)]",

  // Specular rim
  "before:pointer-events-none",
  "before:absolute before:inset-0",
  "before:rounded-[inherit]",
  "before:p-[1.5px]",
  "before:content-['']",
  "before:opacity-[.06]",
  "before:bg-[conic-gradient(from_25deg,transparent,#fff9,transparent_27%,#fff3_44%,#fffc_58%,transparent_77%,#fff9)]",
  "before:[mask-image:linear-gradient(#fff_0_0),linear-gradient(#fff_0_0)]",
  "before:[mask-clip:content-box,border-box]",
  "before:[mask-composite:exclude]",

  // Fallback
  "supports-[not(backdrop-filter:blur(1px))]:bg-background/95",
].join(" ");

// TODO: 
export const liquidGlassDensity = {
  clear: [
    "bg-[color-mix(in_srgb,var(--background)_13%,transparent)]",
    "backdrop-blur-[8px]",
  ].join(" "),

  regular: [
    "bg-[color-mix(in_srgb,var(--background)_27%,transparent)]",
    "backdrop-blur-[14px]",
  ].join(" "),

  dense: [
    "bg-[color-mix(in_srgb,var(--background)_65%,transparent)]",
    "backdrop-blur-[24px]",
  ].join(" "),

  solid: "bg-background/95 backdrop-blur-none",
} as const;


export const liquidGlassInteractive = [
  "transition-[transform,scale,background-color,box-shadow]",
  "duration-300",
  "ease-[cubic-bezier(.2,.8,.2,1)]",
  "active:scale-[.96]",
  "motion-reduce:transition-none",
  "motion-reduce:active:scale-100",
  "touch-manipulation",
  "select-none",
].join(" ");
