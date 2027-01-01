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

const demoDocuments = [
  ["CARTAO POSTAL", "FAROL AZUL", "Caminhada perto do mar", "Recife, julho de 2019", "#e9f5fa", "#174b66"],
  ["RECIBO DE LIVRARIA", "ASTRONOMIA", "Livro de observacao do ceu", "TOTAL: R$ 48,00", "#fff8e9", "#543b25"],
  ["DIARIO DE VIAGEM", "MONTANHA NEVADA", "Trilha e fotografia", "Outubro de 2021", "#e9f3e5", "#244c36"],
  ["CONVITE DE EXPOSICAO", "AQUARELA", "Galeria de arte e pintura", "Sabado, 15 horas", "#f7e7f1", "#663455"],
  ["RECEITA DE FAMILIA", "MANJERICAO", "Tomates, azeite e ervas", "Caderno de cozinha", "#fff1de", "#6b3d21"],
  ["BILHETE DE CONCERTO", "VIOLONCELO", "Musica de camara", "Fila B, lugar 12", "#eeeafa", "#41366f"],
] as const;

function drawDemoDocument(ctx: CanvasRenderingContext2D, index: number, batch: string) {
  const [title, keyword, line, footer, paper, ink] = demoDocuments[index - 100]!;
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, 720, 480);
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, 720, 18);
  ctx.font = "bold 32px sans-serif";
  ctx.fillText(title, 35, 84, 650);
  ctx.fillRect(35, 108, 650, 3);
  ctx.font = "bold 40px sans-serif";
  ctx.fillText(keyword, 35, 190, 650);
  ctx.font = "30px sans-serif";
  ctx.fillText(line, 35, 265, 650);
  ctx.fillText(footer, 35, 330, 650);
  ctx.font = "24px sans-serif";
  ctx.fillText("DEMONSTRACAO · " + batch, 35, 435, 650);
}

function demoImage(index: number, batch: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 480;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas indisponível.");
  if (index >= 100) {
    drawDemoDocument(ctx, index, batch);
  } else {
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
  }
  // Small fixed raster: synchronous encoding avoids an unbounded canvas callback in WebKit.
  const encoded = canvas.toDataURL("image/png").split(",")[1];
  if (!encoded) throw new Error("Imagem indisponível.");
  const bytes = Uint8Array.from(atob(encoded), (value) => value.charCodeAt(0));
  return new File([bytes], batch + "-" + index + ".png", { type: "image/png" });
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

async function demoId(batch: string, slot: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest(
    "SHA-256", new TextEncoder().encode("jardim-life-demo:" + batch + ":" + slot),
  )).slice(0, 16);
  bytes[6] = (bytes[6]! & 15) | 64;
  bytes[8] = (bytes[8]! & 63) | 128;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return hex.slice(0, 8) + "-" + hex.slice(8, 12) + "-" + hex.slice(12, 16) + "-" + hex.slice(16, 20) + "-" + hex.slice(20);
}

async function ensureContext(batch: string, name: string, kind: "person" | "chapter") {
  const db = lifeDB();
  const matches = (await db.contexts.toArray()).filter((row) => row.name === name && row.kind === kind);
  if (matches.length > 1) throw new Error("Contexto duplicado.");
  if (matches[0]) return matches[0];
  const id = await demoId(batch, kind + ":" + name);
  if (await syncDB.remote.get(["life_contexts", id])) throw new Error("Contexto remoto não hidratado.");
  const context: LifeContext = { id, name, kind, temporal: unknown };
  await saveContext(context);
  return context;
}

async function ensureEntry(batch: string, index: number, pairs: LifeContext[][]) {
  const db = lifeDB();
  const suffix = " " + (index + 1);
  const matches = (await db.entries.toArray()).filter((row) => row.title.startsWith(batch + " · ") && row.title.endsWith(suffix));
  if (matches.length > 1) throw new Error("Lembrança duplicada.");
  if (matches[0]) return matches[0];
  const id = await demoId(batch, "entry:" + index);
  if (await syncDB.remote.get(["life_entries", id])) throw new Error("Lembrança remota não hidratada.");
  const theme = index % 10 < 2 ? 0 : random(themes.length);
  const [title, , narrative] = themes[theme]!;
  const pair = pairs[theme]!;
  const seed = index % 4 === 0;
  const now = Date.now();
  const date = new Date(Date.UTC(2012 + random(15), random(12), 1 + random(28))).toISOString().slice(0, 10);
  const entry: LifeEntry = {
    id, kind: seed ? "seed" : "event", title: batch + " · " + title + suffix,
    original: narrative + " Com " + pair[1]!.name + ".",
    narrative: seed ? "" : narrative + " Contexto: " + pair[0]!.name + ".",
    temporal: seed ? unknown : { precision: "day", value: date, end: "", approximate: false },
    contextIds: index % 3 === 0 ? [] : pair.map((context) => context.id),
    createdAt: now, updatedAt: now,
  };
  await saveEntry(entry);
  return entry;
}

async function ensureImage(batch: string, index: number, entryId: string) {
  const db = lifeDB();
  const name = batch + "-" + index + ".png";
  const matches = (await db.assets.toArray()).filter((row) => row.name === name);
  if (matches.length > 1 || (matches[0] && matches[0].entryId !== entryId))
    throw new Error("Imagem em conflito.");
  if (matches[0]) return matches[0].id;
  const id = await demoId(batch, "image:" + index);
  if (await syncDB.remote.get(["life_assets", id])) throw new Error("Imagem remota não hidratada.");
  const ids = await importAssets(entryId, [demoImage(index, batch)], undefined, id);
  if (!ids[0]) throw new Error("Imagem indisponível.");
  return ids[0];
}

