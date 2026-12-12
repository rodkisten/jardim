import { Users } from "lucide-react";
import { historicalOffsets } from "../../../utils/astro-geography";
import { AstroCityPicker } from "./AstroCityPicker";
import { AstroProfileFields } from "./AstroProfileFields";
import type { useAstroProfileForm } from "../hooks/useAstroProfileForm";

export function AstroProfileForm({
  state,
  editing,
  selectedExists,
  onCancel,
}: {
  state: ReturnType<typeof useAstroProfileForm>;
  editing?: string;
  selectedExists: boolean;
  onCancel: () => void;
}) {
  const { form, setForm, busy, save, reset, message } = state;
  const offsets = historicalOffsets(
    form.birthDate,
    form.birthTime,
    form.timezone,
  );

  return (
    <section className="astro-panel space-y-3 rounded-2xl border p-4">
      <h2 className="flex items-center gap-2 jardim-editorial text-xl">
        <Users className="size-5" />{" "}
        {editing ? "Editar perfil" : "Novo perfil astral"}
      </h2>
      <form
        className="space-y-3"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <AstroCityPicker
          onSelect={(city) =>
            setForm((previous) => ({
              ...previous,
              city: city.label,
              latitude: String(city.latitude),
              longitude: String(city.longitude),
              timezone: city.timezone,
              utcOffset: "",
            }))
          }
        />
        <AstroProfileFields form={form} setForm={setForm} />
        <details className="astro-advanced">
          <summary>Coordenadas e fuso horário</summary>
          <div className="space-y-3 pt-3">
            <AstroProfileFields form={form} setForm={setForm} advanced />
          </div>
        </details>
        {form.timezone && form.birthDate && form.birthTime && (
          <div className="space-y-2 text-xs">
            {offsets.length ? (
              offsets.map((offset) => (
                <button
                  key={offset}
                  type="button"
                  className="astro-control"
                  onClick={() =>
                    setForm((previous) => ({ ...previous, utcOffset: offset }))
                  }
                >
                  Usar UTC{offset}
                </button>
              ))
            ) : (
              <p>Horário inexistente ou fuso inválido. Confira os dados.</p>
            )}
            {offsets.length > 1 && (
              <p>Horário ambíguo: escolha o offset correto.</p>
            )}
          </div>
        )}
        <label className="flex gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.self}
            onChange={(event) =>
              setForm((previous) => ({
                ...previous,
                self: event.target.checked,
              }))
            }
          />{" "}
          Meu perfil
        </label>
        <button
          className="astro-control astro-control-primary"
          disabled={busy || (!!editing && !selectedExists)}
          type="submit"
        >
          Guardar perfil
        </button>
        {editing && (
          <button
            className="astro-control"
            type="button"
            onClick={() => {
              onCancel();
              reset();
            }}
          >
            Cancelar
          </button>
        )}
      </form>
      <p role="status" className="text-xs">
        {message}
      </p>
      <p className="text-xs">
        Perfis locais, não criptografados pelo Jardim. A busca externa envia
        somente o texto da cidade. Cadastre outras pessoas com consentimento.
      </p>
    </section>
  );
}
