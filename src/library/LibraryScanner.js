/**
 * LibraryScanner.js
 */
export function normalizeTitle(name = "") {
  return String(name).replace(/\.(musicxml|xml|mxl)$/i, "").replace(/[_-]+/g, " ").trim();
}

export function letterGroup(title = "") {
  const t = String(title).trim();
  if (!t) return "#";
  const first = t[0].toUpperCase();
  return /^[A-Z]$/.test(first) ? first : "#";
}

export async function readFileAsText(file) {
  if (!file) return "";
  return await file.text();
}

export function extractXmlMetadata(xmlText = "", fallbackName = "Untitled") {
  const fallbackTitle = normalizeTitle(fallbackName);
  try {
    const doc = new DOMParser().parseFromString(xmlText, "application/xml");
    if (doc.querySelector("parsererror")) {
      return { title: fallbackTitle, composer: "", movementTitle: "", measures: 0, parts: 0 };
    }

    const text = (sel) => doc.querySelector(sel)?.textContent?.trim() || "";
    const movementTitle = text("movement-title");
    const workTitle = text("work > work-title");
    const creditTitle = Array.from(doc.querySelectorAll("credit-words")).map((x) => x.textContent?.trim()).filter(Boolean)[0] || "";
    const composer = Array.from(doc.querySelectorAll("creator")).find((x) => (x.getAttribute("type") || "").toLowerCase() === "composer")?.textContent?.trim() || "";
    const title = movementTitle || workTitle || creditTitle || fallbackTitle;
    const measures = doc.querySelectorAll("measure").length;
    const parts = doc.querySelectorAll("part-list score-part").length || doc.querySelectorAll("part").length;

    return { title, composer, movementTitle, measures, parts };
  } catch {
    return { title: fallbackTitle, composer: "", movementTitle: "", measures: 0, parts: 0 };
  }
}

export async function scanXmlFiles(files = []) {
  const result = [];
  for (const file of Array.from(files)) {
    const name = file.name || "untitled.xml";
    if (!/\.(xml|musicxml|mxl)$/i.test(name)) continue;
    const xmlText = await readFileAsText(file);
    const meta = extractXmlMetadata(xmlText, name);
    const now = new Date().toISOString();
    result.push({
      id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
      name,
      title: meta.title,
      composer: meta.composer,
      group: letterGroup(meta.title),
      type: name.toLowerCase().endsWith(".mxl") ? "mxl" : "xml",
      size: file.size || xmlText.length,
      measures: meta.measures,
      parts: meta.parts,
      createdAt: now,
      updatedAt: now,
      source: "local",
      xmlText
    });
  }
  return result.sort((a, b) => a.title.localeCompare(b.title));
}

export async function importXmlFromUrl(url) {
  const cleanUrl = String(url || "").trim();
  if (!cleanUrl) throw new Error("URL trống");
  const res = await fetch(cleanUrl);
  if (!res.ok) throw new Error(`Không tải được XML: HTTP ${res.status}`);
  const xmlText = await res.text();
  const name = cleanUrl.split("/").pop()?.split("?")[0] || "online.musicxml";
  const meta = extractXmlMetadata(xmlText, name);
  const now = new Date().toISOString();
  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
    name,
    title: meta.title,
    composer: meta.composer,
    group: letterGroup(meta.title),
    type: /\.mxl$/i.test(name) ? "mxl" : "xml",
    size: xmlText.length,
    measures: meta.measures,
    parts: meta.parts,
    createdAt: now,
    updatedAt: now,
    source: "url",
    url: cleanUrl,
    xmlText
  };
}

export function groupLibrary(items = []) {
  const groups = {};
  for (const item of items) {
    const g = item.group || letterGroup(item.title || item.name);
    if (!groups[g]) groups[g] = [];
    groups[g].push(item);
  }
  for (const g of Object.keys(groups)) groups[g].sort((a, b) => (a.title || a.name).localeCompare(b.title || b.name));
  return Object.fromEntries(Object.entries(groups).sort(([a], [b]) => a.localeCompare(b)));
}

export function searchLibrary(items = [], query = "") {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return items;
  return items.filter((item) => [item.title, item.name, item.composer, item.group, item.source].some((v) => String(v || "").toLowerCase().includes(q)));
}