async function fillDemo(
  batch: string,
  count: number,
  progress: DemoProgress,
  keys: RecordKey[],
  emit: (message: string) => void,
) {
  const pairs: LifeContext[][] = [];
  for (const [chapter, person] of themes) {
    emit("Criando contextos…");
    const pair = [
      await ensureContext(batch, chapter + " " + batch, "chapter"),
      await ensureContext(batch, person + " " + batch, "person"),
    ];
    for (const context of pair) {
      keys.push(["life_contexts", context.id]);
      progress.contexts++;
    }
    pairs.push(pair);
  }
  const entries: LifeEntry[] = [];
  for (let index = 0; index < count; index++) {
    emit("Criando lembranças…");
    const entry = await ensureEntry(batch, index, pairs);
    keys.push(["life_entries", entry.id]);
    progress.entries++;
    entries.push(entry);
  }
  return entries;
}

async function syncDemo(keys: RecordKey[], progress: DemoProgress, emit: (message: string) => void) {
  for (let round = 0; round < 4; round++) {
    emit("Sincronizando com o banco remoto…");
    const status = await syncLife();
    progress.confirmed = await confirmedCount(keys);
    if (progress.confirmed === keys.length) return true;
    emit("Sincronização parcial: " + status.pending + " na fila; " + status.conflicts + " conflitos; " + status.incomplete + " incompletas.");
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
  return false;
}

export async function generateLifeDemo(
  count: 30 | 60 | 100,
  report: (state: DemoProgress) => void,
  resume?: string,
) {
  if (!navigator.locks) throw new Error("Sincronização indisponível neste navegador.");
  if (resume && !/^DEMO-[a-f0-9]{8}$/.test(resume)) throw new Error("Identificador do lote inválido.");
  return navigator.locks.request("jardim-life-demo", { ifAvailable: true }, async (lock) => {
    if (!lock) throw new Error("Já existe um lote em andamento.");
    if (!(await syncStatus()).ready) throw new Error("Banco remoto indisponível. Nenhuma demonstração criada.");
    const batch = resume || "DEMO-" + crypto.randomUUID().slice(0, 8);
    const keys: RecordKey[] = [];
    const progress: DemoProgress = { batch, entries: 0, images: 0, contexts: 0, confirmed: 0, total: 0, message: "Verificando lote…" };
    const emit = (message: string) => {
      progress.message = message;
      report({ ...progress, total: keys.length });
    };
    emit(progress.message);
    try {
      if (resume) {
        const status = await syncLife();
        if (status.incomplete || status.conflicts || status.pending) throw new Error("Hidratação incompleta.");
      }
      const entries = await fillDemo(batch, count, progress, keys, emit);
      if (!(await syncDemo(keys, progress, emit))) {
        emit("Sincronização incompleta. Retome o mesmo lote.");
        return;
      }
      for (const [index, entry] of entries.entries()) {
        if (index % 3 !== 0) continue;
        emit("Criando imagem…");
        const id = await ensureImage(batch, index, entry.id);
        keys.push(["life_assets", id]);
        progress.images++;
      }
      const complete = await syncDemo(keys, progress, emit);
      emit(complete ? "Lote confirmado pelo banco remoto." : "Sincronização incompleta. Retome o mesmo lote.");
    } catch (error) {
      const category = error instanceof Error ? error.name : "Unknown";
      const safe = /^[A-Za-z]+Error$/.test(category) ? category : "Error";
      const failures = error && typeof error === "object" && "failures" in error ? error.failures : undefined;
      const names = Array.isArray(failures) ? [...new Set(failures.map((failure: unknown) => failure instanceof Error ? failure.name : "Unknown").filter((name) => /^[A-Za-z]+Error$/.test(name)))].join(", ") : "";
      emit("Operação interrompida em " + progress.message + " (" + safe + (names ? ": " + names : "") + "). Retome o mesmo lote.");
    }
  });
}

export async function enrichLifeDemo(batch: string, report: (state: DemoProgress) => void) {
  if (!navigator.locks || !/^DEMO-[a-f0-9]{8}$/.test(batch)) throw new Error("Lote inválido.");
  return navigator.locks.request("jardim-life-demo", { ifAvailable: true }, async (lock) => {
    if (!lock) throw new Error("Já existe um lote em andamento.");
    if (!(await syncStatus()).ready) throw new Error("Banco remoto indisponível.");
    const status = await syncLife();
    if (status.incomplete || status.conflicts || status.pending) throw new Error("Hidratação incompleta.");
    const entries = (await lifeDB().entries.toArray()).filter((row) => row.title.startsWith(batch + " · "));
    const contexts = (await lifeDB().contexts.toArray()).filter((row) => row.name.endsWith(" " + batch));
    if (entries.length < 6) throw new Error("Lote existente não encontrado.");
    const keys: RecordKey[] = [];
    const progress: DemoProgress = { batch, entries: entries.length, contexts: contexts.length, images: 0, confirmed: 0, total: 0, message: "" };
    const emit = (message: string) => report({ ...progress, total: keys.length, message });
    for (let slot = 0; slot < demoDocuments.length; slot++) {
      const matches = entries.filter((row) => row.title.endsWith(" " + (slot + 1)));
      if (matches.length !== 1) throw new Error("Lembrança de demonstração ausente ou duplicada.");
      emit("Anexando documento demonstrativo…");
      const id = await ensureImage(batch, 100 + slot, matches[0]!.id);
      keys.push(["life_assets", id]);
      progress.images++;
    }
    const complete = await syncDemo(keys, progress, emit);
    emit(complete ? "Documentos confirmados pelo banco remoto." : "Sincronização incompleta. Retome o mesmo lote.");
  });
}
