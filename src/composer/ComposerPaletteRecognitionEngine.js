// src/composer/ComposerPaletteRecognitionEngine.js
// v143 — Clean Palette Recognition + Apply Contract
// One small normalization layer so palette buttons, click, drag/drop and command engine
// always see the same canonical tool shape. This fixes "palette notes not recognized"
// caused by partial drag payloads / legacy aliases / inconsistent note ids.

import { findPaletteItemById } from "./ComposerPaletteCatalog.js";

export const COMPOSER_PALETTE_RECOGNITION_VERSION = "v143+v158.3-workspace-palette-recognition-contract";

const DURATION_FROM_ID = {
  "note-whole": "whole",
  "note-half": "half",
  "note-quarter": "quarter",
  "note-eighth": "eighth",
  "note-sixteenth": "sixteenth",
  "note-thirtysecond": "thirtysecond",
  "note-thirty-second": "thirty-second",
  "note-sixtyfourth": "sixtyfourth",
  "note-sixty-fourth": "sixty-fourth",
  "rest-whole": "whole",
  "rest-half": "half",
  "rest-quarter": "quarter",
  "rest-eighth": "eighth",
  "rest-sixteenth": "sixteenth",
  "rest-thirtysecond": "thirtysecond",
  "rest-thirty-second": "thirty-second",
  "rest-sixtyfourth": "sixtyfourth",
  "rest-sixty-fourth": "sixty-fourth"
};

export function durationFromPaletteTool(tool = {}) {
  const raw = String(tool.rawId || tool.id || tool.value || "");
  const tail = raw.split(".").pop();
  if (DURATION_FROM_ID[tail]) return DURATION_FROM_ID[tail];
  if (["breve","whole","dotted-half","half","dotted-quarter","quarter","quarter-triplet","dotted-eighth","eighth","eighth-triplet","dotted-sixteenth","sixteenth","sixteenth-triplet","thirty-second","thirtysecond","sixty-fourth","sixtyfourth"].includes(String(tool.value))) return tool.value;
  if (/whole/i.test(raw)) return "whole";
  if (/half/i.test(raw)) return "half";
  if (/quarter|đen|den/i.test(raw)) return "quarter";
  if (/eighth|móc đơn|moc don/i.test(raw)) return "eighth";
  if (/sixteenth|16th|16|móc kép|moc kep/i.test(raw)) return "sixteenth";
  if (/thirtysecond|thirty-second|32nd|32/i.test(raw)) return "thirtysecond";
  if (/sixtyfourth|sixty-fourth|64th|64/i.test(raw)) return "sixtyfourth";
  return "quarter";
}

export function canonicalPaletteTool(tool = {}) {
  if (!tool) return null;
  const fromCatalog = tool.id ? findPaletteItemById(tool.id) : null;
  const merged = { ...(fromCatalog || {}), ...(tool || {}) };
  const id = String(merged.id || "");
  const rawId = String(merged.rawId || id.split(".").pop() || merged.value || merged.type || "");
  let type = merged.type || "unknown";
  let value = merged.value;

  if (id.startsWith("notes.note-") || rawId.startsWith("note-")) {
    type = "note";
    value = durationFromPaletteTool({ ...merged, rawId });
  }
  if (id.startsWith("rests.rest-") || rawId.startsWith("rest-")) {
    type = "rest";
    value = durationFromPaletteTool({ ...merged, rawId });
  }

  // v158.3: normalize legacy Score Studio sidebar payloads. This was the real reason
  // the visible workspace did not change: PlaybackLab used old V86 tools while the
  // professional palette/catalog had been upgraded separately.
  const rawValue = String(value ?? merged.value ?? rawId ?? "");
  if (type === "note" || type === "rest") {
    value = durationFromPaletteTool({ ...merged, rawId, value: rawValue });
  }
  if (type === "clef") {
    const v = rawValue.toUpperCase();
    if (v === "G" || v === "TREBLE" || v === "G2") value = "G2";
    else if (v === "F" || v === "BASS" || v === "F4") value = "F4";
    else if (v === "C-ALTO" || v === "ALTO" || v === "C3") value = "C3";
    else if (v === "C-TENOR" || v === "TENOR" || v === "C4") value = "C4";
    else if (v === "G-8VA" || v === "G1") value = "G1";
    else if (v === "F-8VB" || v === "F3") value = "F3";
    else if (v === "TAB") value = "TAB";
  }
  if (type === "key") {
    if (/sharp/i.test(rawValue)) value = Number(rawValue.match(/-?\d+/)?.[0] || 1);
    else if (/flat/i.test(rawValue)) value = -Number(rawValue.match(/-?\d+/)?.[0] || 1);
    else value = Number(rawValue || 0);
  }
  if (type === "time") {
    if (rawValue === "common") value = "common";
    else if (rawValue === "cut") value = "cut";
    else value = rawValue || "4/4";
  }
  if (id === "rests.hidden" || rawId === "hidden") type = "hiddenRest";
  if (id === "rests.multimeasure" || rawId === "multimeasure") type = "multiMeasureRest";
  if (String(rawId).includes("dotted") && id.startsWith("rests.")) type = "dottedRest";

  return {
    ...merged,
    id: id || `${merged.category || merged.groupId || "tool"}.${rawId}`,
    rawId,
    type,
    value: value === undefined || value === null || value === "" ? durationFromPaletteTool({ ...merged, rawId }) : value,
    label: merged.label || rawId,
    symbol: merged.symbol || merged.preview || merged.label || rawId,
    preview: merged.preview || merged.symbol || merged.label || rawId,
    __canonical: true
  };
}

export function isInsertNoteTool(tool = {}) {
  return canonicalPaletteTool(tool)?.type === "note";
}

export function isInsertRestTool(tool = {}) {
  const t = canonicalPaletteTool(tool)?.type;
  return t === "rest" || t === "hiddenRest" || t === "dottedRest" || t === "multiMeasureRest";
}

export function paletteToolToInputState(tool = {}) {
  const t = canonicalPaletteTool(tool);
  if (!t) return null;
  if (t.type === "note" || t.type === "rest" || t.type === "graceNote" || t.type === "cueNote" || t.type === "slashNote" || t.type === "ghostNote") {
    return { durationId: durationFromPaletteTool(t), insertType: t.type };
  }
  return null;
}
