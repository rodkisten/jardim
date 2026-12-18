import { hasUpdateBlockers } from "../utils/update-guard";
import { useEffect, useState } from "react";
import { registerSW } from "../utils/register-service-worker";
import { Button } from "@rodkisten/girassol/react";
export function PwaStatus() {
  const [offline, setOffline] = useState(false),
    [ready, setReady] = useState(false),
    [update, setUpdate] = useState(false),
    [error, setError] = useState(false);
  const [apply, setApply] = useState<
    ((reload?: boolean) => Promise<void>) | null
  >(null);
  useEffect(() => {
    const online = () => setOffline(!navigator.onLine);
    online();
    const checkUpdate = () => {
      if (!navigator.onLine || document.visibilityState !== "visible") return;
      void navigator.serviceWorker
        ?.getRegistration()
        .then((registration) => registration?.update())
        .catch(() => undefined);
    };
    const manualUpdate = async () => {
      if (hasUpdateBlockers()) {
        window.alert(
          "Aguarde a gravação ou o rascunho ser salvo antes de atualizar.",
        );
        return;
      }
      if (!navigator.onLine) {
        window.alert("Sem conexão para verificar atualizações.");
        return;
      }
      try {
        const registration = await navigator.serviceWorker?.getRegistration();
        if (!registration) {
          window.location.reload();
          return;
        }
        await registration.update();
        if (registration.waiting || registration.installing) setUpdate(true);
        else window.alert("Nenhuma nova versão detectada.");
      } catch {
        window.alert(
          "Não foi possível verificar atualizações. Tente novamente.",
        );
      }
    };
    window.addEventListener("jardim:check-update", manualUpdate);
    const updateTimer = window.setInterval(checkUpdate, 60000);
    document.addEventListener("visibilitychange", checkUpdate);
    window.addEventListener("online", online);
    window.addEventListener("offline", online);
    if ("serviceWorker" in navigator) {
      const fn = registerSW({
        immediate: true,
        onOfflineReady() {
          setReady(true);
        },
        onNeedRefresh() {
          setUpdate(true);
        },
        onRegisterError() {
          setError(true);
        },
      });
      setApply(() => fn);
    }
    return () => {
      window.removeEventListener("jardim:check-update", manualUpdate);
      window.clearInterval(updateTimer);
      document.removeEventListener("visibilitychange", checkUpdate);
      window.removeEventListener("online", online);
      window.removeEventListener("offline", online);
    };
  }, []);
  if (!offline && !ready && !update && !error) return null;
  return (
    <aside
      role="status"
      className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-4 py-2 text-xs"
    >
      <span>
        {offline
          ? "Offline · alterações locais"
          : update
            ? "Nova versão disponível"
            : error
              ? "Não foi possível preparar acesso offline"
              : "Jardim disponível offline"}
      </span>
      {update ? (
        <Button
          size="sm"
          onClick={() => {
            if (hasUpdateBlockers()) {
              window.alert("Aguarde o rascunho ser salvo antes de atualizar.");
              return;
            }
            if (
              window.confirm(
                "Atualizar agora? Seus rascunhos persistidos serão preservados.",
              )
            )
              void apply?.(true);
          }}
        >
          Atualizar
        </Button>
      ) : (
        !offline && (
          <button
            onClick={() => {
              setReady(false);
              setError(false);
            }}
          >
            Fechar
          </button>
        )
      )}
    </aside>
  );
}
