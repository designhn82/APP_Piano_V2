// src/library/PianoXmlLibraryV2DB.js
const DB_NAME = "piano.xml.library.v2";
const DB_VERSION = 1;
const STORE = "scores";

export function normalizeTitle(name = "Untitled.xml") {
  return String(name || "Untitled.xml").trim() || "Untitled.xml";
}

export function groupKeyFromTitle(title = "") {
  const s = normalizeTitle(title).replace(/^[^a-zA-Z0-9À-ỹ]+/, "").trim();
  const c = (s[0] || "#").toUpperCase();
  if (/[A-Z]/.test(c)) return c;
  if (/[0-9]/.test(c)) return "0-9";
  return "#";
}

export function isMusicXmlText(text = "") {
  const s = String(text || "");
  return s.includes("<score-partwise") || s.includes("<score-timewise") || (s.includes("<score") && s.includes("<part"));
}

export function isPianoXmlText(text = "") {
  const s = String(text || "").toLowerCase();
  const banned = ["violin","violon","viola","cello","flute","guitar","trumpet","clarinet","saxophone","drum","percussion","voice","choir","vocal"];
  const hasBanned = banned.some((x) => s.includes(`<part-name>${x}`) || s.includes(`instrument-name>${x}`));
  if (hasBanned && !s.includes("piano")) return false;
  if (s.includes("<part-name>piano") || s.includes("<instrument-name>piano") || s.includes(">piano<") || s.includes("pianoforte") || s.includes("keyboard")) return true;
  const hasGrandStaff = s.includes("<staves>2</staves>") || (s.includes("<sign>g</sign>") && s.includes("<sign>f</sign>"));
  if (hasGrandStaff) return true;
  return isMusicXmlText(text);
}

function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("title", "title", { unique: false });
        store.createIndex("groupKey", "groupKey", { unique: false });
        store.createIndex("updatedAt", "updatedAt", { unique: false });
        store.createIndex("hash", "hash", { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function sha1(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-1", bytes);
  return Array.from(new Uint8Array(digest)).map((x) => x.toString(16).padStart(2, "0")).join("");
}

export async function savePianoXmlScore({ id, title, xml, source = "manual", force = false }) {
  const safeTitle = normalizeTitle(title);
  const safeXml = String(xml || "");
  if (!isMusicXmlText(safeXml)) throw new Error(`${safeTitle}: không phải MusicXML hợp lệ.`);

  const pianoLikely = isPianoXmlText(safeXml);
  const hash = await sha1(safeXml);
  const now = new Date().toISOString();
  const db = await openDb();

  if (!force) {
    const existing = await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const idx = tx.objectStore(STORE).index("hash");
      const req = idx.get(hash);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
    if (existing) {
      db.close();
      return { ...existing, duplicate: true };
    }
  }

  const item = {
    id: id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title: safeTitle,
    groupKey: groupKeyFromTitle(safeTitle),
    xml: safeXml,
    hash,
    source,
    pianoLikely,
    size: safeXml.length,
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

export async function listPianoXmlScores() {
  const db = await openDb();
  const items = await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return items.sort((a, b) => {
    const g = String(a.groupKey || "#").localeCompare(String(b.groupKey || "#"));
    if (g !== 0) return g;
    return String(a.title || "").localeCompare(String(b.title || ""));
  });
}

export function groupScores(items = []) {
  const map = new Map();
  for (const item of items) {
    const key = item.groupKey || groupKeyFromTitle(item.title);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  }
  return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
}

export async function getPianoXmlScore(id) {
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

export async function deletePianoXmlScore(id) {
  const db = await openDb();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export function downloadPianoXmlScore(item) {
  const blob = new Blob([item.xml || ""], { type: "application/xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = item.title?.match(/\.(xml|musicxml)$/i) ? item.title : `${item.title || "score"}.xml`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export async function readXmlLikeFile(file) {
  const name = file?.name || "Untitled.xml";
  const lower = name.toLowerCase();

  if (lower.endsWith(".xml") || lower.endsWith(".musicxml") || file.type.includes("xml") || file.type.includes("text")) {
    return { title: name, xml: await file.text(), warning: "" };
  }

  if (lower.endsWith(".mxl")) {
    try {
      const mod = await import("jszip");
      const JSZip = mod.default || mod;
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const names = Object.keys(zip.files);
      const candidate = names.find((n) => n.toLowerCase().endsWith(".xml") && !n.toLowerCase().includes("container.xml"));
      if (!candidate) throw new Error("Không tìm thấy XML bên trong MXL.");
      return { title: name.replace(/\.mxl$/i, ".xml"), xml: await zip.files[candidate].async("text"), warning: "" };
    } catch (e) {
      return { title: name, xml: "", warning: `${name}: chưa đọc được .mxl. Cài jszip bằng npm i jszip hoặc dùng file .xml/.musicxml.` };
    }
  }

  return { title: name, xml: await file.text(), warning: "" };
}
