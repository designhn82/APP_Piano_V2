// src/library/PianoOnlineFilter.js
export const PIANO_KEYWORDS = ["piano","keyboard","pianoforte","solo piano","piano solo","beginner piano","easy piano","classical piano"];
export const REJECT_KEYWORDS = ["violin","violon","viola","cello","flute","guitar","trumpet","clarinet","saxophone","drum","percussion","vocal","choir","voice","orchestra","brass"];

export function looksLikePianoTitle(title = "") {
  const t = String(title || "").toLowerCase();
  if (REJECT_KEYWORDS.some((x) => t.includes(x))) return false;
  if (PIANO_KEYWORDS.some((x) => t.includes(x))) return true;
  const maybe = ["bach","mozart","beethoven","chopin","debussy","burgmuller","czerny","hanon","rose"];
  return maybe.some((x) => t.includes(x));
}

export function pianoOnlyQuery(q = "") {
  const base = String(q || "").trim();
  const withPiano = base.toLowerCase().includes("piano") ? base : `${base} piano`;
  return `${withPiano} musicxml piano solo -violin -guitar -flute -choir -vocal -orchestra`;
}

export function filterPianoOnlineResults(results = []) {
  return results.filter((r) => looksLikePianoTitle(r.title || r.name || r.path || r.url || ""));
}
