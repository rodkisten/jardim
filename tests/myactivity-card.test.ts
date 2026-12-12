import { expect, test } from "vitest";
import { Window } from "happy-dom";
import { myActivityCard } from "@rodkisten/jardim-capture";

test("extracts Wiz card data from an anonymized snapshot shape", () => {
  const doc = new Window({ url: "https://myactivity.google.com/myactivity" })
    .document;
  doc.body.innerHTML =
    '<c-wiz data-date="20261125"><div jsname="MFYZYe" role="listitem"><span jsname="eo0svb">Chrome</span><div jsname="r4nke">Visitou <a jsname="eLJrl" href="https://www.google.com/url?q=https%3A%2F%2Fdocs.example.org%2Fguide%3Fsecret%3D1">Guia</a></div><div jsname="vjl09e">11:18 • Detalhes</div></div></c-wiz>';
  const result = myActivityCard(
    doc.querySelector('[role="listitem"]')! as unknown as Element,
  );
  expect(result).toMatchObject({
    day: "20261125",
    time: "11:18",
    product: "Chrome",
    detail: "Visitou Guia",
    url: "https://docs.example.org/guide",
  });
  expect(new Date(result!.observedAt).getHours()).toBe(11);
  expect(result!.url).not.toContain("secret");
});
test("ignores malformed dates, incomplete cards and future events", () => {
  const doc = new Window({ url: "https://myactivity.google.com/myactivity" })
    .document;
  doc.body.innerHTML =
    '<c-wiz data-date="20261399"><div role="listitem"><span jsname="eo0svb">Chrome</span><div jsname="r4nke">Visitou algo</div><div jsname="vjl09e">12:00</div></div></c-wiz>';
  const card = doc.querySelector('[role="listitem"]')! as unknown as Element;
  expect(myActivityCard(card)).toBeNull();
  card.closest("c-wiz")!.setAttribute("data-date", "20261125");
  expect(myActivityCard(card, new Date("2020-01-01").getTime())).toBeNull();
  card.querySelector('[jsname="eo0svb"]')!.remove();
  expect(myActivityCard(card)).toBeNull();
});
