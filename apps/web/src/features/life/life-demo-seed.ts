import { lifeDB, saveContext, saveEntry, type LifeEntry } from "./store";
import type { LifeContext } from "./context-domain";
import { importAssets } from "./asset-storage";
import { syncLife } from "./life-sync";
import { syncStatus } from "../../utils/cloud-sync-orchestrator";
import { syncDB } from "../../utils/cloud-sync";
import { readLifePayload, sameLifePayload, type LifeCollection } from "./life-records";

type RecordKey = [LifeCollection, string];
export type DemoProgress = { batch: string; entries: number; images: number; contexts: number; confirmed: number; total: number; message: string };
const themes = [
  ["Viagens", "Ana", "Passeio de trem pelo litoral, descoberta de cafés e ruas históricas."],
  ["Família", "Marcos", "Almoço de domingo, receitas da infância e histórias na varanda."],
  ["Estudos", "Lia", "Aprendizado de fotografia, leitura e anotações para um projeto criativo."],
  ["Natureza", "Bia", "Caminhada na serra, cultivo de plantas e observação de pássaros."],
  ["Música", "Pedro", "Ensaio de violão, discos antigos e uma noite de apresentações."],
  ["Trabalho", "Clara", "Planejamento de uma oficina, colaboração e revisão de um projeto."],
] as const;
const symbols = ["ORQUIDEA", "GIRASSOL", "LAVANDA", "JASMIM"] as const;
const unknown = { precision: "unknown", value: "", end: "", approximate: false } as const;

function random(max: number) {
  return Math.floor(Math.random() * max);
}

async function demoImage(index: number, batch: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 480;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponível.");
  ctx.fillStyle = "#fffaf0";
  ctx.fillRect(0, 0, 720, 480);
  ctx.fillStyle = "#173d43";
  ctx.fillRect(0, 0, 720, 24);
  ctx.font = "bold 36px sans-serif";
  ctx.fillText("CUPOM DEMONSTRATIVO", 35, 90);
  ctx.font = "32px sans-serif";
  ctx.fillText("PALAVRA: " + symbols[index % symbols.length], 35, 170);
  ctx.fillText("DOCUMENTO " + (1000 + index), 35, 235);
  ctx.fillText("TOTAL: R$ " + (12 + index) + ",00", 35, 310);
  ctx.font = "24px sans-serif";
  ctx.fillText(batch, 35, 420);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => value ? resolve(value) : reject(new Error("Imagem indisponível.")), "image/png");
  });
  return new File([blob], batch + "-" + index + ".png", { type: "image/png" });
}

async function confirmedCount(keys: RecordKey[]) {
  let count = 0;
  for (const [collection, id] of keys) {
    const row = await syncDB.baseline.get([collection, id]);
    const payload = await readLifePayload(collection, id);
    if (row && payload && sameLifePayload(row, payload) && !(await lifeDB().intents.get([collection, id]))) count++;
  }
  return count;
}

export async function generateLifeDemo(count: 30 | 60 | 100, report: (state: DemoProgress) => void) {
  if (!navigator.locks) throw new Error("Sincronização indisponível neste navegador.");
  return navigator.locks.request("jardim-life-demo", { ifAvailable: true }, async (lock) => {
    if (!lock) throw new Error("Já existe um lote em andamento.");
    if (!(await syncStatus()).ready) throw new Error("Banco remoto indisponível. Nenhuma demonstração criada.");
    const batch = "DEMO-" + crypto.randomUUID().slice(0, 8);
    const keys: RecordKey[] = [];
    const progress: DemoProgress = { batch, entries: 0, images: 0, contexts: 0, confirmed: 0, total: 0, message: "Criando contextos…" };
    const emit = (message: string) => report({ ...progress, total: keys.length, message });
    emit(progress.message);
    const contexts: LifeContext[][] = [];
    try {
      for (const [chapter, person] of themes) {
        const pair: LifeContext[] = [
          { id: crypto.randomUUID(), kind: "chapter", name: chapter + " " + batch, temporal: unknown },
          { id: crypto.randomUUID(), kind: "person", name: person + " " + batch, temporal: unknown },
        ];
        for (const context of pair) {
          await saveContext(context);
          keys.push(["life_contexts", context.id]);
          progress.contexts++;
        }
        contexts.push(pair);
      }
      for (let index = 0; index < count; index++) {
        const theme = index % 10 < 2 ? 0 : random(themes.length);
        const [title, , narrative] = themes[theme]!;
        const pair = contexts[theme]!;
        const seed = index % 4 === 0;
        const now = Date.now();
        const date = new Date(Date.UTC(2012 + random(15), random(12), 1 + random(28))).toISOString().slice(0, 10);
        const entry: LifeEntry = {
          id: crypto.randomUUID(), kind: seed ? "seed" : "event", title: batch + " · " + title + " " + (index + 1),
          original: narrative + " Com " + pair[1]!.name + ".",
          narrative: seed ? "" : narrative + " Contexto: " + pair[0]!.name + ".",
          temporal: seed ? unknown : { precision: "day", value: date, end: "", approximate: false },
          contextIds: index % 3 === 0 ? [] : pair.map((context) => context.id),
          createdAt: now, updatedAt: now,
        };
        await saveEntry(entry);
        keys.push(["life_entries", entry.id]);
        progress.entries++;
        if (index % 3 === 0) {
          const ids = await importAssets(entry.id, [await demoImage(index, batch)]);
          for (const id of ids) keys.push(["life_assets", id]);
          progress.images += ids.length;
        }
        emit("Criando lembranças e imagens…");
      }
      for (let round = 0; round < 4; round++) {
        emit("Sincronizando com o banco remoto…");
        await syncLife();
        progress.confirmed = await confirmedCount(keys);
        if (progress.confirmed === keys.length) break;
      }
      emit(progress.confirmed === keys.length ? "Lote confirmado pelo banco remoto." : "Sincronização incompleta. Use o controle de sincronização para retomar.");
    } catch {
      emit("Operação interrompida. Registros já criados permanecem no lote; verifique a sincronização.");
    }
  });
}
