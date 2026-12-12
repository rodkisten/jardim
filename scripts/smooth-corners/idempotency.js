/** Detect an identical adjacent enhancement before adding another. */
export function hasEnhancement(rule, enhancement) {
  const next = rule.next();
  if (next?.type !== "atrule" || next.name !== "supports") return false;
  if (!/^\(\s*corner-shape\s*:\s*squircle\s*\)$/i.test(next.params))
    return false;
  const signature = (node) =>
    JSON.stringify(
      (node.nodes ?? [])
        .filter((child) => child.type === "decl")
        .map((child) => [child.prop, child.value, Boolean(child.important)]),
    );
  return (next.nodes ?? []).some(
    (candidate) =>
      candidate.type === "rule" &&
      candidate.selector === rule.selector &&
      signature(candidate) === signature(enhancement),
  );
}
