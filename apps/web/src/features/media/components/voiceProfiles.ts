export type VoiceProfile = "studio" | "podcast" | "music";
export type NoiseMode = "off" | "browser";
export const voiceProfiles = {
  studio: { label: "Studio", channels: 1, bitrate: 192000 },
  podcast: { label: "Podcast", channels: 1, bitrate: 192000 },
  music: { label: "Música", channels: 2, bitrate: 256000 },
} as const;
export function voiceConstraints(profile: VoiceProfile, noise: NoiseMode): MediaTrackConstraints {
  return {
    channelCount: { ideal: voiceProfiles[profile].channels },
    sampleRate: { ideal: 48000 },
    echoCancellation: { ideal: false },
    noiseSuppression: { ideal: noise === "browser" },
    autoGainControl: { ideal: false },
  };
}
