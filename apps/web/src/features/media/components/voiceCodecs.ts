export function probeVoiceCodecs(bitrate: number): Promise<string[]> {
  return new Promise((resolve) => {
    let worker: Worker;
    try {
      worker = new Worker(new URL("./voice-codecs.worker.ts", import.meta.url), {
        type: "module",
      });
    } catch {
      resolve([]);
      return;
    }
    const finish = (codecs: string[]) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(codecs);
    };
    const timer = setTimeout(() => finish([]), 2000);
    worker.onerror = () => finish([]);
    worker.onmessage = (event: MessageEvent<unknown>) => {
      finish(
        Array.isArray(event.data)
          ? event.data.filter((codec): codec is string =>
              codec === "opus" || codec === "mp4a.40.2",
            )
          : [],
      );
    };
    worker.postMessage({ bitrate });
  });
}
