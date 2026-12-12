import { Button, Card, CardContent, Input } from "@rodkisten/girassol/react";
import { isPreview } from "../../../utils/preview";
import type { useIntegrations } from "../hooks/useIntegrations";
export function SpotifyIntegration({
  state,
}: {
  state: ReturnType<typeof useIntegrations>;
}) {
  const { id, setId, status, action, configure, message, setMessage, history } =
    state;
  return (
    <Card>
      <CardContent className="space-y-3">
        <h2 className="font-semibold">Spotify</h2>
        {isPreview && (
          <p
            role="status"
            className="rounded-lg border border-border p-3 text-sm"
          >
            Este preview usa armazenamento local e não possui API de
            autenticação. Para conectar sua conta, abra o{" "}
            <a
              className="text-primary underline"
              href="https://jardim.migos.club"
            >
              Jardim em produção
            </a>
            . A importação JSON continua disponível aqui.
          </p>
        )}
        {!isPreview && (
          <>
            <p>
              {status.data?.spotify.connected
                ? "Conectado"
                : status.data?.spotify.configured
                  ? "Pronto para conectar"
                  : "Configuração pendente"}
            </p>
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                setMessage("");
                configure.mutate();
              }}
            >
              <Input
                aria-label="Client ID"
                value={id}
                onChange={(e) => setId(e.target.value)}
                placeholder={status.data?.spotify.clientId || "Client ID"}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
              <Button
                type="submit"
                disabled={configure.isPending || action.isPending}
              >
                {configure.isPending
                  ? "Conectando…"
                  : "Salvar e conectar ao Spotify"}
              </Button>
              {configure.error && (
                <p role="alert" className="text-sm text-destructive">
                  {configure.error.message}
                </p>
              )}
            </form>
            {status.data?.spotify.missing === "encryption_key" && (
              <p role="alert" className="text-sm text-destructive">
                Falta configurar INTEGRATION_KEY no servidor.
              </p>
            )}
            {message && <p role="status">{message}</p>}
            {[status.error, configure.error, action.error]
              .filter(Boolean)
              .map((error, i) => (
                <p key={i} role="alert" className="text-sm text-destructive">
                  {error?.message}
                </p>
              ))}
            <p className="break-all text-xs">
              {status.data?.spotify.redirectUri ||
                location.origin + "/v2/spotify/callback"}
            </p>
            {status.data?.spotify.connected ? (
              <>
                <Button
                  disabled={action.isPending}
                  onClick={() => action.mutate("sync")}
                >
                  Importar recentes
                </Button>
                <Button
                  variant="outline"
                  disabled={action.isPending}
                  onClick={() => action.mutate("disconnect")}
                >
                  Desconectar
                </Button>
              </>
            ) : (
              <Button
                disabled={action.isPending || !status.data?.spotify.configured}
                onClick={() => action.mutate("start")}
              >
                Conectar Spotify
              </Button>
            )}
          </>
        )}
        <label className="block text-sm">
          Importar histórico JSON
          <input
            type="file"
            accept=".json,application/json"
            disabled={history.isPending}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) history.mutate(file);
              e.target.value = "";
            }}
          />
        </label>
      </CardContent>
    </Card>
  );
}
