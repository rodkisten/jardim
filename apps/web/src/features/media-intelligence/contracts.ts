/** Capabilities are negotiated independently of the underlying engine. */
export type MediaCapability =
  | 'ocr'
  | 'caption'
  | 'classification'
  | 'entities'
  | 'embedding'
  | 'structured-extraction';

export interface MediaRegion {
  /** Coordinates normalized to the original image dimensions (0–1). */
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  confidence?: number;
}

export interface MediaIntelligenceRequest {
  assetId: string;
  contentHash: string;
  image: Blob;
  languages: readonly string[];
  signal?: AbortSignal;
}

export interface MediaIntelligencePayloads {
  ocr: { text: string; regions?: readonly MediaRegion[]; confidence?: number };
  caption: { text: string };
  classification: { labels: readonly string[] };
  entities: { entities: readonly { type: string; value: string }[] };
  embedding: { vector: readonly number[]; model: string };
  'structured-extraction': { data: unknown };
}

export type MediaIntelligenceResult<K extends MediaCapability = MediaCapability> = {
  [C in K]: {
    capability: C;
    providerId: string;
    providerVersion: string;
    assetId: string;
    contentHash: string;
    payload: MediaIntelligencePayloads[C];
  };
}[K];

export interface MediaIntelligenceProvider<K extends MediaCapability = MediaCapability> {
  readonly id: string;
  readonly version: string;
  readonly execution: 'local' | 'remote';
  readonly capabilities: readonly K[];
  isAvailable(): Promise<boolean>;
  analyze(
    capability: K,
    request: MediaIntelligenceRequest,
  ): Promise<MediaIntelligenceResult<K>>;
  dispose?(): Promise<void>;
}
