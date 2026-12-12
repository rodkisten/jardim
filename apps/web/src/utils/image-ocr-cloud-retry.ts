/** Request a fresh remote recognition, falling back when the service is unavailable. */
export async function retryCloudOcr(id: string): Promise<boolean> {
  if (!navigator.onLine) return false;
  try {
    const response = await fetch('/v2/ocr/' + encodeURIComponent(id) + '/retry', {
      method: 'POST',
      credentials: 'same-origin',
      signal: AbortSignal.timeout(5000),
    });
    await response.body?.cancel();
    return response.ok;
  } catch {
    return false;
  }
}
