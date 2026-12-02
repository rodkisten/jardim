export function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return (
      '{' +
      Object.keys(record)
        .filter((key) => record[key] !== undefined)
        .sort()
        .map((key) => JSON.stringify(key) + ':' + canonical(record[key]))
        .join(',') +
      '}'
    );
  }
  return JSON.stringify(value) ?? 'null';
}

/** Equality of the immediately succeeding revision is convergence, not proof of request identity. */
export function matchesAcknowledgement(
  mutation: { expectedRevision: number; deleted: boolean; payload: unknown },
  record: { revision: string; deleted: boolean; payload: unknown },
) {
  return (
    BigInt(record.revision) === BigInt(mutation.expectedRevision) + 1n &&
    record.deleted === mutation.deleted &&
    canonical(record.payload) === canonical(mutation.payload)
  );
}
