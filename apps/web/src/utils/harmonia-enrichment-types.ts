export type AcousticQueueEntry = {
  trackId: string;
  priority: number;
  state: 'pending' | 'done' | 'missing' | 'failed';
  attempts: number;
};

export type AcousticQueueState = {
  id: 'reccobeats';
  enabled: boolean;
  nextAt: number;
  lease?: { token: string; until: number };
  notice?: 'retry' | 'blocked' | 'session';
};
