import { type LifeTemporal } from "@rodkisten/jardim-contracts/life";
export {
  precisionSchema,
  temporalSchema,
  type Precision,
  type LifeTemporal,
} from "@rodkisten/jardim-contracts/life";

export function describeDate(date: LifeTemporal) {
  if (date.precision === "unknown") return "Sem data";
  const label =
    date.precision === "range" ? date.value + " a " + date.end : date.value;
  return date.approximate ? "Por volta de " + label : label;
}
