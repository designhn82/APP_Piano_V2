// src/composer/ComposerSymbolSystem.js
import { ENGRAVING_METRICS_V160 } from "./engraving/EngravingMetrics.js";
import { noteheadPathForDuration, restPathForDuration, flagPathV160, stemForHeads } from "./engraving/SmuflGlyphMap.js";
// v110 — central notation symbol system inspired by SMuFL/MuseScore concepts.
// We do not ship MuseScore/Leland/Bravura font files here. This module provides
// clean SVG geometry + semantic ids so palette, editor, import and export stop
// drawing symbols differently in different places.

export const COMPOSER_SYMBOL_SYSTEM_VERSION = 16100;

export const ENGRAVING_UNITS = {
  staffLineGap: ENGRAVING_METRICS_V160.staffLineGap,
  noteheadRx: ENGRAVING_METRICS_V160.noteheadWidth / 2,
  noteheadRy: ENGRAVING_METRICS_V160.noteheadHeight / 2,
  stemLength: ENGRAVING_METRICS_V160.stemLength,
  stemWidth: ENGRAVING_METRICS_V160.stemWidth,
  beamThickness: ENGRAVING_METRICS_V160.beamThickness,
  beamGap: ENGRAVING_METRICS_V160.beamGap,
  accidentalOffset: ENGRAVING_METRICS_V160.accidentalToHeadGap,
  ledgerWidth: ENGRAVING_METRICS_V160.ledgerWidth,
  minNoteGap: ENGRAVING_METRICS_V160.minEventGap
};


export const SCORE_GLYPH_SCALE = ENGRAVING_METRICS_V160.scoreScale;

export const ACCIDENTAL_RENDER_MAP = Object.freeze({
  sharp: "♯", flat: "♭", natural: "♮",
  "double-sharp": "𝄪", "double-flat": "𝄫",
  "quarter-sharp": "𝄲", "quarter-flat": "𝄳",
  "three-quarter-sharp": "𝄰", "three-quarter-flat": "𝄱",
  "courtesy-sharp": "(♯)", "courtesy-flat": "(♭)", "courtesy-natural": "(♮)",
  "bracket-sharp": "[♯]", "bracket-flat": "[♭]",
  "#": "♯", "♯": "♯", "b": "♭", "♭": "♭", "♮": "♮"
});

export function normalizeAccidentalId(value = "") {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const v = raw.toLowerCase().replace(/[\s_]+/g, "-");
  if (["#", "sharp", "thang", "thăng"].includes(v)) return "sharp";
  if (["b", "flat", "giang", "giáng"].includes(v)) return "flat";
  if (["natural", "binh", "bình", "♮"].includes(v)) return "natural";
  if (["double-sharp", "doublesharp", "x"].includes(v)) return "double-sharp";
  if (["double-flat", "doubleflat"].includes(v)) return "double-flat";
  if (v.includes("courtesy") && v.includes("sharp")) return "courtesy-sharp";
  if (v.includes("courtesy") && v.includes("flat")) return "courtesy-flat";
  if (v.includes("courtesy") && v.includes("natural")) return "courtesy-natural";
  if (v.includes("bracket") && v.includes("sharp")) return "bracket-sharp";
  if (v.includes("bracket") && v.includes("flat")) return "bracket-flat";
  if (v.includes("quarter") && v.includes("sharp") && !v.includes("three")) return "quarter-sharp";
  if (v.includes("quarter") && v.includes("flat") && !v.includes("three")) return "quarter-flat";
  if ((v.includes("three") || v.includes("3/4")) && v.includes("sharp")) return "three-quarter-sharp";
  if ((v.includes("three") || v.includes("3/4")) && v.includes("flat")) return "three-quarter-flat";
  if (raw === "♯") return "sharp";
  if (raw === "♭") return "flat";
  return v;
}

export function accidentalGlyph(value = "") {
  const id = normalizeAccidentalId(value);
  return ACCIDENTAL_RENDER_MAP[id] || ACCIDENTAL_RENDER_MAP[String(value || "")] || "";
}

