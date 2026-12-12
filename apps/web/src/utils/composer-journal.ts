import type { ComposerSnapshot } from "./composer-store";

const KEY = "jardim:composer-journal:v1";

type Journal = {
  token: string;
  revision: string | null;
  draft: Pick<ComposerSnapshot["draft"], "title" | "body" | "tags">;
};

export function writeComposerJournal(
  snapshot: ComposerSnapshot,
  revision: string | undefined,
  storage: Storage = localStorage,
): string | undefined {
  try {
    const token = crypto.randomUUID();
    const { title, body, tags } = snapshot.draft;
    const entry: Journal = {
      token,
      revision: revision ?? null,
      draft: { title, body, tags },
    };
    storage.setItem(KEY, JSON.stringify(entry));
    return token;
  } catch {
    return undefined;
  }
}

export function readComposerJournal(
  storage: Storage = localStorage,
): Journal | undefined {
  try {
    const value = JSON.parse(storage.getItem(KEY) ?? "null");
    if (!value || typeof value.token !== "string") return;
    if (value.revision !== null && typeof value.revision !== "string") return;
    const draft = value.draft;
    if (
      !draft ||
      typeof draft.title !== "string" ||
      typeof draft.body !== "string" ||
      typeof draft.tags !== "string"
    )
      return;
    return value;
  } catch {
    return undefined;
  }
}

export function acknowledgeComposerJournal(
  token: string | undefined,
  storage: Storage = localStorage,
) {
  try {
    if (token && readComposerJournal(storage)?.token === token)
      storage.removeItem(KEY);
  } catch {
    // IndexedDB remains authoritative.
  }
}
