import { useQuery } from "@tanstack/react-query";
import { LifeWorkspace } from "./LifeWorkspace";

async function readSession() {
  const response = await fetch("/v2/auth/session", {
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!response.ok) return false;
  const data: unknown = await response.json();
  return (
    typeof data === "object" &&
    data !== null &&
    "authenticated" in data &&
    data.authenticated === true
  );
}

export function LifePage() {
  const enabled = import.meta.env.VITE_LIFE_ALPHA === "true";
  const session = useQuery({
    queryKey: ["life", "session"],
    queryFn: readSession,
    enabled: enabled && typeof window !== "undefined",
    retry: false,
  });
  if (!enabled) {
    return <p className="p-4">LIFE ainda não está habilitado.</p>;
  }
  if (session.isError || session.data !== true) {
    return (
      <p className="p-4">Entre no Jardim para acessar o LIFE experimental.</p>
    );
  }
  return <LifeWorkspace />;
}