export const DURATION_SYMBOLS = {
  whole: { id: 'whole', notehead: 'whole', flags: 0, beams: 0, filled: false, stem: false, rest: '𝄻', label: 'Tròn' },
  half: { id: 'half', notehead: 'half', flags: 0, beams: 0, filled: false, stem: true, rest: '𝄼', label: 'Trắng' },
  quarter: { id: 'quarter', notehead: 'black', flags: 0, beams: 0, filled: true, stem: true, rest: '𝄽', label: 'Đen' },
  eighth: { id: 'eighth', notehead: 'black', flags: 1, beams: 1, filled: true, stem: true, rest: '𝄾', label: 'Móc đơn' },
  sixteenth: { id: 'sixteenth', notehead: 'black', flags: 2, beams: 2, filled: true, stem: true, rest: '𝄿', label: 'Móc kép' },
  thirtysecond: { id: 'thirtysecond', notehead: 'black', flags: 3, beams: 3, filled: true, stem: true, rest: '𝅀', label: '32nd' },
  sixtyfourth: { id: 'sixtyfourth', notehead: 'black', flags: 4, beams: 4, filled: true, stem: true, rest: '𝅁', label: '64th' }
};

export const CLEF_SYMBOLS = {
  G: { id: 'G', glyph: '𝄞', label: 'Khóa Sol' },
  F: { id: 'F', glyph: '𝄢', label: 'Khóa Fa' },
  C: { id: 'C', glyph: '𝄡', label: 'Khóa Đô' },
  TAB: { id: 'TAB', glyph: 'TAB', label: 'Tab' }
};

export const BARLINE_SYMBOLS = {
  regular: { id: 'regular', glyph: '|', label: 'Single' },
  single: { id: 'single', glyph: '|', label: 'Single' },
  double: { id: 'double', glyph: '||', label: 'Double' },
  final: { id: 'final', glyph: '𝄂', label: 'Final' },
  'repeat-start': { id: 'repeat-start', glyph: '𝄆', label: 'Repeat start' },
  'repeat-end': { id: 'repeat-end', glyph: '𝄇', label: 'Repeat end' },
  dashed: { id: 'dashed', glyph: '¦', label: 'Dashed' },
  heavy: { id: 'heavy', glyph: '𝄂', label: 'Heavy' }
};

export const ARTICULATION_SYMBOLS = {
  staccato: { id: 'staccato', glyph: '•', y: -13, label: 'Staccato' },
  staccatissimo: { id: 'staccatissimo', glyph: '▾', y: -16, label: 'Staccatissimo' },
  accent: { id: 'accent', glyph: '>', y: -14, label: 'Accent' },
  tenuto: { id: 'tenuto', glyph: '—', y: -14, label: 'Tenuto' },
  marcato: { id: 'marcato', glyph: '^', y: -16, label: 'Marcato' },
  'strong-accent': { id: 'strong-accent', glyph: '𝆜', y: -16, label: 'Strong accent' },
  spiccato: { id: 'spiccato', glyph: 'ˇ', y: -14, label: 'Spiccato' },
  portato: { id: 'portato', glyph: '—•', y: -15, label: 'Portato' },
  fermata: { id: 'fermata', glyph: '𝄐', y: -24, label: 'Fermata' },
  'short-fermata': { id: 'short-fermata', glyph: '𝄐', y: -23, label: 'Short fermata' },
  'long-fermata': { id: 'long-fermata', glyph: '𝄐', y: -25, label: 'Long fermata' },
  breath: { id: 'breath', glyph: '’', y: -23, label: 'Breath mark' },
  caesura: { id: 'caesura', glyph: '//', y: -22, label: 'Caesura' },
  'up-bow': { id: 'up-bow', glyph: '∨', y: -20, label: 'Up bow' },
  'down-bow': { id: 'down-bow', glyph: 'Π', y: -20, label: 'Down bow' },
  'snap-pizzicato': { id: 'snap-pizzicato', glyph: '⊙', y: -20, label: 'Snap pizzicato' }
};

export const DYNAMIC_SYMBOLS = ['ppp','pp','p','mp','mf','f','ff','fff','sfz','fp','rfz'];

export function durationSymbol(durationId = 'quarter') {
  return DURATION_SYMBOLS[durationId] || DURATION_SYMBOLS.quarter;
}

export function clefSymbol(id = 'G') {
  const normalized = String(id || 'G').startsWith('F') ? 'F' : String(id || 'G').startsWith('C') ? 'C' : String(id || 'G').startsWith('TAB') ? 'TAB' : 'G';
  return CLEF_SYMBOLS[normalized] || CLEF_SYMBOLS.G;
}

export function barlineSymbol(id = 'regular') {
  return BARLINE_SYMBOLS[id] || BARLINE_SYMBOLS.regular;
}

