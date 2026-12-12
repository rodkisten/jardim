import { signs } from "./astro-engine";
import { elements, modalities } from "./astro-context";
import type { AtlasTarget } from "../features/astro/components/AtlasInterpretation";
type Position = {
  name: string;
  sign: (typeof signs)[number];
  longitude: number;
};
type Aspect = { a: string; b: string; name: string };
type Axes = {
  houseOf: (longitude: number) => number;
  cusps: number[];
  asc: number;
  mc: number;
  desc: number;
  ic: number;
};
export function relatedTargets(
  target: AtlasTarget,
  positions: readonly Position[],
  aspects: readonly Aspect[],
  axes: Axes | null,
): AtlasTarget[] {
  const out: AtlasTarget[] = [];
  const add = (kind: AtlasTarget["kind"], label: string) => {
    if (
      !(kind === target.kind && label === target.label) &&
      !out.some((t) => t.kind === kind && t.label === label)
    )
      out.push({ kind, label });
  };
  const aspectLabel = (a: Aspect) => a.a + " · " + a.name + " · " + a.b;
  const signLinks = (sign: Position["sign"]) => {
    const i = signs.indexOf(sign);
    add("sign", sign);
    add("element", elements[i % 4]);
    add("modality", modalities[i % 3]);
  };
  if (target.kind === "planet") {
    const p = positions.find((p) => p.name === target.label);
    if (p) {
      signLinks(p.sign);
      if (axes) add("house", "Casa " + axes.houseOf(p.longitude));
      for (const a of aspects.filter((a) => a.a === p.name || a.b === p.name)) {
        add("aspect", aspectLabel(a));
        add("planet", a.a === p.name ? a.b : a.a);
      }
    }
  } else if (target.kind === "aspect") {
    const a = aspects.find((a) => aspectLabel(a) === target.label);
    if (a) {
      add("planet", a.a);
      add("planet", a.b);
    }
  } else if (target.kind === "sign") {
    const sign = signs.find((s) => s === target.label);
    if (sign) {
      signLinks(sign);
      positions
        .filter((p) => p.sign === sign)
        .forEach((p) => add("planet", p.name));
    }
  } else if (target.kind === "element" || target.kind === "modality") {
    signs.forEach((sign, i) => {
      if (
        (target.kind === "element" ? elements[i % 4] : modalities[i % 3]) ===
        target.label
      ) {
        add("sign", sign);
        positions
          .filter((p) => p.sign === sign)
          .forEach((p) => add("planet", p.name));
      }
    });
  } else if (target.kind === "house" && axes) {
    const i = Number(target.label.replace("Casa ", "")) - 1;
    if (Number.isInteger(i) && i >= 0 && i < 12) {
      signLinks(signs[Math.floor(axes.cusps[i] / 30)]);
      positions
        .filter((p) => axes.houseOf(p.longitude) === i + 1)
        .forEach((p) => add("planet", p.name));
    }
  } else if (target.kind === "axis" && axes) {
    const deg = (
      {
        Ascendente: axes.asc,
        "Meio do Céu": axes.mc,
        Descendente: axes.desc,
        "Fundo do Céu": axes.ic,
      } as Record<string, number>
    )[target.label];
    if (deg !== undefined) signLinks(signs[Math.floor(deg / 30)]);
  }
  return out;
}
