import { z } from '@rodkisten/jardim-contracts';

const model = '@cf/openai/whisper-large-v3-turbo' as const;
const transcript = z.object({
  text: z.string().max(200000),
  vtt: z.string().optional(),
  segments: z.array(z.unknown()).optional(),
  edited: z.boolean().optional(),
});
export async function transcriptResource(request: Request, env: Env, id: string): Promise<Response> {
  if (!z.uuid().safeParse(id).success) return Response.json({error:'ID inválido'}, {status:400});
  const head = await env.MEDIA.head(id);
  if (!head?.httpMetadata?.contentType?.startsWith('audio/')) return Response.json({error:'Áudio não encontrado'}, {status:404});
  const key = 'transcriptions/edited/v1/' + id;
  if (request.method === 'GET') {
    const object = await env.MEDIA.get(key) ?? await env.MEDIA.get('transcriptions/v1/' + id);
    if (!object) return Response.json({error:'Transcrição não encontrada'}, {status:404});
    return Response.json(transcript.parse(await object.json()));
  }
  if (request.method === 'PUT') {
    const body = await request.text();
    if (new TextEncoder().encode(body).length > 1024 * 1024) return new Response(null,{status:413});
    let value: unknown;
    try { value = JSON.parse(body); } catch { return new Response(null,{status:400}); }
    const parsed = transcript.safeParse(value);
    if (!parsed.success) return new Response(null,{status:400});
    // TODO: versioned conditional writes and explicit conflict resolution across devices.
    // Generated text must never replace a manually edited sidecar.
    const target = parsed.data.edited ? key : 'transcriptions/v1/' + id;
    if (!parsed.data.edited) {
      await env.MEDIA.put(target, JSON.stringify(parsed.data), {
        onlyIf: { etagDoesNotMatch: '*' },
        httpMetadata: { contentType: 'application/json' },
      });
    } else {
      await env.MEDIA.put(target, JSON.stringify(parsed.data), {httpMetadata:{contentType:'application/json'}});
    }
    return Response.json(parsed.data);
  }
  return new Response(null,{status:405});
}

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
