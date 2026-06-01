// src/library/PianoOnlineLibraryDB.js
// IndexedDB storage for large online MusicXML files.
// Keeps localStorage light: only metadata is stored in piano:scoreLibrary.

const DB_NAME = "piano-online-score-library";
const DB_VERSION = 1;
const STORE = "scores";

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("Trình duyệt không hỗ trợ IndexedDB"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("savedAt", "savedAt", { unique: false });
        store.createIndex("name", "name", { unique: false });
        store.createIndex("source", "source", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("Không mở được IndexedDB"));
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error("IndexedDB transaction lỗi"));
    tx.onabort = () => reject(tx.error || new Error("IndexedDB transaction bị hủy"));
  });
}

export async function putOnlineScoreXml({ id, name, xml, url = "", source = "online", savedAt = new Date().toISOString(), meta = {} }) {
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).put({ id, name, xml, url, source, savedAt, meta, xmlLength: String(xml || "").length });
  await txDone(tx);
  db.close();
  return { id, name, url, source, savedAt, dbKey: id, xmlLength: String(xml || "").length, storage: "indexeddb" };
}

export async function putOnlineScoresXml(items = []) {
  const saved = [];
  for (const item of items) saved.push(await putOnlineScoreXml(item));
  return saved;
}

export async function getOnlineScoreXml(id) {
  if (!id) return "";
  const db = await openDb();
  const result = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error || new Error("Không đọc được score IndexedDB"));
  });
  db.close();
  return result?.xml || "";
}


export async function getOnlineScoreRecord(id) {
  if (!id) return null;
  const db = await openDb();
  const result = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error || new Error("Không đọc được score IndexedDB"));
  });
  db.close();
  return result;
}

export async function deleteOnlineScoreXml(id) {
  if (!id) return;
  const db = await openDb();
  const tx = db.transaction(STORE, "readwrite");
  tx.objectStore(STORE).delete(id);
  await txDone(tx);
  db.close();
}

export async function listOnlineScoreMetadata(limit = 500) {
  const db = await openDb();
  const rows = await new Promise((resolve, reject) => {
    const out = [];
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor || out.length >= limit) return resolve(out);
      const { xml, ...meta } = cursor.value || {};
      out.push(meta);
      cursor.continue();
    };
    req.onerror = () => reject(req.error || new Error("Không liệt kê được IndexedDB"));
  });
  db.close();
  return rows.sort((a, b) => String(b.savedAt || "").localeCompare(String(a.savedAt || "")));
}
