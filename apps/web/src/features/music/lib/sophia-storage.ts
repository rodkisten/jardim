import Dexie, { type Table } from 'dexie';
import type { SavedQuery } from './sophia-plan';
class SophiaDB extends Dexie {
  queries!: Table<SavedQuery, string>;
  constructor() {
    super('jardim-sophia');
    this.version(1).stores({ queries: 'id,createdAt' });
  }
}
export const db = new SophiaDB();
