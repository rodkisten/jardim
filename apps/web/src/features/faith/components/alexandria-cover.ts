import { draftMediaId } from "../../../utils/composer-cloud-media";
import { cacheMetadata, mediaCache } from "../../../utils/media-cache";

export type CoverWork = {
  title: string;
  author: string;
  category: string;
  url: string;
};

const palettes: Record<string, string> = {
  Fundamentos: "#344b42",
  Magistério: "#632e38",
  Patrística: "#38435e",
  "Doutrina social": "#68523c",
};

function wrap(ctx: CanvasRenderingContext2D, title: string) {
  const lines: string[] = [];
  for (const word of title.split(" ")) {
    const last = lines.at(-1);
    if (last && ctx.measureText(last + " " + word).width < 360)
      lines[lines.length - 1] += " " + word;
    else lines.push(word);
  }
  return lines;
}

export async function renderCover(work: CoverWork): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 640;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.fillStyle = palettes[work.category] ?? "#534063";
  ctx.fillRect(0, 0, 480, 640);
  ctx.strokeStyle = "#c8b894";
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, 440, 600);
  ctx.strokeRect(29, 29, 422, 582);
  ctx.textAlign = "center";
  ctx.fillStyle = "#eee4d1";
  ctx.font = "18px Georgia";
  ctx.fillText(work.category.toUpperCase(), 240, 80);
  ctx.beginPath();
  ctx.moveTo(240, 110);
  ctx.lineTo(240, 190);
  ctx.moveTo(211, 137);
  ctx.lineTo(269, 137);
  ctx.stroke();
  ctx.font = "38px Georgia";
  const lines = wrap(ctx, work.title);
  lines.forEach((line, index) =>
    ctx.fillText(line, 240, 320 + (index - (lines.length - 1) / 2) * 48, 370),
  );
  ctx.font = "21px Georgia";
  ctx.fillText(work.author, 240, 505, 370);
  ctx.font = "16px Georgia";
  ctx.fillText("A L E X A N D R I A", 240, 574);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error("Cover encoding failed")),
      "image/png",
    ),
  );
}

/** Cache only after authenticated storage confirms the upload. */
export async function persistCover(work: CoverWork): Promise<Blob> {
  const key = "alexandria-cover:v1:" + work.url;
  const cached = await mediaCache.metadata.get(key).catch(() => undefined);
  if (cached?.poster) return cached.poster;
  const blob = await renderCover(work);
  const id = await draftMediaId(blob);
  const response = await fetch("/v2/media/" + id, {
    method: "PUT",
    credentials: "same-origin",
    headers: { "Content-Type": blob.type },
    body: blob,
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error("Cover upload failed");
  await cacheMetadata(key, { poster: blob }).catch(() => undefined);
  return blob;
}
