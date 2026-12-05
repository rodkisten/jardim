export const voiceConstraints: MediaTrackConstraints = {
  channelCount: { ideal: 1 },
  sampleRate: { ideal: 48000 },
  echoCancellation: true,
  noiseSuppression: true,
  autoGainControl: true,
};

export function voiceRecorderOptions(
  supports: (mime: string) => boolean,
): MediaRecorderOptions {
  const mimeType = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(supports);
  return { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 128000 };
}
