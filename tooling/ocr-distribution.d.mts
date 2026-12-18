export const ocrFiles: Readonly<Record<string, string>>;

export function readOcrAsset(name: string): Buffer;

export function writeOcrDistribution(output: string): Promise<void>;
