import { useIntegrations } from "../hooks/useIntegrations";
import { SpotifyIntegration } from "../components/SpotifyIntegration";
import { CultureIntegration } from "../components/CultureIntegration";
export function IntegrationsPage() {
  const state = useIntegrations();
  const { search, history, culture } = state;
  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">Integrações</h1>
      <SpotifyIntegration state={state} />
      <CultureIntegration state={state} />
      {[search.error, history.error, culture.error]
        .filter(Boolean)
        .map((error, i) => (
          <p key={i} role="alert">
            {error?.message}
          </p>
        ))}
    </section>
  );
}
