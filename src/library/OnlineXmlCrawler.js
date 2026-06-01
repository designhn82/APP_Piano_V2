// src/library/OnlineXmlCrawler.js
// Online XML Crawler v2
// Mục tiêu:
// - Không phụ thuộc 1 nguồn mặc định hay GitHub API dễ 403.
// - Cho phép người dùng nhập nguồn quét từ localStorage.
// - Hỗ trợ direct .xml/.musicxml/.mxl URL và trang HTML chứa link .xml/.musicxml/.mxl.
// - Lọc piano chặt hơn, tránh violin/guitar/vocal.
// - Không spam console error 404.

const SOURCE_KEY = "piano.online.scan.sources.v2";

const DEFAULT_SOURCE_URLS = [
  // Nguồn mẫu chỉ để test. Người dùng nên nhập thêm nguồn raw trực tiếp.
  "https://raw.githubusercontent.com/musescore/MuseScore/master/share/instruments/instruments.xml"
];

const REJECT_WORDS = [
  "violin", "violon", "viola", "cello", "flute", "guitar", "trumpet", "clarinet",
  "saxophone", "drum", "percussion", "voice", "vocal", "choir", "orchestra", "brass"
];

const PIANO_WORDS = [
  "piano", "pianoforte", "keyboard", "solo-piano", "piano-solo", "klavier"
];

export function getOnlineScanSourceText() {
  try {
    return localStorage.getItem(SOURCE_KEY) || DEFAULT_SOURCE_URLS.join("\n");
  } catch {
    return DEFAULT_SOURCE_URLS.join("\n");
  }
}

export function setOnlineScanSourceText(text) {
  try {
    localStorage.setItem(SOURCE_KEY, String(text || ""));
  } catch {
    // ignore storage errors
  }
}

export function getOnlineScanSourceUrls() {
  return getOnlineScanSourceText()
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean)
    .filter((x) => !x.startsWith("#"));
}

export function pianoOnlyQuery(q = "") {
  const s = String(q || "").trim();
  if (!s) return "piano musicxml";
  return s.toLowerCase().includes("piano") ? s : `${s} piano`;
}

export function looksLikePianoUrlOrTitle(value = "") {
  const t = String(value || "").toLowerCase();
  if (REJECT_WORDS.some((w) => t.includes(w))) return false;
  if (PIANO_WORDS.some((w) => t.includes(w))) return true;

  // Classical names are allowed but not trusted unless XML content confirms piano.
  const maybe = ["bach", "mozart", "beethoven", "chopin", "debussy", "czerny", "hanon", "burgmuller", "rose"];
  return maybe.some((w) => t.includes(w));
}

export function looksLikeMusicXml(text = "") {
  const s = String(text || "");
  return s.includes("<score-partwise") || s.includes("<score-timewise") || (s.includes("<score") && s.includes("<part"));
}

export function looksLikePianoXml(text = "") {
  const s = String(text || "").toLowerCase();

  const bannedInstrument = REJECT_WORDS.some((w) =>
    s.includes(`<part-name>${w}`) ||
    s.includes(`<instrument-name>${w}`) ||
    s.includes(`<instrument-abbreviation>${w}`)
  );

  if (bannedInstrument && !s.includes("piano")) return false;

  if (
    s.includes("<part-name>piano") ||
    s.includes("<instrument-name>piano") ||
    s.includes(">piano<") ||
    s.includes("pianoforte") ||
    s.includes("keyboard")
  ) return true;

  const grandStaff =
    s.includes("<staves>2</staves>") ||
    (s.includes("<sign>g</sign>") && s.includes("<sign>f</sign>"));

  return grandStaff;
}

function titleFromUrl(url) {
  try {
    const u = new URL(url);
    const name = decodeURIComponent(u.pathname.split("/").pop() || "online-score.xml");
    return name || "online-score.xml";
  } catch {
    return String(url).split("/").pop() || "online-score.xml";
  }
}

function absolutizeUrl(link, baseUrl) {
  try {
    return new URL(link, baseUrl).href;
  } catch {
    return link;
  }
}

