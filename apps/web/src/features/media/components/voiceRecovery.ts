type Draft = { scope?: string; id: string; chunks: Blob[]; mime: string; updated: number; envelope?: number[]; intervalMs?: number };
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("jardim-voice-recovery", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("drafts", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function operation<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction("drafts", mode);
      const request = run(tx.objectStore("drafts"));
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error);
      tx.onerror = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export const saveVoiceDraft = (draft: Draft) =>
  operation("readwrite", (store) => store.put(draft));
export const deleteVoiceDraft = (id: string) =>
  operation("readwrite", (store) => store.delete(id));
export const listVoiceDrafts = () =>
  operation<Draft[]>("readonly", (store) => store.getAll());
