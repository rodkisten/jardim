/** Request a clean, full-band mono recording. Browsers may negotiate different settings. */
export const voiceConstraints: MediaTrackConstraints = {
  channelCount: { ideal: 1 },
  sampleRate: { ideal: 48000 },
  echoCancellation: { ideal: false },
  noiseSuppression: { ideal: false },
  autoGainControl: { ideal: false },
};

export function voiceMimeType(supported: (mime: string) => boolean) {
  return ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find(supported);
}
