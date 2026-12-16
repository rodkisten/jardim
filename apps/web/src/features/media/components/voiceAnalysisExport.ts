import { audioExtension, downloadVoiceDiagnostic } from "./voiceDiagnostics"

function crc32(bytes: Uint8Array) {
  let crc = -1
  for (const byte of bytes) {
    crc ^= byte
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
  }
  return (crc ^ -1) >>> 0
}

async function toWav(blob: Blob): Promise<Blob> {
  const context = new AudioContext()
  try {
    const audio = await context.decodeAudioData(await blob.arrayBuffer())
    const channels = audio.numberOfChannels
    const size = audio.length * channels * 2
    if (size > 128 * 1024 * 1024)
      throw new Error("PCM export exceeds memory budget")
    const buffer = new ArrayBuffer(44 + size),
      view = new DataView(buffer)
    const tag = (offset: number, value: string) => {
      for (let i = 0; i < value.length; i++)
        view.setUint8(offset + i, value.charCodeAt(i))
    }
    tag(0, "RIFF")
    view.setUint32(4, 36 + size, true)
    tag(8, "WAVE")
    tag(12, "fmt ")
    view.setUint32(16, 16, true)
    view.setUint16(20, 1, true)
    view.setUint16(22, channels, true)
    view.setUint32(24, audio.sampleRate, true)
    view.setUint32(28, audio.sampleRate * channels * 2, true)
    view.setUint16(32, channels * 2, true)
    view.setUint16(34, 16, true)
    tag(36, "data")
    view.setUint32(40, size, true)
    const samples = Array.from({ length: channels }, (_, i) =>
      audio.getChannelData(i),
    )
    for (let i = 0; i < audio.length; i++)
      for (let c = 0; c < channels; c++) {
        const x = Math.max(-1, Math.min(1, samples[c]![i]!))
        view.setInt16(
          44 + (i * channels + c) * 2,
          Math.round(x * (x < 0 ? 32768 : 32767)),
          true,
        )
      }
    return new Blob([buffer], { type: "audio/wav" })
  } finally {
    await context.close()
  }
}

export async function exportVoiceAnalysis(
  id: string,
  processed: Blob,
  raw?: Blob,
  settings?: Record<string, unknown>,
) {
  const entries = [
    { name: "processed." + audioExtension(processed), blob: processed },
  ]
  if (raw?.size) entries.push({ name: "raw." + audioExtension(raw), blob: raw })
  const wavErrors: string[] = []
  for (const [name, blob] of [
    ["processed", processed],
    ["raw", raw],
  ] as const) {
    if (!blob?.size || audioExtension(blob) === "wav") continue
    try {
      entries.push({ name: name + ".wav", blob: await toWav(blob) })
    } catch {
      wavErrors.push(name)
    }
  }
  entries.push({
    name: "settings.json",
    blob: new Blob(
      [
        JSON.stringify(
          {
            id,
            rawAvailable: Boolean(raw?.size),
            wavErrors,
            wavNote:
              "PCM16 decoded at browser AudioContext sample rate; originals preserved.",
            settings: settings ?? null,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    ),
  })
  const parts: BlobPart[] = [],
    directory: BlobPart[] = []
  let offset = 0,
    centralSize = 0
  for (const entry of entries) {
    const name = new TextEncoder().encode(entry.name)
    const data = new Uint8Array(await entry.blob.arrayBuffer())
    const crc = crc32(data)
    const local = new Uint8Array(30 + name.length),
      l = new DataView(local.buffer)
    l.setUint32(0, 0x04034b50, true)
    l.setUint16(4, 20, true)
    l.setUint16(12, 33, true)
    l.setUint32(14, crc, true)
    l.setUint32(18, data.length, true)
    l.setUint32(22, data.length, true)
    l.setUint16(26, name.length, true)
    local.set(name, 30)
    const central = new Uint8Array(46 + name.length),
      c = new DataView(central.buffer)
    c.setUint32(0, 0x02014b50, true)
    c.setUint16(4, 20, true)
    c.setUint16(6, 20, true)
    c.setUint16(14, 33, true)
    c.setUint32(16, crc, true)
    c.setUint32(20, data.length, true)
    c.setUint32(24, data.length, true)
    c.setUint16(28, name.length, true)
    c.setUint32(42, offset, true)
    central.set(name, 46)
    parts.push(local, data)
    directory.push(central)
    offset += local.length + data.length
    centralSize += central.length
  }
  const end = new Uint8Array(22),
    e = new DataView(end.buffer)
  e.setUint32(0, 0x06054b50, true)
  e.setUint16(8, entries.length, true)
  e.setUint16(10, entries.length, true)
  e.setUint32(12, centralSize, true)
  e.setUint32(16, offset, true)
  downloadVoiceDiagnostic(
    new Blob([...parts, ...directory, end], { type: "application/zip" }),
    id + "-analysis.zip",
  )
}
