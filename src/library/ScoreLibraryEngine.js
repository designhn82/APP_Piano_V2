// src/library/ScoreLibraryEngine.js
// Single source of truth for XML/MIDI score library metadata.
// Large XML/performance payloads live in IndexedDB; lightweight metadata lives in localStorage.

import {
  putOnlineScoreXml,
  getOnlineScoreRecord,
  deleteOnlineScoreXml,
  listOnlineScoreMetadata
} from "./PianoOnlineLibraryDB.js";

export const SCORE_LIBRARY_KEY = "piano:scoreLibrary";
export const SCORE_LIBRARY_BACKUP_VERSION = 1;
export const LOCAL_XML_LIMIT = 420000;
export const DEFAULT_MAX_ITEMS = 500;

export function createScoreId(prefix = "score") {
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

export function normalizeScoreName(name = "") {
  const value = String(name || "Untitled Score").trim() || "Untitled Score";
  return value.slice(0, 180);
}

export function scoreDedupeKey(item = {}) {
  const name = normalizeScoreName(item.name || item.title || "").toLowerCase();
  const length = Number(item.xmlLength || String(item.xml || item.xmlText || "").length || 0);
  const src = String(item.originalName || item.url || item.source || "").toLowerCase();
  return `${name}::${item.dbKey || item.idbKey || length}::${src}`;
}

export function compactScoreRecord(item = {}, options = {}) {
  const xmlText = String(item.xml || item.xmlText || item.notationXml || "");
  const dbKey = item.dbKey || item.idbKey || "";
  const maxXmlChars = options.maxXmlChars || LOCAL_XML_LIMIT;
  if (!xmlText && !dbKey) return null;

  const id = String(item.id || dbKey || createScoreId("score"));
  const source = item.source || item.type || (dbKey ? "indexeddb" : "library");
  const xmlLength = Number(item.xmlLength || xmlText.length || 0);
  const storage = dbKey ? "indexeddb" : "localStorage";

  // Never keep very large XML inside localStorage. Caller should store it in IndexedDB first.
  if (!dbKey && xmlText.length > maxXmlChars) return null;

  const out = {
    id,
    name: normalizeScoreName(item.name || item.title || item.originalName || "Untitled Score"),
    xml: dbKey ? "" : xmlText,
    dbKey,
    xmlLength,
    savedAt: item.savedAt || new Date().toISOString(),
    source,
    originalName: item.originalName || item.filename || "",
    url: item.url || item.downloadUrl || item.htmlUrl || "",
    storage,
    autoSaved: Boolean(item.autoSaved),
    performanceModeAvailable: Boolean(item.performanceModeAvailable || item.midiPerformanceSummary || item.performanceTimeline)
  };

  // Preserve important MIDI/import metadata in localStorage. Do not store full performanceTimeline here.
  const optional = [
    "midiStats",
    "midiConversionProfile",
    "midiAutoFixPlan",
    "midiImportReport",
    "midiPracticeReport",
    "midiPerformanceSummary",
    "warnings",
    "pianoCheck"
  ];
  for (const key of optional) {
    if (item[key] !== undefined && item[key] !== null) out[key] = item[key];
  }
  return out;
}

export function readScoreLibrary() {
  if (typeof localStorage === "undefined") return [];
  try {
    const parsed = JSON.parse(localStorage.getItem(SCORE_LIBRARY_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.map((x) => compactScoreRecord(x)).filter(Boolean) : [];
  } catch {
    return [];
  }
}

export function writeScoreLibrary(items = [], options = {}) {
  const maxItems = options.maxItems || DEFAULT_MAX_ITEMS;
  let compact = (items || [])
    .map((item) => compactScoreRecord(item, options))
    .filter(Boolean);

  const seen = new Set();
  compact = compact.filter((item) => {
    const key = scoreDedupeKey(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, maxItems);

  if (typeof localStorage !== "undefined") {
    localStorage.setItem(SCORE_LIBRARY_KEY, JSON.stringify(compact));
  }
  return compact;
}

export async function storeScorePayload(item = {}, options = {}) {
  const xmlText = String(item.xml || item.xmlText || item.notationXml || "");
  if (!xmlText) throw new Error("Không có nội dung MusicXML để lưu");

  const id = item.id || createScoreId(item.source === "midi" ? "midi" : "score");
  const shouldUseIndexedDb = Boolean(options.forceIndexedDb || item.forceIndexedDb || item.performanceTimeline || item.source === "midi" || item.type === "midi" || xmlText.length > (options.localXmlLimit || LOCAL_XML_LIMIT));

  if (!shouldUseIndexedDb) {
    return compactScoreRecord({ ...item, id, xml: xmlText, storage: "localStorage" }, options);
  }

  const stored = await putOnlineScoreXml({
    id,
    name: normalizeScoreName(item.name || item.title || item.originalName),
    xml: xmlText,
    source: item.source || item.type || "library",
    savedAt: item.savedAt || new Date().toISOString(),
    url: item.url || "",
    meta: {
      originalName: item.originalName || "",
      midiStats: item.midiStats || null,
      midiConversionProfile: item.midiConversionProfile || null,
      midiAutoFixPlan: item.midiAutoFixPlan || null,
      midiImportReport: item.midiImportReport || null,
      midiPracticeReport: item.midiPracticeReport || null,
      midiPerformanceSummary: item.midiPerformanceSummary || null,
      performanceTimeline: item.performanceTimeline || item.currentPerformanceTimeline || null,
      performanceModeAvailable: Boolean(item.performanceTimeline || item.performanceModeAvailable),
      warnings: item.warnings || []
    }
  });

  return compactScoreRecord({
    ...item,
    id,
    xml: "",
    dbKey: stored.dbKey,
    storage: "indexeddb",
    xmlLength: stored.xmlLength || xmlText.length,
    performanceModeAvailable: Boolean(item.performanceTimeline || item.performanceModeAvailable)
  }, options);
}

export async function resolveScoreRecord(item = {}) {
  if (!item) throw new Error("Không tìm thấy bản nhạc");
  let xmlText = String(item.xml || item.xmlText || "");
  let dbRecord = null;
  if (item.dbKey) {
    dbRecord = await getOnlineScoreRecord(item.dbKey);
    if (!xmlText) xmlText = String(dbRecord?.xml || "");
  }
  if (!xmlText) throw new Error("Không tìm thấy nội dung MusicXML của bản này");
  const meta = dbRecord?.meta || {};
  return {
    item,
    xmlText,
    dbRecord,
    performanceTimeline: item.performanceTimeline || item.midiPerformanceTimeline || meta.performanceTimeline || null,
    midiImportReport: item.midiImportReport || meta.midiImportReport || null,
    midiPracticeReport: item.midiPracticeReport || meta.midiPracticeReport || null
  };
}

export async function deleteScoreRecord(item = {}) {
  if (item?.dbKey) await deleteOnlineScoreXml(item.dbKey);
}

export async function repairScoreLibrary(items = readScoreLibrary()) {
  const warnings = [];
  const repaired = [];
  const seen = new Set();

  for (const raw of items || []) {
    const compact = compactScoreRecord(raw);
    if (!compact) {
      warnings.push(`Bỏ qua bản thiếu dữ liệu: ${raw?.name || raw?.id || "unknown"}`);
      continue;
    }
    if (compact.dbKey) {
      try {
        const dbRecord = await getOnlineScoreRecord(compact.dbKey);
        if (!dbRecord?.xml) {
          warnings.push(`Mất dữ liệu IndexedDB: ${compact.name}`);
          continue;
        }
        compact.xmlLength = Number(compact.xmlLength || dbRecord.xmlLength || String(dbRecord.xml || "").length || 0);
        compact.storage = "indexeddb";
        compact.performanceModeAvailable = Boolean(compact.performanceModeAvailable || dbRecord.meta?.performanceTimeline);
      } catch (e) {
        warnings.push(`Không đọc được IndexedDB ${compact.name}: ${e.message || e}`);
        continue;
      }
    }
    const key = scoreDedupeKey(compact);
    if (seen.has(key)) {
      warnings.push(`Xóa trùng: ${compact.name}`);
      continue;
    }
    seen.add(key);
    repaired.push(compact);
  }

  // Add orphan IndexedDB entries back to metadata list.
  try {
    const dbMetas = await listOnlineScoreMetadata(1000);
    for (const meta of dbMetas || []) {
      const compact = compactScoreRecord({ ...meta, dbKey: meta.dbKey || meta.id, storage: "indexeddb" });
      if (!compact) continue;
      const key = scoreDedupeKey(compact);
      if (seen.has(key)) continue;
      seen.add(key);
      repaired.push(compact);
      warnings.push(`Khôi phục metadata từ IndexedDB: ${compact.name}`);
    }
  } catch (e) {
    warnings.push(`Không quét được IndexedDB để repair: ${e.message || e}`);
  }

  repaired.sort((a, b) => String(b.savedAt || "").localeCompare(String(a.savedAt || "")));
  const saved = writeScoreLibrary(repaired, { maxItems: DEFAULT_MAX_ITEMS });
  return { items: saved, warnings, repairedCount: saved.length };
}

export async function createScoreLibraryBackup(items = readScoreLibrary()) {
  const scores = [];
  const warnings = [];
  for (const item of items || []) {
    try {
      const resolved = await resolveScoreRecord(item);
      scores.push({
        ...compactScoreRecord(item, { maxXmlChars: Number.MAX_SAFE_INTEGER }),
        xml: resolved.xmlText,
        dbKey: "",
        storage: "backup-json",
        performanceTimeline: resolved.performanceTimeline || null,
        midiImportReport: resolved.midiImportReport || null,
        midiPracticeReport: resolved.midiPracticeReport || null
      });
    } catch (e) {
      warnings.push(`${item?.name || item?.id}: ${e.message || e}`);
    }
  }
  return {
    version: SCORE_LIBRARY_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    app: "piano-playback-library-engine",
    count: scores.length,
    warnings,
    scores
  };
}

export async function importScoreLibraryBackupObject(backup = {}, currentItems = readScoreLibrary()) {
  const rawScores = Array.isArray(backup) ? backup : (backup.scores || backup.items || backup.library || []);
  const stored = [];
  const warnings = [];
  for (const raw of rawScores) {
    try {
      const xmlText = String(raw.xml || raw.xmlText || raw.notationXml || "");
      if (!xmlText) {
        warnings.push(`Bỏ qua bản không có XML: ${raw?.name || "unknown"}`);
        continue;
      }
      const item = await storeScorePayload({
        ...raw,
        id: raw.id || createScoreId("backup"),
        name: raw.name || raw.title || "Imported score",
        xml: xmlText,
        source: raw.source || "backup-import",
        performanceTimeline: raw.performanceTimeline || null,
        performanceModeAvailable: Boolean(raw.performanceTimeline || raw.performanceModeAvailable)
      }, { forceIndexedDb: Boolean(raw.performanceTimeline || xmlText.length > LOCAL_XML_LIMIT) });
      stored.push(item);
    } catch (e) {
      warnings.push(`${raw?.name || "unknown"}: ${e.message || e}`);
    }
  }
  const incomingKeys = new Set(stored.map(scoreDedupeKey));
  const merged = [...stored, ...(currentItems || []).filter((item) => !incomingKeys.has(scoreDedupeKey(item)))];
  const saved = writeScoreLibrary(merged, { maxItems: DEFAULT_MAX_ITEMS });
  return { items: saved, imported: stored.length, warnings };
}
