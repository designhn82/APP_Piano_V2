// src/composer/ComposerSmuflPaletteGlyphCore.js
// v158.1 — SMuFL/engraving palette glyph metadata polish.
// The project does not bundle MuseScore/Leland/Bravura font files. This module
// therefore keeps every palette item semantic and lets the React renderer draw
// score-like SVG primitives instead of relying on raw browser Unicode fallback.

export const COMPOSER_SMUFL_PALETTE_GLYPH_VERSION = "v175-v171-advanced-palette-glyph-core-stabilized";

export const SMUFL_PALETTE_DURATION_ORDER = Object.freeze([
  "breve",
  "whole",
  "half",
  "quarter",
  "eighth",
  "sixteenth",
  "thirtysecond",
  "sixtyfourth"
]);

const NOTE_GLYPHS = Object.freeze({
  breve: { kind: "note", durationId: "breve", notehead: "breve", stem: false, beams: 0, dots: 0, label: "Breve" },
  whole: { kind: "note", durationId: "whole", notehead: "whole", stem: false, beams: 0, dots: 0, label: "Whole note" },
  half: { kind: "note", durationId: "half", notehead: "half", stem: true, beams: 0, dots: 0, label: "Half note" },
  quarter: { kind: "note", durationId: "quarter", notehead: "black", stem: true, beams: 0, dots: 0, label: "Quarter note" },
  eighth: { kind: "note", durationId: "eighth", notehead: "black", stem: true, beams: 1, dots: 0, label: "Eighth note" },
  sixteenth: { kind: "note", durationId: "sixteenth", notehead: "black", stem: true, beams: 2, dots: 0, label: "Sixteenth note" },
  thirtysecond: { kind: "note", durationId: "thirtysecond", notehead: "black", stem: true, beams: 3, dots: 0, label: "Thirty-second note" },
  sixtyfourth: { kind: "note", durationId: "sixtyfourth", notehead: "black", stem: true, beams: 4, dots: 0, label: "Sixty-fourth note" }
});

const REST_GLYPHS = Object.freeze({
  breve: { kind: "rest", durationId: "breve", restShape: "breve", dots: 0, label: "Breve rest" },
  whole: { kind: "rest", durationId: "whole", restShape: "whole", dots: 0, label: "Whole rest" },
  half: { kind: "rest", durationId: "half", restShape: "half", dots: 0, label: "Half rest" },
  quarter: { kind: "rest", durationId: "quarter", restShape: "quarter", dots: 0, label: "Quarter rest" },
  eighth: { kind: "rest", durationId: "eighth", restShape: "eighth", dots: 0, label: "Eighth rest" },
  sixteenth: { kind: "rest", durationId: "sixteenth", restShape: "sixteenth", dots: 0, label: "Sixteenth rest" },
  thirtysecond: { kind: "rest", durationId: "thirtysecond", restShape: "thirtysecond", dots: 0, label: "Thirty-second rest" },
  sixtyfourth: { kind: "rest", durationId: "sixtyfourth", restShape: "sixtyfourth", dots: 0, label: "Sixty-fourth rest" }
});

function stripDotted(value = "") {
  return String(value || "quarter")
    .replace(/^double[- ]?dotted-/, "")
    .replace(/^dotted-/, "")
    .replace(/-double[- ]?dotted$/, "")
    .replace(/-dotted$/, "")
    .replace(/-triplet$/, "");
}

function dottedCountFromTool(tool = {}) {
  const id = `${tool.id || ""} ${tool.rawId || ""} ${tool.value || ""} ${tool.type || ""} ${tool.label || ""}`;
  if (/double[- ]?dotted/i.test(id)) return 2;
  if (Number.isFinite(Number(tool.dots))) return Number(tool.dots);
  return /dotted|chấm dôi/i.test(id) ? 1 : 0;
}

export function normalizeDurationValue(value = "quarter", tool = {}) {
  const typeHint = String(tool.type || "").toLowerCase();
  if (/acciaccatura|appoggiatura|grace/.test(typeHint) && !/(whole|half|quarter|eighth|sixteenth|32|64|thirty|sixty)/i.test(String(value))) return "eighth";
  const v = stripDotted(value);
  if (v === "32nd" || v === "thirty-second" || v === "thirty_second" || v === "thirty-second-note") return "thirtysecond";
  if (v === "64th" || v === "sixty-fourth" || v === "sixty_fourth" || v === "sixty-fourth-note") return "sixtyfourth";
  if (v === "16th" || v === "sixteenth") return "sixteenth";
  if (v === "8th") return "eighth";
  if (v === "4th") return "quarter";
  if (v === "2nd") return "half";
  if (v === "1st") return "whole";
  if (v === "breve") return "breve";
  return NOTE_GLYPHS[v] ? v : "quarter";
}

