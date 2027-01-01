import {
  fixtureManifest,
  validateFixtureManifest,
  verifyArtifact,
  type ArtifactDescriptor,
  type ArtifactManifest,
} from "./artifact-manifest";
import { withDeadline } from "./runtime-provider";

type ArtifactReader = (
  descriptor: ArtifactDescriptor,
  signal: AbortSignal,
) => Promise<Uint8Array>;

async function readFixture(
  descriptor: ArtifactDescriptor,
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  return new TextEncoder().encode(
    descriptor.kind === "onnx" ? "hello" : "world",
  );
}

// One isolated, atomic fixture bundle; no URL, fetch, disk or persistent cache.
export class FixtureAcquisition {
  private generation = 0;
  private active?: AbortController;
  private bundle?: Map<string, Uint8Array>;

  constructor(
    private readonly reader: ArtifactReader = readFixture,
    private readonly budgetBytes = 64 * 1024,
  ) {}

  status() {
    return {
      ready: this.bundle !== undefined,
      acquiring: this.active !== undefined,
      bytes: [...(this.bundle?.values() ?? [])].reduce(
        (sum, row) => sum + row.byteLength,
        0,
      ),
      budgetBytes: this.budgetBytes,
    };
  }

  lease() {
    if (!this.bundle) throw new Error("LIFE fixture acquisition required");
    return this.generation;
  }

  assertLease(lease: number) {
    if (this.lease() !== lease) throw new Error("LIFE stale artifact lease");
  }

  revoke() {
    this.generation++;
    this.active?.abort();
    this.active = undefined;
    this.bundle = undefined;
  }

  async acquire(consent: unknown, input: unknown = fixtureManifest) {
    if (consent !== "fixture-only")
      throw new Error("LIFE fixture consent required");
    const manifest = validateFixtureManifest(input);
    const size = manifest.artifacts.reduce((sum, item) => sum + item.bytes, 0);
    if (size > this.budgetBytes)
      throw new Error("LIFE artifact budget exceeded");
    if (this.bundle) return { ...this.status(), cached: true };
    if (this.active) throw new Error("LIFE artifact acquisition busy");
    const controller = new AbortController();
    this.active = controller;
    const generation = ++this.generation;
    try {
      const bundle = await withDeadline(
        () => this.readBundle(manifest, controller.signal),
        controller,
        5000,
      );
      controller.signal.throwIfAborted();
      if (generation !== this.generation)
        throw new Error("LIFE stale acquisition");
      this.bundle = bundle;
      this.active = undefined;
      return { ...this.status(), cached: false };
    } finally {
      if (generation === this.generation) this.active = undefined;
    }
  }

  private async readBundle(manifest: ArtifactManifest, signal: AbortSignal) {
    const bundle = new Map<string, Uint8Array>();
    for (const descriptor of manifest.artifacts) {
      signal.throwIfAborted();
      const bytes = await this.reader(descriptor, signal);
      signal.throwIfAborted();
      if (bytes.byteLength !== descriptor.bytes)
        throw new Error("LIFE artifact size mismatch");
      const copy = new Uint8Array(bytes);
      await verifyArtifact(descriptor, copy);
      bundle.set(descriptor.name, copy);
    }
    return bundle;
  }
}
