import {
  acousticDimensions,
  acousticLabels,
  acousticFeatureId,
} from "../../../utils/harmonia-features";
import {
  selectedFeature,
  type HarmoniaTrack,
} from "../../../utils/harmonia-catalog";
import { HarmoniaFeatureEditor } from "./HarmoniaFeatureEditor";
import { Button } from "../../../components/ui/button";
import { musicDB } from "../../../utils/music-insights-local";
import { useState } from "react";

export function HarmoniaTrackProfile({ track }: { track: HarmoniaTrack }) {
  const [error, setError] = useState("");
  const spotify = /^spotify:track:([A-Za-z0-9]{22})$/.exec(track.id)?.[1];
  return (
    <article className="space-y-3 rounded-xl border border-border bg-background/40 p-3">
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">Perfil da faixa</p>
        <h4 className="break-words text-lg font-semibold">{track.title}</h4>
        <p className="break-words text-sm text-muted-foreground">
          {track.artist}
          {track.album && " · " + track.album}
        </p>
        {spotify && (
          <a
            className="text-xs text-primary underline"
            href={"https://open.spotify.com/track/" + spotify}
            target="_blank"
            rel="noreferrer"
          >
            Abrir Spotify
          </a>
        )}
        <details className="mt-2 text-xs text-muted-foreground">
          <summary>Identificador para importação de atributos</summary>
          <code className="block break-all">{track.id}</code>
        </details>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg bg-muted/40 p-2">
          <strong className="text-xl tabular-nums">{track.plays}</strong>
          <p className="text-xs text-muted-foreground">Escutas registradas</p>
        </div>
        <div className="rounded-lg bg-muted/40 p-2">
          <strong className="text-xl tabular-nums">
            {track.knownDuration
              ? Math.round(track.playedMs / 60000) + " min"
              : "—"}
          </strong>
          <p className="text-xs text-muted-foreground">
            Duração conhecida: {track.knownDuration}/{track.plays}
          </p>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Primeira escuta observada:{" "}
        {new Date(track.first).toLocaleDateString("pt-BR")} · última:{" "}
        {new Date(track.last).toLocaleDateString("pt-BR")}
      </p>
      <div className="grid grid-cols-2 gap-2">
        {acousticDimensions.map((dimension) => {
          const feature = selectedFeature(track, dimension);
          return (
            <div
              key={dimension}
              className="min-w-0 rounded-md border border-border p-2"
            >
              <p className="text-xs text-muted-foreground">
                {acousticLabels[dimension]}
              </p>
              <strong className="tabular-nums">
                {feature
                  ? feature.value.toLocaleString("pt-BR", {
                      maximumFractionDigits: 2,
                    })
                  : "—"}
              </strong>
              {feature && (
                <p
                  className="truncate text-xs text-muted-foreground"
                  title={
                    feature.provider +
                    " · " +
                    (feature.model ?? "modelo desconhecido")
                  }
                >
                  {feature.provider} · {feature.model ?? "sem modelo"}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <HarmoniaFeatureEditor key={track.id} trackId={track.id} />
      {track.features.length > 0 && (
        <details className="space-y-2 rounded-lg border border-border p-2">
          <summary className="text-sm">
            Observações e procedência ({track.features.length})
          </summary>
          {track.features.map((feature) => (
            <div
              key={acousticFeatureId(feature)}
              className="flex items-start justify-between gap-2 border-t border-border py-2 text-xs"
            >
              <div className="min-w-0 break-words">
                <p>
                  {acousticLabels[feature.dimension]}: {feature.value}
                </p>
                <p className="text-muted-foreground">
                  {feature.provider} · {feature.model ?? "sem modelo"} ·{" "}
                  {feature.method} ·{" "}
                  {new Date(feature.observedAt).toLocaleDateString("pt-BR")}
                </p>
              </div>
              {feature.provider === "manual" && feature.method === "manual" && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    void musicDB.acousticFeatures
                      .delete(acousticFeatureId(feature))
                      .catch(() => setError("Não foi possível remover."));
                  }}
                >
                  Remover
                </Button>
              )}
            </div>
          ))}
          {error && (
            <p role="status" className="text-xs">
              {error}
            </p>
          )}
        </details>
      )}
    </article>
  );
}
