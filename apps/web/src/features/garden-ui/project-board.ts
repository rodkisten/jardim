import type { GardenBlock } from "./schema";

export type Project = Extract<
  GardenBlock,
  { type: "project-board" }
>["items"][number];

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("pt-BR");

export function filterProjects(
  items: Project[],
  query: string,
  priority: string,
  status: string,
) {
  const search = normalize(query.trim());
  return items.filter(
    (item) =>
      (!priority || item.priority === priority) &&
      (!status || item.status === status) &&
      (!search ||
        normalize(
          [
            item.name,
            item.description,
            item.details ?? "",
            item.status,
            item.priority,
          ].join(" "),
        ).includes(search)),
  );
}
