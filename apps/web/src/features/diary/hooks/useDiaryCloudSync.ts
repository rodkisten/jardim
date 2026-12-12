import { useRef, useState, type MutableRefObject } from "react";
import {
  createComposerCloudScheduler,
  syncComposerGeneration,
} from "../../../utils/composer-cloud-cycle";
import { autoSyncEnabled } from "../../../utils/cloud-sync-auto";

export function useDiaryCloudSync(mounted: MutableRefObject<boolean>) {
  const [cloudStatus, setCloudStatus] = useState("");
  const publishing = useRef(false);
  const cloudAllowed = () =>
    mounted.current &&
    !publishing.current &&
    autoSyncEnabled() &&
    navigator.onLine;
  const cloudScheduler = useRef(
    createComposerCloudScheduler(
      async (value, isCurrent) => {
        const allowed = () => isCurrent() && cloudAllowed();
        if (!allowed()) return;
        setCloudStatus("Sincronizando rascunho…");
        const result = await syncComposerGeneration(value, allowed);
        if (allowed())
          setCloudStatus(
            result === "conflict"
              ? "Conflito na nuvem; cópia local preservada"
              : "Rascunho local preservado",
          );
      },
      () => {
        if (mounted.current)
          setCloudStatus("Nuvem indisponível; cópia local preservada");
      },
    ),
  );
  return {
    cloudStatus,
    setCloudStatus,
    publishing,
    cloudAllowed,
    cloudScheduler,
  };
}
