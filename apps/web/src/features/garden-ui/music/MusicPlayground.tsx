import { useState } from 'react';
import { GardenWidget } from '../GardenWidget';
import { musicFixtures } from './fixtures';

export function MusicPlayground() {
  const [index, setIndex] = useState(0);
  const [source, setSource] = useState(() => JSON.stringify(musicFixtures[0], null, 2));
  function selectFixture(next: number) {
    setIndex(next);
    setSource(JSON.stringify(musicFixtures[next], null, 2));
  }
  return (
    <section className="space-y-4">
      <label className="block text-sm">
        Componente
        <select className="mt-1 block w-full rounded-md border bg-background p-2" value={index} onChange={(event) => selectFixture(Number(event.target.value))}>
          {musicFixtures.map((fixture, position) => <option key={fixture.id} value={position}>{fixture.type}</option>)}
        </select>
      </label>
      <div className="grid gap-4 lg:grid-cols-2">
        <label className="block text-sm">
          Props JSON
          <textarea className="mt-1 min-h-80 w-full rounded-md border bg-background p-3 font-mono text-xs" value={source} onChange={(event) => setSource(event.target.value)} spellCheck={false} />
        </label>
        <div className="min-w-0"><GardenWidget source={source} scope="music-playground" /></div>
      </div>
      <button type="button" className="rounded-md border px-3 py-2 text-sm" onClick={() => selectFixture(index)}>Restaurar exemplo</button>
    </section>
  );
}