export function extractMusicXmlLinksFromText(htmlOrText, baseUrl = "") {
  const text = String(htmlOrText || "");
  const links = new Set();

  // href="...xml"
  const hrefRegex = /href=["']([^"']+\.(?:xml|musicxml|mxl)(?:\?[^"']*)?)["']/gi;
  let m;
  while ((m = hrefRegex.exec(text))) {
    links.add(absolutizeUrl(m[1], baseUrl));
  }

  // raw URLs in text
  const rawRegex = /(https?:\/\/[^\s"'<>]+\.(?:xml|musicxml|mxl)(?:\?[^\s"'<>]*)?)/gi;
  while ((m = rawRegex.exec(text))) {
    links.add(m[1]);
  }

  return Array.from(links);
}

async function safeFetchText(url, timeoutMs = 12000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      cache: "no-store",
      headers: { "Accept": "application/xml,text/xml,text/plain,text/html,*/*" }
    });

    if (!res.ok) {
      return { ok: false, status: res.status, url, text: "" };
    }

    return { ok: true, status: res.status, url, text: await res.text() };
  } catch (e) {
    return { ok: false, status: 0, url, text: "", error: e?.message || String(e) };
  } finally {
    clearTimeout(timer);
  }
}

async function inspectCandidateUrl(url, query) {
  const title = titleFromUrl(url);
  const titleOk = looksLikePianoUrlOrTitle(`${title} ${url} ${query}`);

  // Nếu title/url đã rõ là violin/guitar thì loại sớm.
  if (!titleOk && REJECT_WORDS.some((w) => `${title} ${url}`.toLowerCase().includes(w))) {
    return null;
  }

  const fetched = await safeFetchText(url);
  if (!fetched.ok) return null;

  const text = fetched.text;
  if (!looksLikeMusicXml(text)) return null;

  // Chỉ nhận piano nếu title/url hoặc XML content nói là piano/grand staff.
  if (!titleOk && !looksLikePianoXml(text)) return null;
  if (!looksLikePianoXml(text) && !titleOk) return null;

  return {
    id: `online-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title,
    name: title,
    url,
    sourceUrl: url,
    xml: text,
    size: text.length,
    kind: "online-musicxml",
    pianoLikely: looksLikePianoXml(text) || titleOk
  };
}

async function scanSource(sourceUrl, query, limitPerSource = 20) {
  const lower = sourceUrl.toLowerCase();

  // Direct MusicXML URL.
  if (/\.(xml|musicxml|mxl)(\?|$)/i.test(lower)) {
    const item = await inspectCandidateUrl(sourceUrl, query);
    return item ? [item] : [];
  }

  // HTML/text page containing XML links.
  const fetched = await safeFetchText(sourceUrl);
  if (!fetched.ok) return [];

  const links = extractMusicXmlLinksFromText(fetched.text, sourceUrl)
    .filter((url) => looksLikePianoUrlOrTitle(`${url} ${query}`))
    .slice(0, limitPerSource);

  const results = [];
  for (const link of links) {
    const item = await inspectCandidateUrl(link, query);
    if (item) results.push(item);
  }

  return results;
}

export async function scanInternetXmlLibraryMulti(query = "", options = {}) {
  const q = pianoOnlyQuery(query);
  const limit = Number(options.limit || options.maxResults || 40);
  const perSource = Number(options.limitPerSource || 20);
  const sourceUrls = Array.isArray(options.sources) && options.sources.length
    ? options.sources
    : getOnlineScanSourceUrls();

  const results = [];
  const seen = new Set();

  for (const source of sourceUrls) {
    if (results.length >= limit) break;

    const items = await scanSource(source, q, perSource);
    for (const item of items) {
      const key = item.url || item.title;
      if (seen.has(key)) continue;
      seen.add(key);
      results.push(item);
      if (results.length >= limit) break;
    }
  }

  return results;
}

export async function scanInternetXmlLibrary(query = "", options = {}) {
  return scanInternetXmlLibraryMulti(query, options);
}

export async function scanOnlineMusicXmlLibrary(query = "", options = {}) {
  return scanInternetXmlLibraryMulti(query, options);
}

// Aliases để tránh vỡ import cũ.
export const scanInternetXmlLibraryMultiPiano = scanInternetXmlLibraryMulti;
export const searchOnlineXmlLibrary = scanInternetXmlLibraryMulti;