export function articulationSymbol(id = '') {
  return ARTICULATION_SYMBOLS[id] || null;
}

export function noteheadClass(durationId = 'quarter') {
  return `notehead-${durationSymbol(durationId).notehead}`;
}

export function beamCount(durationId = 'quarter') {
  return durationSymbol(durationId).beams || 0;
}

export function flagCount(durationId = 'quarter') {
  return durationSymbol(durationId).flags || 0;
}

export function shouldStem(durationId = 'quarter') {
  return !!durationSymbol(durationId).stem;
}

export function restGlyph(durationId = 'quarter') {
  return durationSymbol(durationId).rest || '𝄽';
}


// v131 — Professional SVG notation primitives.
// These are custom SVG primitives designed for readable editing.
// They avoid relying on system music fonts, so notes do not degrade into odd glyphs.

export const NOTEHEAD_GEOMETRY = {
  breve: { rx: ENGRAVING_METRICS_V160.noteheadWidth / 2 + 0.26, ry: ENGRAVING_METRICS_V160.noteheadHeight / 2 + 0.05, hollow: true, innerRx: ENGRAVING_METRICS_V160.hollowInnerWidth / 2, innerRy: ENGRAVING_METRICS_V160.hollowInnerHeight / 2, angle: ENGRAVING_METRICS_V160.noteheadAngle, sideBars: true },
  whole: { rx: ENGRAVING_METRICS_V160.noteheadWidth / 2 + 0.12, ry: ENGRAVING_METRICS_V160.noteheadHeight / 2, hollow: true, innerRx: ENGRAVING_METRICS_V160.hollowInnerWidth / 2, innerRy: ENGRAVING_METRICS_V160.hollowInnerHeight / 2, angle: ENGRAVING_METRICS_V160.noteheadAngle },
  half: { rx: ENGRAVING_METRICS_V160.noteheadWidth / 2, ry: ENGRAVING_METRICS_V160.noteheadHeight / 2, hollow: true, innerRx: ENGRAVING_METRICS_V160.hollowInnerWidth / 2, innerRy: ENGRAVING_METRICS_V160.hollowInnerHeight / 2, angle: ENGRAVING_METRICS_V160.noteheadAngle },
  quarter: { rx: ENGRAVING_METRICS_V160.noteheadWidth / 2 - 0.10, ry: ENGRAVING_METRICS_V160.noteheadHeight / 2 - 0.10, hollow: false, angle: ENGRAVING_METRICS_V160.noteheadAngle },
  eighth: { rx: ENGRAVING_METRICS_V160.noteheadWidth / 2 - 0.10, ry: ENGRAVING_METRICS_V160.noteheadHeight / 2 - 0.10, hollow: false, angle: ENGRAVING_METRICS_V160.noteheadAngle },
  sixteenth: { rx: ENGRAVING_METRICS_V160.noteheadWidth / 2 - 0.10, ry: ENGRAVING_METRICS_V160.noteheadHeight / 2 - 0.10, hollow: false, angle: ENGRAVING_METRICS_V160.noteheadAngle },
  thirtysecond: { rx: ENGRAVING_METRICS_V160.noteheadWidth / 2 - 0.10, ry: ENGRAVING_METRICS_V160.noteheadHeight / 2 - 0.10, hollow: false, angle: ENGRAVING_METRICS_V160.noteheadAngle },
  sixtyfourth: { rx: ENGRAVING_METRICS_V160.noteheadWidth / 2 - 0.10, ry: ENGRAVING_METRICS_V160.noteheadHeight / 2 - 0.10, hollow: false, angle: ENGRAVING_METRICS_V160.noteheadAngle }
};

