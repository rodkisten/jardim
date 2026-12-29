import { isValid, parseISO } from "date-fns";
import { z } from "zod";

export const precisionSchema = z.enum([
  "day",
  "month",
  "year",
  "range",
  "unknown",
]);
export type Precision = z.infer<typeof precisionSchema>;

function validDay(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && isValid(parseISO(value));
}

export const temporalSchema = z
  .object({
    precision: precisionSchema,
    value: z.string().max(10),
    end: z.string().max(10),
    approximate: z.boolean(),
  })
  .refine((date) => {
    switch (date.precision) {
      case "unknown":
        return date.value === "" && date.end === "";
      case "day":
        return validDay(date.value) && date.end === "";
      case "month":
        return /^\d{4}-(0[1-9]|1[0-2])$/.test(date.value) && date.end === "";
      case "year":
        return /^[1-9]\d{3}$/.test(date.value) && date.end === "";
      case "range":
        return (
          validDay(date.value) && validDay(date.end) && date.value <= date.end
        );
    }
  }, "Data inválida");

export type LifeTemporal = z.infer<typeof temporalSchema>;

export function describeDate(date: LifeTemporal) {
  if (date.precision === "unknown") return "Sem data";
  const label =
    date.precision === "range" ? date.value + " a " + date.end : date.value;
  return date.approximate ? "Por volta de " + label : label;
}
