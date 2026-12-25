import type { RecordData } from "./model";
export type Draft = {
  key: string;
  owner: string;
  record: RecordData;
  queued: boolean;
  updated: number;
};
let dbPromise: Promise<IDBDatabase> | undefined;
function db() {
  return (dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open("fieldwork-drafts", 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("drafts", { keyPath: "key" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}
async function transaction<T>(
  mode: IDBTransactionMode,
  fn: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await db();
  return new Promise((resolve, reject) => {
    const tx = database.transaction("drafts", mode),
      req = fn(tx.objectStore("drafts"));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}
export const listDrafts = async (owner: string) =>
  ((await transaction("readonly", (s) => s.getAll())) as Draft[])
    .filter((d) => d.owner === owner)
    .sort((a, b) => b.updated - a.updated);
export const putDraft = (owner: string, record: RecordData, queued = false) =>
  transaction("readwrite", (s) =>
    s.put({
      key: owner + ":" + record.id,
      owner,
      record,
      queued,
      updated: Date.now(),
    } satisfies Draft),
  );
export const delDraft = (owner: string, id: string) =>
  transaction("readwrite", (s) => s.delete(owner + ":" + id));
export const clearDrafts = async (owner: string) => {
  for (const d of await listDrafts(owner)) await delDraft(owner, d.record.id);
};
