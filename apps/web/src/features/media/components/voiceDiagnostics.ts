export type VoiceDiagnostics = {
  id: string
  raw: Blob
  processed: Blob
  settings: Record<string, unknown>
}
export function downloadVoiceDiagnostic(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export function audioExtension(blob: Blob) {
  return blob.type.includes("wav")
    ? "wav"
    : blob.type.includes("mp4")
      ? "m4a"
      : blob.type.includes("ogg")
        ? "ogg"
        : "webm"
}
