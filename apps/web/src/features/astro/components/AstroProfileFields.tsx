import type { Dispatch, SetStateAction } from "react";

export const profileFields = [
  { key: "name", label: "Nome", type: "text", required: true },
  {
    key: "birthDate",
    label: "Data de nascimento",
    type: "date",
    required: true,
  },
  {
    key: "birthTime",
    label: "Horário (opcional)",
    type: "time",
    required: false,
  },
  { key: "city", label: "Cidade de nascimento", type: "text", required: true },
  {
    key: "latitude",
    label: "Latitude (opcional)",
    type: "text",
    required: false,
  },
  {
    key: "longitude",
    label: "Longitude (opcional)",
    type: "text",
    required: false,
  },
  {
    key: "timezone",
    label: "Fuso IANA (ex. America/Sao_Paulo)",
    type: "text",
    required: false,
  },
  {
    key: "utcOffset",
    label: "Offset UTC histórico, ex. -03:00",
    type: "text",
    required: false,
  },
] as const;

export type AstroProfileForm = {
  name: string;
  birthDate: string;
  birthTime: string;
  city: string;
  latitude: string;
  longitude: string;
  utcOffset: string;
  timezone: string;
  self: boolean;
};

export function AstroProfileFields({
  form,
  setForm,
  advanced = false,
}: {
  form: AstroProfileForm;
  setForm: Dispatch<SetStateAction<AstroProfileForm>>;
  advanced?: boolean;
}) {
  const fields = profileFields.filter(
    ({ key }) =>
      ["name", "birthDate", "birthTime", "city"].includes(key) !== advanced,
  );
  return (
    <>
      {fields.map((field) => (
        <label key={field.key} className="block text-sm">
          {field.label}
          <input
            className="astro-field"
            type={field.type}
            required={field.required}
            value={form[field.key]}
            onChange={(event) =>
              setForm((previous) => ({
                ...previous,
                [field.key]: event.target.value,
                ...(["birthDate", "birthTime", "timezone", "city"].includes(
                  field.key,
                )
                  ? { utcOffset: "" }
                  : {}),
                ...(field.key === "city"
                  ? { latitude: "", longitude: "", timezone: "" }
                  : {}),
              }))
            }
          />
        </label>
      ))}
    </>
  );
}