export function smuflGlyphForPaletteTool(tool = {}) {
  const category = String(tool.category || "");
  const type = String(tool.type || "");
  const value = normalizeDurationValue(tool.value || tool.durationId || "quarter", tool);
  const dots = dottedCountFromTool(tool);
  const haystack = `${type} ${tool.id || ""} ${tool.rawId || ""} ${tool.label || ""}`;

  if (category === "notes" || type === "note") {
    const base = NOTE_GLYPHS[value] || NOTE_GLYPHS.quarter;
    const extra = {};
    if (/grace|acciaccatura|appoggiatura/i.test(haystack)) extra.grace = true;
    if (/acciaccatura/i.test(haystack)) extra.slash = true;
    if (/cue/i.test(haystack)) extra.cue = true;
    if (/slash/i.test(haystack)) extra.notehead = "slash";
    if (/ghost/i.test(haystack)) extra.ghost = true;
    if (/triplet|liên ba/i.test(haystack)) extra.tuplet = { actual: 3, normal: 2 };
    return { ...base, ...extra, dots, family: "duration-note", renderer: "svg-smufl-note-v158p" };
  }

  if (category === "rests" || type === "rest" || /rest/i.test(type)) {
    const base = REST_GLYPHS[value] || REST_GLYPHS.quarter;
    const extra = {};
    if (/hidden/i.test(haystack)) extra.hidden = true;
    if (/multi/i.test(haystack)) extra.multimeasure = true;
    return { ...base, ...extra, dots, family: "duration-rest", renderer: "svg-smufl-rest-v158p" };
  }

  if (category === "noteheads" || type === "notehead") {
    return { kind: "notehead", notehead: String(tool.value || "normal"), durationId: "quarter", family: "notehead", renderer: "svg-smufl-notehead-v158p" };
  }

  if (category === "clefs" || type === "clef") {
    return { kind: "clef", family: "clefs", value: tool.value || tool.rawId || "G2", label: tool.label, renderer: "svg-smufl-clef-v158p" };
  }
  if (category === "key" || type === "key") {
    return { kind: "key", family: "key", fifths: Number(tool.value || 0), value: tool.value, label: tool.label, renderer: "svg-smufl-key-v158p" };
  }
  if (category === "time" || type === "time") {
    return { kind: "time", family: "time", value: tool.value || tool.rawId || "4/4", label: tool.label, renderer: "svg-smufl-time-v158p" };
  }
  if (category === "accidentals" || type === "accidental") {
    return { kind: "accidental", family: "accidentals", value: tool.value || tool.rawId, label: tool.label, renderer: "svg-smufl-accidental-v158p" };
  }
  if (category === "barlines" || type === "barline" || category === "repeats" || type === "repeat" || type === "ending") {
    return { kind: "barline", family: category || "barlines", value: tool.value || tool.rawId || tool.type, label: tool.label, symbol: tool.symbol, renderer: "svg-smufl-barline-v158p" };
  }
  if (category === "dynamics" || type === "dynamic") {
    return { kind: "dynamic", family: "dynamics", value: tool.value || tool.rawId, label: tool.label, renderer: "svg-smufl-dynamic-v158p" };
  }
  if (category === "articulations" || type === "articulation") {
    return { kind: "articulation", family: "articulations", value: tool.value || tool.rawId, label: tool.label, renderer: "svg-smufl-articulation-v158p" };
  }
  if (category === "ornaments" || ["ornament", "tremolo", "arpeggio", "glissando"].includes(type)) {
    return { kind: "ornament", family: "ornaments", value: tool.value || tool.rawId || type, label: tool.label, renderer: "svg-smufl-ornament-v158p" };
  }
  if (tool.renderMode === "line" || tool.applyMode === "line" || category === "lines") {
    return { kind: "line", family: "line", value: tool.value || tool.type, label: tool.label, renderer: "svg-line-v158p" };
  }

  return { kind: "text", family: category || type || "generic", value: tool.symbol || tool.value || tool.label || "", label: tool.label, renderer: "svg-smufl-symbol-v158p" };
}

export function decoratePaletteItemWithSmuflGlyph(tool = {}) {
  const smuflGlyph = smuflGlyphForPaletteTool(tool);
  const strict = ["notes", "rests", "noteheads", "clefs", "key", "time", "accidentals", "barlines", "repeats"].includes(tool.category);
  return {
    ...tool,
    smuflGlyph,
    glyphRenderer: smuflGlyph.renderer,
    glyphAudit: {
      version: COMPOSER_SMUFL_PALETTE_GLYPH_VERSION,
      semantic: Boolean(smuflGlyph.kind),
      shapeRenderer: /^svg-/.test(smuflGlyph.renderer || ""),
      noRawFallbackForCoreNotation: strict ? /^svg-/.test(smuflGlyph.renderer || "") : true,
      noRawFallbackForNoteOrRest: ["notes", "rests", "noteheads"].includes(tool.category) ? (smuflGlyph.renderer || "").includes("smufl") : true
    }
  };
}

export function auditPaletteSmuflCoverage(groups = []) {
  const all = groups.flatMap((g) => (g.items || []).map((item) => ({ group: g.id, item })));
  const noteRest = all.filter(({ group }) => ["notes", "rests", "noteheads"].includes(group));
  const coreNotation = all.filter(({ group }) => ["notes", "rests", "noteheads", "clefs", "key", "time", "accidentals", "barlines", "repeats"].includes(group));
  const missing = noteRest.filter(({ item }) => !(item.smuflGlyph?.renderer || item.glyphRenderer || "").includes("smufl"));
  const rawFallback = noteRest.filter(({ item }) => !item.glyphAudit?.noRawFallbackForNoteOrRest);
  const coreRawFallback = coreNotation.filter(({ item }) => !item.glyphAudit?.noRawFallbackForCoreNotation);
  return {
    version: COMPOSER_SMUFL_PALETTE_GLYPH_VERSION,
    groups: groups.length,
    totalItems: all.length,
    noteRestItems: noteRest.length,
    coreNotationItems: coreNotation.length,
    missing: missing.map(({ item }) => item.id),
    rawFallback: rawFallback.map(({ item }) => item.id),
    coreRawFallback: coreRawFallback.map(({ item }) => item.id),
    ok: missing.length === 0 && rawFallback.length === 0 && coreRawFallback.length === 0
  };
}
