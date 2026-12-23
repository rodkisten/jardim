export interface PreloadConnection {
  saveData?: boolean;
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
}

export interface PreloadEnvironment {
  online: boolean;
  visible: boolean;
  connection?: PreloadConnection;
}

export interface PreloadFile {
  filename: string;
  additions: number;
  deletions: number;
}

export function isImmutableCommit(url: string, kind: string): boolean {
  if (kind !== "commit") return false;

  try {
    const parsed = new URL(url);

    return (
      parsed.protocol === "https:" &&
      parsed.hostname === "github.com" &&
      /^\/[^/]+\/[^/]+\/commit\/[a-f0-9]{40}\/?$/i.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

function isRestrictedConnection(connection: PreloadConnection): boolean {
  return (
    connection.saveData === true ||
    connection.effectiveType === "slow-2g" ||
    connection.effectiveType === "2g"
  );
}

function isSlowConnection(connection: PreloadConnection): boolean {
  const { effectiveType, downlink, rtt } = connection;

  return (
    effectiveType === "3g" ||
    (downlink !== undefined && downlink < 2) ||
    (rtt !== undefined && rtt > 300)
  );
}

export function preloadBudget(environment: PreloadEnvironment): number {
  const { online, visible, connection } = environment;

  if (!online || !visible) return 0;
  if (!connection) return 1;
  if (isRestrictedConnection(connection)) return 0;

  return isSlowConnection(connection) ? 1 : 2;
}

export function isPreloadCandidate(file: PreloadFile): boolean {
  const changes = file.additions + file.deletions;

  if (!Number.isFinite(changes) || changes <= 0 || changes > 500) {
    return false;
  }

  return !(
    /(?:^|\/)(?:dist|vendor|node_modules|generated)\//i.test(file.filename) ||
    /(?:lock\.yaml|lock\.json|\.lock|\.min\.js|\.map)$/i.test(file.filename)
  );
}

export function neighborCandidates<T extends PreloadFile>(
  files: readonly T[],
  index: number,
  direction: number,
  budget: number,
): T[] {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= files.length ||
    budget <= 0
  ) {
    return [];
  }

  const step = direction < 0 ? -1 : 1;

  return [files[index + step], files[index - step]]
    .filter((file): file is T => file !== undefined && isPreloadCandidate(file))
    .slice(0, budget);
}
