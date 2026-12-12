import { describe, expect, it } from "vitest";
import {
  filterProjects,
  type Project,
} from "../apps/web/src/features/garden-ui/project-board";

const items: Project[] = [
  {
    id: "1",
    name: "Orb",
    priority: "P0",
    status: "bloqueado",
    description: "Autorização",
  },
  {
    id: "2",
    name: "Jardim",
    priority: "P1",
    status: "concluído",
    description: "Deploy",
  },
  {
    id: "3",
    name: "Shell",
    priority: "P0",
    status: "em andamento",
    description: "Cache",
    details: "Documentação",
  },
];

describe("project filters", () => {
  it("combines case/accent-insensitive search, priority and status without reordering", () => {
    expect(filterProjects(items, "", "", "")).toEqual(items);
    expect(filterProjects(items, "AUTORIZACAO", "P0", "bloqueado")).toEqual([
      items[0],
    ]);
    expect(filterProjects(items, "documentacao", "P0", "")).toEqual([items[2]]);
    expect(filterProjects(items, "Orb", "P1", "")).toEqual([]);
  });
});
