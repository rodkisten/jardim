import { describe, expect, it } from "vitest";
import {
  dailyProper,
  missalEntries,
  missalOptions,
  missalProvider,
  parseMissalEdition,
} from "../apps/web/src/features/faith/lib/missal";
import type { FaithData } from "../apps/web/src/utils/faith";

const edition = {
  version: 1,
  title: "Edição de teste",
  edition: "Fixture",
  locale: "pt-BR",
  attribution: "Fixture sintética",
  rights: "Texto sintético original para testes",
  entries: [
    {
      id: "a",
      section: "initial",
      title: "Exemplo",
      kind: "rubric",
      text: "Texto sintético",
    },
    {
      id: "b",
      section: "initial",
      title: "Exemplo",
      kind: "prayer",
      text: "Texto para o dia",
      date: "2026-12-13",
    },
    {
      id: "c",
      section: "eucharist",
      title: "Exemplo",
      kind: "prayer",
      text: "Opção A",
      option: "A",
    },
    {
      id: "d",
      section: "eucharist",
      title: "Exemplo",
      kind: "prayer",
      text: "Opção B",
      option: "B",
    },
  ],
};
const parse = (value: unknown) => parseMissalEdition(JSON.stringify(value));
const date = "2026-12-13";
const data: FaithData = {
  date,
  calendar: {
    status: "available",
    source: "https://liturgia.up.railway.app/v2/?dia=13&mes=12&ano=2026",
    prayers: {
      coleta: "Coleta sintética",
      oferendas: "Oferendas sintéticas",
      comunhao: "Após comunhão",
    },
    antiphons: { entrada: "Entrada sintética", comunhao: "Antífona sintética" },
  },
  readings: { status: "unavailable" },
  saints: { status: "unavailable" },
  rosary: { type: "", mysteries: [], prayers: {} },
};

describe("Missal: local edition and calendar", () => {
  it("preserves imported ordering and excludes the proper of another date", () => {
    const parsed = parse(edition);
    expect(
      missalEntries(parsed, "initial", date).map((entry) => entry.id),
    ).toEqual(["a", "b"]);
    expect(
      missalEntries(parsed, "initial", "2026-12-14").map((entry) => entry.id),
    ).toEqual(["a"]);
  });

  it("never selects a Eucharistic prayer automatically", () => {
    const parsed = parse(edition);
    expect(missalOptions(parsed, date)).toEqual(["A", "B"]);
    expect(missalEntries(parsed, "eucharist", date)).toEqual([]);
    expect(
      missalEntries(parsed, "eucharist", date, "B").map((entry) => entry.id),
    ).toEqual(["d"]);
  });

  it("rejects missing provenance, duplicated identifiers and invalid dates", () => {
    expect(() => parse({ ...edition, rights: "" })).toThrow();
    expect(() =>
      parse({ ...edition, entries: [edition.entries[0], edition.entries[0]] }),
    ).toThrow();
    expect(() =>
      parse({
        ...edition,
        entries: [{ ...edition.entries[0], date: "2026-02-30" }],
      }),
    ).toThrow();
    expect(() =>
      parse({ ...edition, entries: [{ ...edition.entries[0], option: "A" }] }),
    ).toThrow();
  });

  it("uses the provider prayers and antiphons in the corresponding sections", () => {
    expect(
      dailyProper(data, date, "initial").map((entry) => entry.content),
    ).toEqual(["Entrada sintética", "Coleta sintética"]);
    expect(
      dailyProper(data, date, "eucharist").map((entry) => entry.content),
    ).toEqual(["Oferendas sintéticas"]);
    expect(
      dailyProper(data, date, "communion").map((entry) => entry.content),
    ).toEqual(["Antífona sintética", "Após comunhão"]);
    expect(dailyProper(data, date, "final")).toEqual([]);
  });

  it("does not misrepresent a stale or invalid calendar", () => {
    expect(dailyProper(data, "2026-12-14", "initial")).toEqual([]);
    expect(
      dailyProper(
        { ...data, calendar: { status: "unavailable" } },
        date,
        "initial",
      ),
    ).toEqual([]);
    expect(
      dailyProper(
        {
          ...data,
          calendar: {
            ...data.calendar,
            prayers: { coleta: 42 },
            antiphons: [],
          },
        },
        date,
        "initial",
      ),
    ).toEqual([]);
  });

  it("only links to the expected HTTPS provider for the selected day", () => {
    expect(missalProvider(data, date)).toContain(
      "https://liturgia.up.railway.app/",
    );
    expect(missalProvider(data, "2026-12-14")).toBeUndefined();
    expect(
      missalProvider(
        {
          ...data,
          calendar: { ...data.calendar, source: "javascript:alert(1)" },
        },
        date,
      ),
    ).toBeUndefined();
  });
});