export const SCORE_NOTEHEAD_PATHS = {
  // Independent Bezier glyphs tuned for readable staff engraving, not copied from MuseScore.
  // The body is deliberately smaller than palette icons; stems attach at the right/left optical edge.
  filled: {
    outer: "M -3.18 0.10 C -2.64 -1.46 -0.48 -2.42 1.34 -1.96 C 3.16 -1.52 3.72 0.02 2.24 1.18 C 0.62 2.42 -1.80 2.30 -2.94 0.88 C -3.30 0.44 -3.36 0.18 -3.18 0.10 Z"
  },
  hollow: {
    outer: "M -3.58 0.05 C -3.02 -1.66 -0.62 -2.62 1.46 -2.02 C 3.36 -1.48 3.88 0.16 2.30 1.32 C 0.68 2.50 -1.84 2.36 -3.16 0.82 C -3.56 0.36 -3.66 0.12 -3.58 0.05 Z",
    inner: "M -1.52 0.16 C -1.06 -0.50 0.16 -0.94 1.08 -0.66 C 1.90 -0.40 1.94 0.32 1.06 0.70 C 0.10 1.14 -1.08 1.00 -1.52 0.16 Z"
  },
  whole: {
    outer: "M -3.82 0.02 C -3.18 -1.62 -0.76 -2.58 1.32 -2.10 C 3.44 -1.62 3.96 0.10 2.30 1.28 C 0.56 2.48 -1.92 2.34 -3.26 0.80 C -3.70 0.30 -3.94 0.08 -3.82 0.02 Z",
    inner: "M -1.66 0.16 C -1.20 -0.56 0.18 -1.02 1.20 -0.68 C 2.00 -0.40 2.06 0.28 1.16 0.68 C 0.12 1.14 -1.18 0.98 -1.66 0.16 Z"
  }
};

export const REST_SVG_PATHS = {
  breve: restPathForDuration("breve"),
  whole: restPathForDuration("whole"),
  half: restPathForDuration("half"),
  quarter: restPathForDuration("quarter"),
  eighth: restPathForDuration("eighth"),
  sixteenth: restPathForDuration("sixteenth"),
  thirtysecond: restPathForDuration("thirtysecond"),
  sixtyfourth: restPathForDuration("sixtyfourth")
};

export function scoreNoteheadPath(durationId = "quarter") {
  return noteheadPathForDuration(durationId);
}

export const ORNAMENT_SYMBOLS = {
  trill: { id: "trill", glyph: "tr", label: "Trill" },
  mordent: { id: "mordent", glyph: "𝆝", label: "Mordent" },
  turn: { id: "turn", glyph: "𝆗", label: "Turn" },
  invertedTurn: { id: "invertedTurn", glyph: "𝆙", label: "Inverted turn" }
};

export const PEDAL_SYMBOLS = {
  pedalStart: { id: "pedalStart", glyph: "Ped.", label: "Pedal start" },
  pedalStop: { id: "pedalStop", glyph: "*", label: "Pedal stop" },
  pedalLine: { id: "pedalLine", glyph: "Ped. ───── *", label: "Pedal line" }
};

export function scoreEngravingMetrics() { return ENGRAVING_UNITS; }

export function noteheadGeometry(durationId = "quarter") {
  return NOTEHEAD_GEOMETRY[durationId] || NOTEHEAD_GEOMETRY.quarter;
}

export function restSvgPath(durationId = "quarter") {
  return restPathForDuration(durationId);
}

export function flagPath(opts = {}) {
  return flagPathV160(opts);
}

export function stemGeometry({ x = 0, y = 0, direction = "up", chordTopY = y, chordBottomY = y } = {}) {
  return stemForHeads([{ noteX: x, y: chordTopY }, { noteX: x, y: chordBottomY }], direction);
}


export const ORNAMENT_RENDER_SYMBOLS = {
  trill: { id: "trill", glyph: "tr", label: "Trill" },
  mordent: { id: "mordent", glyph: "𝆝", label: "Mordent" },
  "inverted-mordent": { id: "inverted-mordent", glyph: "𝆞", label: "Inverted mordent" },
  turn: { id: "turn", glyph: "𝆗", label: "Turn" },
  "inverted-turn": { id: "inverted-turn", glyph: "𝆙", label: "Inverted turn" },
  "tremolo-1": { id: "tremolo-1", glyph: "/", label: "Tremolo 1" },
  "tremolo-2": { id: "tremolo-2", glyph: "//", label: "Tremolo 2" },
  "tremolo-3": { id: "tremolo-3", glyph: "///", label: "Tremolo 3" },
  "arpeggio-up": { id: "arpeggio-up", glyph: "⇈", label: "Arpeggio up" },
  "arpeggio-down": { id: "arpeggio-down", glyph: "⇊", label: "Arpeggio down" }
};

export function ornamentSymbol(id = "") {
  return ORNAMENT_RENDER_SYMBOLS[id] || (id ? { id, glyph: String(id).slice(0, 8), label: id } : null);
}

export function noteheadStyleClass(style = "normal") {
  return `notehead-style-${String(style || "normal").replace(/[^a-z0-9_-]/gi, "-")}`;
}
