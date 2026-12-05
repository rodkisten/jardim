import { useEffect } from 'react';
import { flushTranscripts } from './transcript-sync';

export function TranscriptSync() {
  useEffect(() => {
    const retry = () => {
      if (navigator.onLine) void flushTranscripts().catch(() => undefined);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') retry();
    };
    retry();
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', onVisibility);
    const timer = window.setInterval(retry, 15000);
    return () => {
      window.removeEventListener('online', retry);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(timer);
    };
  }, []);
  return null;
}
