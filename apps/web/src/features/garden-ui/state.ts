import Dexie, { type Table } from 'dexie';
import { useEffect, useState } from 'react';

type Value = string | number | boolean;
type Values = Record<string, Value>;
type Saved = { key: string; values: Values };

class GardenInteractionDB extends Dexie {
  blocks!: Table<Saved, string>;
  constructor() {
    super('jardim-garden-ui');
    this.version(1).stores({ blocks: 'key' });
  }
}
const stateDB = new GardenInteractionDB();

// State belongs to the memory and stable block ID, never to the diary's source.
// Preview-only widgets have no scope and do not persist.
export function useGardenState(scope: string | undefined, id: string) {
  const key = scope ? JSON.stringify([scope, id]) : '';
  const [values, setValues] = useState<Values>({});
  const [ready, setReady] = useState(!key);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    if (key) {
      void stateDB.blocks
        .get(key)
        .then((saved) => {
          if (active) setValues(saved?.values ?? {});
        })
        .catch(() => {
          if (active) setError('Estado local indisponível.');
        })
        .finally(() => {
          if (active) setReady(true);
        });
    }
    return () => {
      active = false;
    };
  }, [key]);
  async function update(next: Values) {
    setValues(next);
    if (key) {
      try {
        await stateDB.blocks.put({ key, values: next });
        setError('');
      } catch {
        setError('Não foi possível salvar o estado local.');
        return false;
      }
    }
    return true;
  }
  return { values, update, ready, error };
}
