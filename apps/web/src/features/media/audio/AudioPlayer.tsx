import { useEffect, useRef, useState } from 'react';
import { Button } from '@rodkisten/girassol/react';
import { Play, Pause } from 'lucide-react';

export function AudioPlayer({ src }: { src: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const waveform = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [rate, setRate] = useState(1);

  useEffect(() => {
    let disposed = false;
    let destroy: (() => void) | undefined;
    setReady(false);
    void import('wavesurfer.js').then(({ default: WaveSurfer }) => {
      if (disposed || !waveform.current || !audio.current) return;
      const player = WaveSurfer.create({
        container: waveform.current,
        media: audio.current,
        waveColor: '#888888',
        progressColor: 'currentColor',
        height: 40,
        barWidth: 2,
        barGap: 2,
        barRadius: 2,
      });
      destroy = () => player.destroy();
      player.on('ready', () => setReady(true));
      player.on('error', () => setReady(false));
    }).catch(() => setReady(false));
    return () => {
      disposed = true;
      destroy?.();
    };
  }, [src]);

  return (
    <div className="min-w-0 space-y-2">
      <audio ref={audio} src={src} controls={!ready} preload="metadata"
        className={ready ? 'hidden' : 'w-full'}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)} />
      <div className="flex items-center gap-2 text-primary">
        {ready && <Button type="button" size="icon" aria-label={playing ? 'Pausar' : 'Reproduzir'}
          onClick={() => {
            const media = audio.current;
            if (!media) return;
            if (media.paused) void media.play().catch(() => setReady(false));
            else media.pause();
          }}>{playing ? <Pause /> : <Play />}</Button>}
        <div ref={waveform} className="min-w-0 flex-1" />
        {ready && <Button type="button" size="sm" variant="ghost" aria-label="Velocidade de reprodução"
          onClick={() => {
            const rates = [1, 1.25, 1.5, 2, 0.75];
            const next = rates[(rates.indexOf(rate) + 1) % rates.length] ?? 1;
            if (audio.current) audio.current.playbackRate = next;
            setRate(next);
          }}>{rate}×</Button>}
      </div>
    </div>
  );
}
