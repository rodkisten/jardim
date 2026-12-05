import { z } from '@rodkisten/jardim-contracts';

const model = '@cf/openai/whisper-large-v3-turbo' as const;
const transcript = z.object({
  text: z.string(),
  vtt: z.string().optional(),
  segments: z.array(z.unknown()).optional(),
});

export async function transcribeMedia(env: Env, id: string): Promise<Response> {
  if (!z.uuid().safeParse(id).success)
    return Response.json({ error: 'ID inválido' }, { status: 400 });
  const head = await env.MEDIA.head(id);
  if (!head) return Response.json({ error: 'Áudio não encontrado' }, { status: 404 });
  if (!head.httpMetadata?.contentType?.startsWith('audio/'))
    return Response.json({ error: 'Formato inválido' }, { status: 415 });
  if (head.size > 12 * 1024 * 1024)
    return Response.json({ error: 'Áudio muito grande' }, { status: 413 });
  const key = `transcriptions/v1/${id}`;
  const cached = await env.MEDIA.get(key);
  if (cached) {
    const parsed = transcript.safeParse(await cached.json());
    if (parsed.success) return Response.json(parsed.data);
  }
  const audio = await env.MEDIA.get(id);
  if (!audio) return Response.json({ error: 'Áudio não encontrado' }, { status: 404 });
  const bytes = new Uint8Array(await audio.arrayBuffer());
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += 8192)
    parts.push(String.fromCharCode(...bytes.subarray(i, i + 8192)));
  const result = await env.AI.run(model, {
    audio: btoa(parts.join('')),
    task: 'transcribe',
    vad_filter: true,
  });
  const parsed = transcript.safeParse(result);
  if (!parsed.success)
    return Response.json({ error: 'Transcrição indisponível' }, { status: 502 });
  await env.MEDIA.put(key, JSON.stringify(parsed.data), {
    httpMetadata: { contentType: 'application/json' },
  });
  return Response.json(parsed.data);
}
