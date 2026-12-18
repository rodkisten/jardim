export type GatewayAuthMode = "session" | "service";

export function gatewayAuthMode(
  pathname: string,
  method: string,
): GatewayAuthMode {
  if (method === "POST") {
    if (
      [
        "/v1/events/batch",
        "/v2/inbox/events",
        "/v2/faith/publications",
        "/faith/publications",
      ].includes(pathname)
    ) {
      return "service";
    }
  }

  if (
    method === "GET" &&
    /^\/v2\/faith\/publications\/(?:fides-et-ratio|sacra-scriptura|bibliotheca)\/[a-z0-9][a-z0-9-]{0,79}$/.test(
      pathname,
    )
  ) {
    return "service";
  }

  if (
    method === "PUT" &&
    /^\/v2\/diary\/automated\/\d{4}-\d{2}-\d{2}\/(?:morning|evening)$/.test(
      pathname,
    )
  ) {
    return "service";
  }

  if (
    ["GET", "PUT"].includes(method) &&
    /^\/v2\/publications\/[a-z0-9][a-z0-9-]{0,79}$/.test(pathname)
  ) {
    return "service";
  }

  return "session";
}
