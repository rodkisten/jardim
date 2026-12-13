// Probe inside the same execution environment as the future encoder.
self.onmessage = async (event: MessageEvent<{ bitrate: number }>) => {
  const bitrate = event.data.bitrate;
  const supported: string[] = [];
  if (typeof AudioEncoder !== "undefined") {
    for (const codec of ["opus", "mp4a.40.2"]) {
      try {
        const result = await AudioEncoder.isConfigSupported({
          codec,
          sampleRate: 48000,
          numberOfChannels: 1,
          bitrate,
        });
        if (result.supported) supported.push(codec);
      } catch {
        // Unsupported codecs must not prevent the recorder fallback.
      }
    }
  }
  self.postMessage(supported);
};
