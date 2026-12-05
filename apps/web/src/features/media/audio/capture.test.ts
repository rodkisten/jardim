import { describe, expect, it } from 'vitest';
import { voiceConstraints, voiceRecorderOptions } from './capture';

describe('voice capture', () => {
  it('prefers Safari-compatible MP4', () => {
    expect(voiceRecorderOptions(() => true)).toEqual({
      mimeType: 'audio/mp4',
      audioBitsPerSecond: 128000,
    });
  });

  it('selects Opus when MP4 is unavailable', () => {
    expect(voiceRecorderOptions((mime) => mime.includes('opus')).mimeType).toBe('audio/webm;codecs=opus');
  });

  it('allows the browser to choose an encoder', () => {
    expect(voiceRecorderOptions(() => false)).toEqual({ audioBitsPerSecond: 128000 });
  });

  it('requests mono voice capture at 48 kHz', () => {
    expect(voiceConstraints.channelCount).toEqual({ ideal: 1 });
    expect(voiceConstraints.sampleRate).toEqual({ ideal: 48000 });
  });
});
