/** Stable bounded variant selection, independent of render order. */
export function ambientSeed(identity: string): number {
  let hash = 2166136261;
  for (let i = 0; i < identity.length; i++) {
    hash = Math.imul(hash ^ identity.charCodeAt(i), 16777619);
  }
  return (hash >>> 0) % 8;
}
