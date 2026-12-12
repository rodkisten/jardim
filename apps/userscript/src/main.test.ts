import { describe, expect, it } from "vitest";
import {
  youtubeVideo,
  myActivityCard,
  extractAllActivityCards,
} from "@rodkisten/jardim-capture";

const FIXED_NOW = new Date("2026-12-06T15:00:00.000Z").getTime();

function createActivityDom(html: string): HTMLElement {
  const container = document.createElement("div");
  container.innerHTML = html;
  return container;
}

describe("youtubeVideo", () => {
  it("extrai ID canônico de /watch e /shorts removendo parâmetros privados", () => {
    expect(
      youtubeVideo(
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=PL123&index=4&pp=ygUIcmljaw%3D%3D",
      ),
    ).toEqual({
      id: "dQw4w9WgXcQ",
      url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    });

    expect(
      youtubeVideo("https://m.youtube.com/shorts/abcDEF12345?feature=share"),
    ).toEqual({
      id: "abcDEF12345",
      url: "https://www.youtube.com/watch?v=abcDEF12345",
    });
  });

  it("rejeita protocolos inseguros, credenciais, portas customizadas e IDs inválidos", () => {
    expect(
      youtubeVideo("http://www.youtube.com/watch?v=dQw4w9WgXcQ"),
    ).toBeNull();
    expect(
      youtubeVideo("https://user:pass@www.youtube.com/watch?v=dQw4w9WgXcQ"),
    ).toBeNull();
    expect(
      youtubeVideo("https://www.youtube.com:8443/watch?v=dQw4w9WgXcQ"),
    ).toBeNull();
    expect(youtubeVideo("https://evil.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(youtubeVideo("https://www.youtube.com/watch?v=short_id")).toBeNull();
  });
});

describe("myActivityCard & anti-truncamento", () => {
  it("recupera título completo de aria-label/title quando o texto visível está truncado pelo CSS", () => {
    const fullQuery =
      "Como configurar Cloudflare Workers com D1, Drizzle ORM e autenticação Zero Trust em produção passo a passo";
    const root = createActivityDom(`
      <div data-date="20261205">
        <div role="listitem">
          <span jsname="eo0svb">Pesquisa Google</span>
          <a jsname="eLJrl" href="https://www.google.com/url?q=https://developers.cloudflare.com/d1/get-started/&sa=U">
            <span jsname="r4nke" aria-label="${fullQuery}">Como configurar Cloudflare Workers com D1...</span>
          </a>
          <span jsname="vjl09e">14:32</span>
        </div>
      </div>
    `);

    const card = root.querySelector('[role="listitem"]')!;
    const record = myActivityCard(card, FIXED_NOW);

    expect(record).not.toBeNull();
    expect(record?.detail).toBe(fullQuery);
    expect(record?.isPotentiallyTruncated).toBe(false);
    expect(record?.url).toBe(
      "https://developers.cloudflare.com/d1/get-started/",
    );
    expect(record?.time).toBe("14:32");
  });

  it("sinaliza isPotentiallyTruncated quando a própria origem envia texto terminado em reticências", () => {
    const root = createActivityDom(`
      <div data-date="20261205">
        <div role="listitem">
          <span jsname="eo0svb">YouTube</span>
          <a jsname="eLJrl" href="https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=WL">
            <span jsname="r4nke">Assistiu a Um vídeo muito longo que o servidor cortou…</span>
          </a>
          <span jsname="vjl09e">09:05</span>
        </div>
      </div>
    `);

    const record = myActivityCard(
      root.querySelector('[role="listitem"]')!,
      FIXED_NOW,
    );
    expect(record).not.toBeNull();
    expect(record?.isPotentiallyTruncated).toBe(true);
    expect(record?.time).toBe("09:05");
    expect(record?.url).toBe("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
  });

  it("não trunca detalhes longos acima de 500 caracteres (até 4096 chars)", () => {
    const longDetail = "Termo de busca detalhado ".repeat(40).trim(); // ~1000 chars
    const root = createActivityDom(`
      <div data-date="20261205">
        <div role="listitem">
          <span jsname="eo0svb">Pesquisa Google</span>
          <span jsname="r4nke">${longDetail}</span>
          <span jsname="vjl09e">10:15</span>
        </div>
      </div>
    `);

    const record = myActivityCard(
      root.querySelector('[role="listitem"]')!,
      FIXED_NOW,
    );
    expect(record?.detail).toBe(longDetail);
    expect(record?.detail.length).toBeGreaterThan(500);
    expect(record?.isPotentiallyTruncated).toBe(false);
  });

  it("rejeita datas inválidas de calendário (ex: 30 de fevereiro) ou datas futuras", () => {
    const invalidDateDom = createActivityDom(`
      <div data-date="20260230">
        <div role="listitem">
          <span jsname="eo0svb">Chrome</span>
          <span jsname="r4nke">Página teste</span>
          <span jsname="vjl09e">12:00</span>
        </div>
      </div>
    `);
    expect(
      myActivityCard(
        invalidDateDom.querySelector('[role="listitem"]')!,
        FIXED_NOW,
      ),
    ).toBeNull();

    const futureDateDom = createActivityDom(`
      <div data-date="20261225">
        <div role="listitem">
          <span jsname="eo0svb">Chrome</span>
          <span jsname="r4nke">Página futura</span>
          <span jsname="vjl09e">12:00</span>
        </div>
      </div>
    `);
    expect(
      myActivityCard(
        futureDateDom.querySelector('[role="listitem"]')!,
        FIXED_NOW,
      ),
    ).toBeNull();
  });
});

describe("extractAllActivityCards", () => {
  it("elimina duplicatas do DOM virtualizado e valida integridade do lote", () => {
    const root = createActivityDom(`
      <div data-date="20261205">
        <div class="card-wrapper">
          <span jsname="eo0svb">YouTube</span>
          <a jsname="eLJrl" href="https://www.youtube.com/watch?v=dQw4w9WgXcQ">
            <span jsname="r4nke">Vídeo A</span>
          </a>
          <span jsname="vjl09e">11:00</span>
        </div>
        <!-- Duplicata semântica idêntica -->
        <div class="card-wrapper-clone">
          <span jsname="eo0svb">YouTube</span>
          <a jsname="eLJrl" href="https://www.youtube.com/watch?v=dQw4w9WgXcQ">
            <span jsname="r4nke">Vídeo A</span>
          </a>
          <span jsname="vjl09e">11:00</span>
        </div>
        <div class="card-wrapper">
          <span jsname="eo0svb">Pesquisa Google</span>
          <span jsname="r4nke">Pesquisa B</span>
          <span jsname="vjl09e">11:30</span>
        </div>
      </div>
    `);

    const batch = extractAllActivityCards(root, FIXED_NOW);
    expect(batch.records).toHaveLength(2);
    expect(batch.diagnostics.duplicatesRemovedCount).toBe(1);
    expect(batch.diagnostics.isIntegrityValid).toBe(true);
    // Ordenação decrescente (11:30 antes de 11:00)
    expect(batch.records[0].detail).toBe("Pesquisa B");
    expect(batch.records[1].detail).toBe("Vídeo A");
  });
});
