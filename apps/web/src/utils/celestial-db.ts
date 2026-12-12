import Dexie, { type Table } from "dexie";
export type CelestialReading = {
  id: string;
  chart: string;
  kind: string;
  label: string;
  text: string;
  model: string;
  createdAt: number;
};
class CelestialDB extends Dexie {
  readings!: Table<CelestialReading, string>;
  constructor() {
    super("jardim-celestial");
    this.version(1).stores({
      readings: "id,chart,[chart+kind+label],createdAt",
    });
  }
}
export const celestialDB = new CelestialDB();
