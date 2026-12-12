import { Sun } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import type { AstroProfile } from "../../../utils/astro-db";
import { deleteAstroProfile } from "../services/astro-profile";
import { SkyChart } from "./SkyChart";

export function AstroProfileList({
  profiles,
  loading,
  error,
  currentChart,
  onEdit,
  onError,
}: {
  profiles: AstroProfile[];
  loading: boolean;
  error: string;
  currentChart?: string;
  onEdit: (profile: AstroProfile) => void;
  onError: (message: string) => void;
}) {
  const navigate = useNavigate({ from: "/astro" });
  return (
    <section className="space-y-3">
      <h2 className="jardim-editorial text-xl">Seus mapas</h2>
      {loading ? (
        <p>Carregando…</p>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : (
        profiles.map((profile) => (
          <article key={profile.id} className="astro-profile-entry space-y-2">
            <h3 className="flex gap-2">
              <Sun className="size-5" />
              {profile.name}
              {profile.self ? " · Meu perfil" : ""}
            </h3>
            <p className="text-sm">
              {profile.birthDate} ·{" "}
              {profile.birthTime || "Horário desconhecido"} · {profile.city}
            </p>
            {profile.birthTime && profile.utcOffset ? (
              <div className="space-y-2">
                <button
                  type="button"
                  className="astro-control"
                  aria-expanded={currentChart === profile.id}
                  onClick={() =>
                    void navigate({
                      resetScroll: false,
                      search: (old) => ({
                        ...old,
                        view: "maps",
                        chart:
                          currentChart === profile.id ? undefined : profile.id,
                        atlasKind: undefined,
                        atlasLabel: undefined,
                      }),
                    })
                  }
                >
                  {currentChart === profile.id
                    ? "Recolher mapa"
                    : "Explorar mapa natal"}
                </button>
                {currentChart === profile.id && (
                  <SkyChart
                    instant={
                      profile.birthDate +
                      "T" +
                      profile.birthTime +
                      ":00" +
                      profile.utcOffset
                    }
                    natal
                    chartId={profile.id}
                    latitude={profile.latitude}
                    longitude={profile.longitude}
                  />
                )}
              </div>
            ) : (
              <p className="text-xs">
                Informe horário e offset UTC para calcular as posições natais.
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                className="astro-control"
                onClick={() => onEdit(profile)}
              >
                Editar
              </button>
              <button
                type="button"
                className="astro-control"
                onClick={() => {
                  if (confirm("Excluir perfil local?")) {
                    void deleteAstroProfile(profile.id).catch(() =>
                      onError("Não foi possível excluir."),
                    );
                  }
                }}
              >
                Excluir
              </button>
            </div>
          </article>
        ))
      )}
    </section>
  );
}
