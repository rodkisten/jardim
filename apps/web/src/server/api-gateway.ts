import { gatewayAuthMode } from "./gateway-auth-policy";
import type { Backend } from "./private-transport";

export async function gatewayRequest(
  request: Request,
  backend?: Backend,
): Promise<Response | undefined> {
  const url = new URL(request.url);
  const serviceAuth =
    gatewayAuthMode(url.pathname, request.method) === "service";
  if (url.pathname === "/auth/login" && request.method === "GET") {
    return new Response(
      `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Entrar · Jardim</title><body><main><h1>O jardim do Rod</h1><p>Entre com sua senha do Jardim.</p><form method="post" action="/auth/login"><label>Senha <input type="password" name="password" autocomplete="current-password" required></label><button type="submit">Entrar</button></form></main></body></html>`,
      {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "private, no-store",
          "Content-Security-Policy":
            "default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
        },
      },
    );
  }
  const login = url.pathname === "/auth/login";
  const logout = url.pathname === "/auth/logout";
  const api = /^\/(?:v1|v2|faith|ocr)\//.test(url.pathname);
  const backendResource =
    request.method === "GET" &&
    ["/health", "/downloads/jardim-youtube.user.js"].includes(url.pathname);

  if (!login && !logout && !api && !backendResource) return;
  const headers = { "Cache-Control": "private, no-store" };
  if (!backend)
    return Response.json(
      { error: "Backend indisponível" },
      { status: 503, headers },
    );
  if (
    !["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"].includes(request.method)
  )
    return Response.json(
      { error: "Método inválido" },
      { status: 405, headers },
    );
  if (
    !serviceAuth &&
    !["GET", "HEAD"].includes(request.method) &&
    request.headers.get("origin") !== url.origin
  )
    return Response.json(
      { error: "Origem inválida" },
      { status: 403, headers },
    );
  const forwarded = new Headers();

  if (serviceAuth) {
    const authorization = request.headers.get("authorization");

    if (authorization) {
      forwarded.set("authorization", authorization);
    }
  }
  for (const name of [
    "accept",
    "content-type",
    "range",
    "if-none-match",
    "origin",
  ]) {
    const value = request.headers.get(name);
    if (value) forwarded.set(name, value);
  }
  const token = request.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)__Host-jardim=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (
    !serviceAuth &&
    !["GET", "HEAD"].includes(request.method) &&
    !login &&
    !token
  )
    return Response.json(
      { error: "Autenticação necessária" },
      { status: 401, headers },
    );
  if (token && !serviceAuth) {
    forwarded.set("cookie", "__Host-jardim=" + token);
  }
  const ip = request.headers.get("CF-Connecting-IP");
  if (ip) forwarded.set("CF-Connecting-IP", ip);
  const response = await backend.fetch(
    new Request(request, { headers: forwarded, redirect: "manual" }),
  );
  const output = new Headers(response.headers);
  output.set("Cache-Control", "private, no-store");
  output.delete("access-control-allow-origin");
  output.delete("access-control-allow-credentials");
  if (!login && !logout) output.delete("set-cookie");
  const location = output.get("location");
  if (location && new URL(location, url).origin !== url.origin) {
    await response.body?.cancel();
    return Response.json(
      { error: "Redirecionamento não permitido" },
      { status: 502, headers },
    );
  }
  return new Response(response.body, {
    status: response.status,
    headers: output,
  });
}
