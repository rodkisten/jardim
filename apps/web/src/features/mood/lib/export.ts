import type { MoodEntry } from '../../../utils/mood-db';
export function exportMoodData(entries: MoodEntry[]) {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'jardim-clima-interior.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
