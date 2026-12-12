import { AstroIcon, aspectIcon } from "./AstroIcon";
import { DualSkyChart } from "./DualSkyChart";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { type AstroProfile } from "../../../utils/astro-db";
import { crossAspects, localProvider } from "../../../utils/astro-providers";
export function AstroCompare({
  profiles,
  instant,
}: {
  profiles: AstroProfile[];
  instant: string;
}) {
  const search = useSearch({ from: "/astro" });
  const navigate = useNavigate({ from: "/astro" });
  const mode = search.compareMode ?? "synastry";
  const first = search.compareFirst ?? "";
  const second = search.compareSecond ?? "";
  const setMode = (m: "synastry" | "transit") =>
    void navigate({
      search: (old) => ({
        ...old,
        compareMode: m === "transit" ? "transit" : undefined,
      }),
    });
  const setFirst = (id: string) =>
    void navigate({
      search: (old) => ({
        ...old,
        compareFirst: id || undefined,
        compareSecond: old.compareSecond === id ? undefined : old.compareSecond,
      }),
    });
  const setSecond = (id: string) =>
    void navigate({
      search: (old) => ({ ...old, compareSecond: id || undefined }),
    });
  const eligible = profiles.filter((p) => p.birthTime && p.utcOffset);
  const a = eligible.find((p) => p.id === first),
    b = eligible.find((p) => p.id === second);
  const birth = (p: AstroProfile) =>
    p.birthDate + "T" + p.birthTime + ":00" + p.utcOffset;
  const x = a ? birth(a) : "",
    y = mode === "transit" ? instant : b ? birth(b) : "";
  const ready = Boolean(x && y && (mode === "transit" || first !== second));
  const result = useQuery({
    queryKey: ["astro-local-comparison", x, y],
    enabled: ready,
    queryFn: async () => {
      const [left, right] = await Promise.all([
        localProvider.sky(x),
        localProvider.sky(y),
      ]);
      return { left, right, aspects: crossAspects(left, right) };
    },
    retry: false,
    staleTime: 60000,
    gcTime: 0,
  });
  const selectClass = "astro-field";
  return (
    <section className="astro-panel space-y-3 rounded-2xl border p-4">
      <h2 className="jardim-editorial text-xl">Encontros celestes</h2>
      <div className="flex gap-2">
        {(["synastry", "transit"] as const).map((m) => (
          <button
            key={m}
            type="button"
            aria-pressed={mode === m}
            className="astro-control"
            onClick={() => setMode(m)}
          >
            {m === "synastry" ? "Sinastria" : "Trânsitos"}
          </button>
        ))}
      </div>
      <label className="block text-sm">
        Mapa natal
        <select
          className={selectClass}
          value={first}
          onChange={(e) => setFirst(e.target.value)}
        >
          <option value="">Selecione um perfil</option>
          {eligible.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      {mode === "synastry" && (
        <label className="block text-sm">
          Segundo mapa
          <select
            className={selectClass}
            value={second}
            onChange={(e) => setSecond(e.target.value)}
          >
            <option value="">Selecione outro perfil</option>
            {eligible
              .filter((p) => p.id !== first)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </label>
      )}
      {mode === "transit" && (
        <p className="text-xs">Céu selecionado: {instant} (UTC)</p>
      )}
      {!ready ? (
        <p className="text-xs">
          Escolha perfis com horário e offset UTC preenchidos.
        </p>
      ) : result.isFetching ? (
        <p>Calculando…</p>
      ) : result.isError ? (
        <p role="alert">Não foi possível calcular os aspectos.</p>
      ) : (
        <div className="space-y-2">
          <p className="text-xs">
            {result.data?.aspects.length ?? 0} aspectos · {a?.name} ×{" "}
            {mode === "transit" ? "Céu selecionado" : b?.name}
          </p>
          {result.data && (
            <DualSkyChart
              left={result.data.left}
              right={result.data.right}
              aspects={result.data.aspects}
              leftLabel={a?.name ?? "Mapa natal"}
              rightLabel={
                mode === "transit"
                  ? "Céu selecionado"
                  : (b?.name ?? "Segundo mapa")
              }
            />
          )}{" "}
          {result.data?.aspects.map((t) => (
            <div key={t.a + t.b + t.name} className="astro-event-row">
              <span style={{ color: t.color }}>
                <AstroIcon
                  name={aspectIcon(t.name)}
                  fallback={t.glyph}
                  size={28}
                />{" "}
                {t.a} × {t.b}
              </span>
              <span>
                {t.name} · {t.deviation.toFixed(1)}°
              </span>
            </div>
          ))}
        </div>
      )}
      <p className="text-xs">
        Cálculo local. Aspectos simbólicos não determinam compatibilidade ou
        acontecimentos. Provider: Astronomy Engine. Nenhum dado enviado a
        serviços externos.
      </p>
    </section>
  );
}
