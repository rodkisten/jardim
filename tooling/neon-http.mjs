/** Neon HTTP uses a regional API hostname, not the PostgreSQL hostname. */
export function neonSqlEndpoint(hostname) {
  const host = hostname.toLowerCase();
  if (!/^[a-z0-9-]+\.(?:[a-z0-9-]+\.)+neon\.tech$/.test(host)) {
    throw new Error("invalid_neon_hostname");
  }
  return "https://" + host.replace(/^[^.]+\./, "api.") + "/sql";
}

export function safeSqlState(body) {
  const code = body?.code;
  return typeof code === "string" && /^[A-Z0-9]{5}$/.test(code)
    ? code
    : "unavailable";
}

export function neonSqlRequest(connection, hostname, query, fetcher = fetch) {
  const batch = Array.isArray(query);
  const headers = {
    "Content-Type": "application/json",
    "Neon-Connection-String": connection,
    "Neon-Raw-Text-Output": "false",
    "Neon-Array-Mode": "false",
    ...(batch
      ? {
          "Neon-Batch-Isolation-Level": "ReadCommitted",
          "Neon-Batch-Read-Only": "false",
          "Neon-Batch-Deferrable": "false",
        }
      : {}),
  };
  return fetcher(neonSqlEndpoint(hostname), {
    method: "POST",
    headers,
    body: JSON.stringify(batch ? { queries: query } : query),
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
}

export async function diagnosticSqlState(response) {
  try {
    return safeSqlState(await response.json());
  } catch {
    return "unavailable";
  }
}
