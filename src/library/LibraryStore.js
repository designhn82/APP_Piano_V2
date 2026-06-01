/**
 * LibraryStore.js
 */
const STORAGE_KEY = "piano.practice.library.v3";

export function loadLibrary() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw);
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export function saveLibrary(items = []) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  return items;
}

export function upsertLibraryItems(current = [], incoming = []) {
  const map = new Map();
  for (const item of current) {
    const key = item.url || `${item.name}_${item.size}`;
    map.set(key, item);
  }
  for (const item of incoming) {
    const key = item.url || `${item.name}_${item.size}`;
    map.set(key, { ...map.get(key), ...item, updatedAt: new Date().toISOString() });
  }
  return Array.from(map.values()).sort((a, b) => (a.title || a.name).localeCompare(b.title || b.name));
}

export function removeLibraryItem(items = [], id) {
  return items.filter((x) => x.id !== id);
}

export function exportLibraryJson(items = []) {
  return JSON.stringify({ version: 3, exportedAt: new Date().toISOString(), items }, null, 2);
}

export function importLibraryJsonText(text = "") {
  const data = JSON.parse(text);
  if (Array.isArray(data)) return data;
  if (Array.isArray(data.items)) return data.items;
  throw new Error("JSON thư viện không hợp lệ");
}

export function downloadTextFile(filename, text, mime = "application/json") {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}
