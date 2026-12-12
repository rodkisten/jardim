import { describe, expect, it } from "vitest";
import { parseGardenBlock } from "../apps/web/src/features/garden-ui/schema";

describe("Garden study blocks", () => {
  const quiz = {
    version: 1,
    id: "quiz",
    type: "quiz",
    title: "Revisão",
    questions: [
      {
        id: "q1",
        prompt: "Pergunta",
        options: ["A", "B"],
        correctIndex: 1,
        explanation: "Resposta",
      },
    ],
  };
  it("accepts a valid quiz", () =>
    expect(parseGardenBlock(JSON.stringify(quiz)).ok).toBe(true));
  it("rejects invalid answer indexes", () =>
    expect(
      parseGardenBlock(
        JSON.stringify({
          ...quiz,
          questions: [{ ...quiz.questions[0], correctIndex: 2 }],
        }),
      ).ok,
    ).toBe(false));
  it("accepts approximate historical dates", () =>
    expect(
      parseGardenBlock(
        JSON.stringify({
          version: 1,
          id: "history",
          type: "timeline",
          items: [
            { date: "c. 180", title: "Irineu", description: "Regra da fé" },
          ],
        }),
      ).ok,
    ).toBe(true));
});
