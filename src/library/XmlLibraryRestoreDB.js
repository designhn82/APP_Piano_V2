// src/library/XmlLibraryRestoreDB.js
const DB_NAME = "piano.xml.restore.library";
const DB_VERSION = 1;
const STORE = "scores";

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function isLikelyMusicXml(xml = "") {
  const s = String(xml || "");
  return s.includes("<score-partwise") || s.includes("<score-timewise") || s.includes("<score");
}

export async function saveXmlScore({ id, title, xml, source = "manual" }) {
  if (!isLikelyMusicXml(xml)) throw new Error("Nội dung không giống MusicXML hợp lệ.");
  const db = await openDb();
  const now = new Date().toISOString();
  const item = {
    id: id || `${Date.now()}-${String(title || "score").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}`,
    title: title || "Untitled.xml",
    xml,
    source,
    size: xml.length,
    createdAt: now,
    updatedAt: now
  };
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(item);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  return item;
}

export async function listXmlScores() {
  const db = await openDb();
  const items = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return items.sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
}

export async function getXmlScore(id) {
  const db = await openDb();
  const item = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return item;
}

export async function deleteXmlScore(id) {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export function downloadXmlScore(item) {
  const blob = new Blob([item.xml || ""], { type: "application/xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = item.title?.endsWith(".xml") ? item.title : `${item.title || "score"}.xml`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export async function importExistingLocalStorageScores() {
  const imported = [];
  const seen = new Set();
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    const value = key ? localStorage.getItem(key) : "";
    if (!value || !isLikelyMusicXml(value)) continue;
    const sig = value.slice(0, 300);
    if (seen.has(sig)) continue;
    seen.add(sig);
    const title = key.includes("lastXml") ? (localStorage.getItem("piano:lastFileName") || "Imported localStorage.xml") : `${key.replace(/[^a-zA-Z0-9-_]+/g, "_").slice(0, 40)}.xml`;
    imported.push(await saveXmlScore({ title, xml: value, source: `localStorage:${key}` }));
  }
  return imported;
}
