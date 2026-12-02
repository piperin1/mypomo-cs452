// IndexedDB storage for music the user uploads.
// Database "mypomo", object store "tracks" (keyPath "id"):
//   { id, name, type, size, addedAt, blob }
import { uid } from './utils.js';

const DB_NAME = 'mypomo';
const DB_VERSION = 1;
const STORE = 'tracks';

export const MAX_FILE_BYTES = 50 * 1024 * 1024;    // 50 MB per file
export const MAX_TOTAL_BYTES = 500 * 1024 * 1024;  // 500 MB for all uploads

let dbPromise = null;

function openDB() {
  dbPromise ??= new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('This browser does not support IndexedDB.'));
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('addedAt', 'addedAt');
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function withStore(mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = fn(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request?.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
  });
}

const withoutBlob = ({ blob, ...meta }) => meta;

export async function listTracks() {
  const all = (await withStore('readonly', (s) => s.getAll())) ?? [];
  return all.map(withoutBlob).sort((a, b) => a.addedAt - b.addedAt);
}

export async function getTrack(id) {
  return withStore('readonly', (s) => s.get(id));
}

export async function usedBytes() {
  const tracks = await listTracks();
  return tracks.reduce((sum, t) => sum + t.size, 0);
}

export async function saveTrack(file) {
  if (!file.type.startsWith('audio/')) {
    throw new Error(`"${file.name}" isn't an audio file.`);
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error(`"${file.name}" is larger than ${MAX_FILE_BYTES / 1024 / 1024} MB.`);
  }
  if ((await usedBytes()) + file.size > MAX_TOTAL_BYTES) {
    throw new Error(`Adding "${file.name}" would go over the ${MAX_TOTAL_BYTES / 1024 / 1024} MB music limit. Delete a track first.`);
  }

  const record = {
    id: uid(),
    name: file.name.replace(/\.[^.]+$/, ''),
    type: file.type,
    size: file.size,
    addedAt: Date.now(),
    blob: file,
  };
  await withStore('readwrite', (s) => s.put(record));
  requestPersistence();
  return withoutBlob(record);
}

export async function renameTrack(id, name) {
  const record = await getTrack(id);
  if (!record) return;
  record.name = name.trim() || record.name;
  await withStore('readwrite', (s) => s.put(record));
}

export async function deleteTrack(id) {
  await withStore('readwrite', (s) => s.delete(id));
}

async function requestPersistence() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch { }
}
