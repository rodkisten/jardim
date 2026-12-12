import posthog from "posthog-js";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { z } from "@rodkisten/jardim-contracts";
import {
  Status,
  Results,
  importSpotify,
  integrationRequest,
} from "../../../utils/integrations";
import { db } from "../../../utils/db";
import { isPreview } from "../../../utils/preview";
export function useIntegrations() {
  const client = useQueryClient(),
    [id, setId] = useState(""),
    [q, setQ] = useState(""),
    [title, setTitle] = useState(""),
    [kind, setKind] = useState("filme"),
    [message, setMessage] = useState(""),
    [selected, setSelected] = useState<
      z.infer<typeof Results>["results"][number] | null
    >(null);
  const status = useQuery({
    queryKey: ["integrations"],
    queryFn: async () =>
      Status.parse(await integrationRequest("/v2/integrations")),
    retry: false,
    enabled: !isPreview,
  });
  const action = useMutation({
    mutationFn: async (action: "start" | "sync" | "disconnect") => {
      const data = await integrationRequest(
        action === "disconnect" ? "/v2/spotify" : "/v2/spotify/" + action,
        { method: action === "disconnect" ? "DELETE" : "POST" },
      );
      if (action === "start") {
        const url = z.string().url().parse(data.url);
        if (new URL(url).origin !== "https://accounts.spotify.com")
          throw new Error("Destino OAuth inválido.");
        location.assign(url);
      }
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: ["integrations"] });
      setMessage("Operação concluída.");
    },
  });
  const configure = useMutation({
    mutationFn: async () => {
      const value = id.trim() || status.data?.spotify.clientId || "";
      if (!/^[a-fA-F0-9]{32}$/.test(value))
        throw Error("Informe um Client ID hexadecimal de 32 caracteres.");
      await integrationRequest("/v2/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spotifyClientId: value }),
      });
      posthog.capture("jardim_spotify_connect", { stage: "preferences_saved" });
      const current = Status.parse(
        await integrationRequest("/v2/integrations"),
      );
      client.setQueryData(["integrations"], current);
      if (!current.spotify.configured)
        throw Error(
          "Spotify indisponível: verifique INTEGRATION_KEY no servidor.",
        );
      posthog.capture("jardim_spotify_connect", { stage: "configured" });
      const data = await integrationRequest("/v2/spotify/start", {
        method: "POST",
      });
      const url = z.string().url().parse(data.url);
      if (new URL(url).origin !== "https://accounts.spotify.com")
        throw Error("Destino OAuth inválido.");
      posthog.capture("jardim_spotify_connect", { stage: "redirect" });
      location.assign(url);
    },
    onError: () =>
      posthog.capture("jardim_spotify_connect", { stage: "failed" }),
  });
  const search = useMutation({
    mutationFn: async () =>
      Results.parse(
        await integrationRequest("/v2/tmdb/search?q=" + encodeURIComponent(q)),
      ),
  });
  const history = useMutation({
    mutationFn: importSpotify,
    onSuccess: (r) =>
      setMessage(
        r.added +
          " importados; " +
          r.skipped +
          " existentes; " +
          r.invalid +
          " inválidos.",
      ),
  });
  const culture = useMutation({
    mutationFn: async () =>
      db.plant({
        title: (kind === "filme" ? "Filme" : "Série") + " · " + title.trim(),
        body: selected
          ? "https://www.themoviedb.org/" + selected.type + "/" + selected.id
          : "Registro cultural manual",
        tags: ["cultura", kind],
      }),
    onSuccess: () => {
      setTitle("");
      setSelected(null);
      setMessage("Registro cultural guardado.");
    },
  });
  return {
    id,
    setId,
    q,
    setQ,
    title,
    setTitle,
    kind,
    setKind,
    message,
    setMessage,
    selected,
    setSelected,
    status,
    action,
    configure,
    search,
    history,
    culture,
  };
}
