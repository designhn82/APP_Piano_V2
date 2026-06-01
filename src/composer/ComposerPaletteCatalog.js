// src/composer/ComposerPaletteCatalog.js
// v139 — MuseScore-grade Palette Catalog + Symbol Command Coverage
// Data-first, MuseScore-like groups. Every item declares semantic type, target,
// applyMode, renderMode and exportMapping so command/render/export can evolve cleanly.

import { ARTICULATION_OPTIONS, DURATION_OPTIONS, DYNAMIC_OPTIONS, TIME_SIGNATURES } from "./ComposerEngine.js";
import { decoratePaletteItemWithSmuflGlyph, COMPOSER_SMUFL_PALETTE_GLYPH_VERSION } from "./ComposerSmuflPaletteGlyphCore.js";

export const COMPOSER_PALETTE_CATALOG_VERSION = "v171-advanced-symbol-library-complete";

export const PALETTE_APPLY_MODES = Object.freeze({
  INSERT: "insert",
  ATTACH: "attach",
  MEASURE: "measure",
  STAFF: "staff",
  SYSTEM: "system",
  LINE: "line"
});

export const PALETTE_TARGETS = Object.freeze({
  NOTE: "note",
  REST: "rest",
  EVENT: "event",
  MEASURE: "measure",
  STAFF: "staff",
  SYSTEM: "system",
  PAGE: "page"
});

export const PALETTE_RENDER_MODES = Object.freeze({
  NOTEHEAD: "notehead",
  REST: "rest",
  GLYPH: "glyph",
  TEXT: "text",
  LINE: "line",
  STRUCTURE: "structure",
  DIRECTION: "direction",
  LAYOUT: "layout"
});

function item(category, props) {
  const rawId = props.id || props.type || props.value;
  const base = {
    ...props,
    id: `${category}.${rawId}`,
    rawId,
    category,
    tags: props.tags || [],
    shortcut: props.shortcut || "",
    applyMode: props.applyMode || PALETTE_APPLY_MODES.ATTACH,
    target: props.target || PALETTE_TARGETS.EVENT,
    renderMode: props.renderMode || PALETTE_RENDER_MODES.GLYPH,
    exportMapping: props.exportMapping || { musicXml: props.type || "unknown" },
    preview: props.preview || props.symbol || props.label || props.value || "",
    paletteGlyphVersion: COMPOSER_SMUFL_PALETTE_GLYPH_VERSION
  };
  return decoratePaletteItemWithSmuflGlyph(base);
}

const durationSymbolMap = {
  whole: "𝅝",
  half: "𝅗𝅥",
  quarter: "♩",
  eighth: "♪",
  sixteenth: "♬",
  thirtysecond: "𝅘𝅥𝅯",
  sixtyfourth: "𝅘𝅥𝅰"
};

const restSymbolMap = {
  whole: "𝄻",
  half: "𝄼",
  quarter: "𝄽",
  eighth: "𝄾",
  sixteenth: "𝄿",
  thirtysecond: "𝅀",
  sixtyfourth: "𝅁"
};

const durationLabel = {
  whole: "Nốt tròn",
  half: "Nốt trắng",
  quarter: "Nốt đen",
  eighth: "Móc đơn",
  sixteenth: "Móc kép",
  thirtysecond: "Nốt 32",
  sixtyfourth: "Nốt 64"
};

const NOTE_INPUT_EXTRAS = [
  { id: "grace-eighth", type: "graceNote", value: "eighth", label: "Grace note", symbol: "♪", tags: ["grace", "acciaccatura", "appoggiatura"] },
  { id: "acciaccatura", type: "graceNote", value: "acciaccatura", label: "Acciaccatura", symbol: "𝆔", tags: ["grace", "slash"] },
  { id: "appoggiatura", type: "graceNote", value: "appoggiatura", label: "Appoggiatura", symbol: "𝆕", tags: ["grace"] },
  { id: "cue-quarter", type: "cueNote", value: "quarter", label: "Cue note", symbol: "♩", tags: ["cue", "small note"] },
  { id: "slash-quarter", type: "slashNote", value: "quarter", label: "Slash note", symbol: "╱", tags: ["slash", "rhythm slash"] },
  { id: "ghost-quarter", type: "ghostNote", value: "quarter", label: "Ghost note", symbol: "(♩)", tags: ["ghost", "parenthesis"] }
];

const REST_EXTRAS = [
  ["multimeasure", "Multi-measure rest", "𝄺"],
  ["hidden", "Hidden rest", "(𝄽)"],
  ["whole-dotted", "Dotted whole rest", "𝄻."],
  ["half-dotted", "Dotted half rest", "𝄼."],
  ["quarter-dotted", "Dotted quarter rest", "𝄽."]
];

const ACCIDENTALS = [
  ["sharp","Thăng","#"],["flat","Giáng","♭"],["natural","Bình","♮"],["double-sharp","Thăng kép","𝄪"],["double-flat","Giáng kép","𝄫"],
  ["courtesy-sharp","Courtesy sharp","(#)"],["courtesy-flat","Courtesy flat","(♭)"],["courtesy-natural","Courtesy natural","(♮)"],
  ["bracket-sharp","Bracket sharp","[#]"],["bracket-flat","Bracket flat","[♭]"],["quarter-sharp","Quarter sharp","𝄲"],["quarter-flat","Quarter flat","𝄳"],
  ["three-quarter-sharp","3/4 sharp","𝄰"],["three-quarter-flat","3/4 flat","𝄱"]
];

const ARTICULATIONS = [
  ["staccato","Staccato","•"],["staccatissimo","Staccatissimo","▾"],["tenuto","Tenuto","—"],["accent","Accent",">"],["marcato","Marcato","^"],["strong-accent","Strong accent","𝆜"],
  ["spiccato","Spiccato","ˇ"],["portato","Portato","—•"],["fermata","Fermata","𝄐"],["short-fermata","Short fermata","𝄐"],["long-fermata","Long fermata","𝄐"],
  ["breath","Breath mark","’"],["caesura","Caesura","//"],["up-bow","Up bow","∨"],["down-bow","Down bow","Π"],["snap-pizzicato","Snap pizz.","⊙"]
];

const ORNAMENTS = [
  ["trill","Trill","tr"],["trill-line","Trill line","tr~~~"],["mordent","Mordent","𝆝"],["inverted-mordent","Inverted mordent","𝆞"],
  ["turn","Turn","𝆗"],["inverted-turn","Inverted turn","𝆙"],["tremolo-1","Tremolo 1","/"],["tremolo-2","Tremolo 2","//"],["tremolo-3","Tremolo 3","///"],
  ["arpeggio-up","Arpeggio up","⇈"],["arpeggio-down","Arpeggio down","⇊"],["glissando","Glissando","gliss."],["slide","Slide","╱"]
];

const LINES = [
  ["slur","Slur","︵","slur"],["tie","Tie","‿","tie"],["hairpin-crescendo","Crescendo","<","hairpin"],["hairpin-diminuendo","Diminuendo",">","hairpin"],
  ["pedal-line","Pedal line","Ped.────*","pedal"],["ottava-8va","Ottava 8va","8va ───","ottava"],["ottava-8vb","Ottava 8vb","8vb ───","ottava"],
  ["trill-line","Trill line","tr~~~~","trill"],["glissando-line","Glissando line","gliss.──","glissando"],["volta-1","Volta 1","1. ───","volta"]
];

const TEXT_ITEMS = [
  ["tempo","tempoText","Tempo","𝅘𝅥 = 90"],
  ["expression","expression","Expression","dolce"],
  ["fingering","fingering","Fingering","1"],
  ["lyric","lyric","Lyric","la"],
  ["rehearsal","rehearsal","Rehearsal","A"],
  ["tempo-60","tempoText","Lento 60","𝅘𝅥 = 60"],["tempo-90","tempoText","Moderato 90","𝅘𝅥 = 90"],["tempo-120","tempoText","Allegro 120","𝅘𝅥 = 120"],
  ["rit","tempoText","Ritardando","rit."],["accel","tempoText","Accelerando","accel."],["a-tempo","tempoText","A tempo","a tempo"],["rubato","tempoText","Rubato","rubato"],
  ["expression-dolce","expression","Dolce","dolce"],["expression-espressivo","expression","Espressivo","espr."],["technique-pizz","expression","Pizzicato","pizz."],
  ["fingering-1","fingering","Finger 1","1"],["fingering-2","fingering","Finger 2","2"],["fingering-3","fingering","Finger 3","3"],["fingering-4","fingering","Finger 4","4"],["fingering-5","fingering","Finger 5","5"],
  ["lyric-la","lyric","Lyric","la"],["rehearsal-a","rehearsal","Rehearsal A","A"],["rehearsal-b","rehearsal","Rehearsal B","B"]
];

export const PROFESSIONAL_PALETTE_GROUPS = [
  {
    id: "notes",
    label: "Nốt",
    description: "Nhập nốt theo trường độ và note input đặc biệt",
    items: [
      ...DURATION_OPTIONS.map((d, idx) => item("notes", {
        id: `note-${d.id}`,
        type: "note",
        value: d.id,
        label: durationLabel[d.id] || d.label,
        symbol: durationSymbolMap[d.id] || "♪",
        shortcut: String(idx + 1),
        applyMode: PALETTE_APPLY_MODES.INSERT,
        target: PALETTE_TARGETS.STAFF,
        renderMode: PALETTE_RENDER_MODES.NOTEHEAD,
        exportMapping: { musicXml: "note", duration: d.id },
        tags: ["note", "duration", d.id, "nốt"]
      })),
      ...NOTE_INPUT_EXTRAS.map((n) => item("notes", {
        ...n,
        applyMode: PALETTE_APPLY_MODES.INSERT,
        target: PALETTE_TARGETS.STAFF,
        renderMode: PALETTE_RENDER_MODES.NOTEHEAD,
        exportMapping: { musicXml: n.type, value: n.value },
        tags: ["note", "input", ...(n.tags || [])]
      }))
    ]
  },
  {
    id: "rests",
    label: "Dấu nghỉ",
    description: "Nghỉ theo trường độ, dotted rest, hidden/multimeasure rest",
    items: [
      ...DURATION_OPTIONS.map((d, idx) => item("rests", {
        id: `rest-${d.id}`,
        type: "rest",
        value: d.id,
        label: `Nghỉ ${durationLabel[d.id] || d.label}`,
        symbol: restSymbolMap[d.id] || "𝄽",
        shortcut: `R ${idx + 1}`,
        applyMode: PALETTE_APPLY_MODES.INSERT,
        target: PALETTE_TARGETS.STAFF,
        renderMode: PALETTE_RENDER_MODES.REST,
        exportMapping: { musicXml: "rest", duration: d.id },
        tags: ["rest", "duration", d.id, "nghỉ"]
      })),
      ...REST_EXTRAS.map(([value,label,symbol]) => item("rests", {
        id: value,
        type: value === "multimeasure" ? "multiMeasureRest" : value === "hidden" ? "hiddenRest" : "dottedRest",
        value,
        label,
        symbol,
        applyMode: value === "multimeasure" ? PALETTE_APPLY_MODES.MEASURE : PALETTE_APPLY_MODES.INSERT,
        target: value === "multimeasure" ? PALETTE_TARGETS.MEASURE : PALETTE_TARGETS.STAFF,
        renderMode: PALETTE_RENDER_MODES.REST,
        exportMapping: { musicXml: "rest", value },
        tags: ["rest", "multi", "dotted", "hidden", label]
      }))
    ]
  },
  {
    id: "noteheads",
    label: "Đầu nốt",
    description: "Kiểu đầu nốt MuseScore-like",
    items: [
      ["normal","Normal","●"],["cross","Cross","×"],["diamond","Diamond","◆"],["triangle","Triangle","▲"],["slash","Slash","╱"],["x-circle","X circle","ⓧ"],
      ["do","Do","do"],["re","Re","re"],["mi","Mi","mi"],["fa","Fa","fa"],["sol","Sol","sol"],["la","La","la"],["ti","Ti","ti"],
      ["parentheses","Parentheses","(●)"],["small","Small","●"],["cue","Cue","◦"]
    ].map(([value,label,symbol]) => item("noteheads", {
      id: value,
      type: "notehead",
      value,
      label,
      symbol,
      applyMode: PALETTE_APPLY_MODES.ATTACH,
      target: PALETTE_TARGETS.NOTE,
      renderMode: PALETTE_RENDER_MODES.NOTEHEAD,
      exportMapping: { musicXml: "notehead", value },
      tags: ["notehead", "đầu nốt", value]
    }))
  },
  {
    id: "clefs",
    label: "Khóa nhạc",
    description: "Sol, Fa, Đô, percussion, TAB",
    items: [
      ["G2","Khóa Sol","𝄞"],["G1","Treble 8va","𝄞⁸"],["G3","Treble 8vb","𝄞₈"],["F4","Khóa Fa","𝄢"],["F3","Baritone F","𝄢"],
      ["C3","Khóa Alto","𝄡"],["C4","Khóa Tenor","𝄡"],["C1","Soprano C","𝄡"],["percussion","Percussion","𝄥"],["TAB","Tab","TAB"]
    ].map(([value,label,symbol]) => item("clefs", {
      id: value,
      type: "clef",
      value,
      label,
      symbol,
      applyMode: PALETTE_APPLY_MODES.STAFF,
      target: PALETTE_TARGETS.STAFF,
      renderMode: PALETTE_RENDER_MODES.STRUCTURE,
      exportMapping: { musicXml: "clef", value },
      tags: ["clef", "khóa", label]
    }))
  },
  {
    id: "key",
    label: "Hóa biểu",
    description: "Tất cả hóa biểu -7 đến +7",
    items: [[-7,"Cb / Abm"],[-6,"Gb / Ebm"],[-5,"Db / Bbm"],[-4,"Ab / Fm"],[-3,"Eb / Cm"],[-2,"Bb / Gm"],[-1,"F / Dm"],[0,"C / Am"],[1,"G / Em"],[2,"D / Bm"],[3,"A / F#m"],[4,"E / C#m"],[5,"B / G#m"],[6,"F# / D#m"],[7,"C# / A#m"]].map(([value,label]) => item("key", {
      id: `fifths-${value}`,
      type: "key",
      value,
      label,
      symbol: value > 0 ? "#".repeat(value) : value < 0 ? "♭".repeat(Math.abs(value)) : "♮",
      applyMode: PALETTE_APPLY_MODES.MEASURE,
      target: PALETTE_TARGETS.MEASURE,
      renderMode: PALETTE_RENDER_MODES.STRUCTURE,
      exportMapping: { musicXml: "key", fifths: value },
      tags: ["key", "hóa biểu", label]
    }))
  },
  {
    id: "time",
    label: "Số chỉ nhịp",
    description: "Common, cut, simple và compound",
    items: [
      ...TIME_SIGNATURES,
      { id: "2/2", label: "2/2" },
      { id: "common", label: "Common time", symbol: "𝄴" },
      { id: "cut", label: "Cut time", symbol: "𝄵" }
    ].map((t) => item("time", {
      id: t.id,
      type: "time",
      value: t.id,
      label: t.label || t.id,
      symbol: t.symbol || t.id,
      applyMode: PALETTE_APPLY_MODES.MEASURE,
      target: PALETTE_TARGETS.MEASURE,
      renderMode: PALETTE_RENDER_MODES.STRUCTURE,
      exportMapping: { musicXml: "time", value: t.id },
      tags: ["time", "nhịp", t.id]
    }))
  },
  {
    id: "accidentals",
    label: "Dấu hóa bất thường",
    description: "Accidental, courtesy, bracket, microtonal",
    items: ACCIDENTALS.map(([value,label,symbol]) => item("accidentals", {
      id: value,
      type: "accidental",
      value,
      label,
      symbol,
      applyMode: PALETTE_APPLY_MODES.ATTACH,
      target: PALETTE_TARGETS.NOTE,
      renderMode: PALETTE_RENDER_MODES.GLYPH,
      exportMapping: { musicXml: "accidental", value },
      tags: ["accidental", "dấu hóa", label]
    }))
  },
  {
    id: "dynamics",
    label: "Cường độ",
    description: "Dynamics và expressive dynamics",
    items: [...new Set([...DYNAMIC_OPTIONS.filter(Boolean), "sfp", "sf", "fz", "n", "pf"])].map((d) => item("dynamics", {
      id: d,
      type: "dynamic",
      value: d,
      label: d,
      symbol: d,
      applyMode: PALETTE_APPLY_MODES.ATTACH,
      target: PALETTE_TARGETS.EVENT,
      renderMode: PALETTE_RENDER_MODES.DIRECTION,
      exportMapping: { musicXml: "dynamics", value: d },
      tags: ["dynamic", "cường độ", d]
    }))
  },
  {
    id: "articulations",
    label: "Dấu diễn đạt",
    description: "Articulations, fermatas, breath/caesura, bowing",
    items: ARTICULATIONS.map(([value,label,symbol]) => item("articulations", {
      id: value,
      type: "articulation",
      value,
      label,
      symbol,
      applyMode: PALETTE_APPLY_MODES.ATTACH,
      target: PALETTE_TARGETS.EVENT,
      renderMode: PALETTE_RENDER_MODES.GLYPH,
      exportMapping: { musicXml: "articulation", value },
      tags: ["articulation", "diễn đạt", label, value]
    }))
  },
  {
    id: "ornaments",
    label: "Hoa mỹ",
    description: "Trill, mordent, turn, tremolo, arpeggio, glissando",
    items: ORNAMENTS.map(([value,label,symbol]) => item("ornaments", {
      id: value,
      type: ["arpeggio-up","arpeggio-down"].includes(value) ? "arpeggio" : value.startsWith("tremolo") ? "tremolo" : value.includes("gliss") || value === "slide" ? "glissando" : "ornament",
      value,
      label,
      symbol,
      applyMode: value.includes("line") || value.includes("gliss") ? PALETTE_APPLY_MODES.LINE : PALETTE_APPLY_MODES.ATTACH,
      target: value.includes("line") || value.includes("gliss") ? PALETTE_TARGETS.STAFF : PALETTE_TARGETS.EVENT,
      renderMode: value.includes("line") || value.includes("gliss") ? PALETTE_RENDER_MODES.LINE : PALETTE_RENDER_MODES.GLYPH,
      exportMapping: { musicXml: "ornament", value },
      tags: ["ornament", "hoa mỹ", label, value]
    }))
  },
  {
    id: "lines",
    label: "Đường nối",
    description: "Slur, tie, hairpin, pedal, ottava, trill line, volta",
    items: LINES.map(([value,label,symbol,lineType]) => item("lines", {
      id: value,
      type: value,
      value,
      label,
      symbol,
      lineType,
      applyMode: PALETTE_APPLY_MODES.LINE,
      target: ["pedal","ottava","trill","glissando","volta"].includes(lineType) ? PALETTE_TARGETS.STAFF : PALETTE_TARGETS.EVENT,
      renderMode: PALETTE_RENDER_MODES.LINE,
      exportMapping: { musicXml: "line", lineType, value },
      tags: ["line", lineType, "đường nối", label]
    }))
  },
  {
    id: "barlines",
    label: "Vạch nhịp",
    description: "Barline đầy đủ",
    items: [["regular","Regular","|"],["light-light","Double","||"],["light-heavy","Final","|]"],["heavy-light","Reverse final","[|"],["heavy-heavy","Heavy double","┃┃"],["dashed","Dashed","¦"],["dotted","Dotted","┊"],["tick","Tick","'"],["short","Short","|"],["none","None",""]].map(([value,label,symbol]) => item("barlines", {
      id: value,
      type: "barline",
      value,
      label,
      symbol,
      applyMode: PALETTE_APPLY_MODES.MEASURE,
      target: PALETTE_TARGETS.MEASURE,
      renderMode: PALETTE_RENDER_MODES.STRUCTURE,
      exportMapping: { musicXml: "barline", value },
      tags: ["barline", "vạch nhịp", label]
    }))
  },
  {
    id: "repeats",
    label: "Dấu lặp / Jumps",
    description: "Repeat, volta, DC/DS/Coda/Fine",
    items: [
      ["ending","ending","Ending 1","1."],
      ["repeatStart","repeat","Repeat start","|:"],["repeatEnd","repeat","Repeat end",":|"],["repeatStartEnd","repeat","Repeat start/end",":|:"],
      ["ending-1","ending","Volta 1","1."],["ending-2","ending","Volta 2","2."],["ending-1-2","ending","Volta 1,2","1,2."],
      ["dacapo","repeat","D.C.","D.C."],["dalsegno","repeat","D.S.","D.S."],["segno","repeat","Segno","𝄋"],["coda","repeat","Coda","𝄌"],["toCoda","repeat","To Coda","To Coda"],["fine","repeat","Fine","Fine"]
    ].map(([value,type,label,symbol]) => item("repeats", {
      id: value,
      type,
      value: type === "ending" ? value.replace("ending-", "") : value,
      label,
      symbol,
      applyMode: PALETTE_APPLY_MODES.MEASURE,
      target: PALETTE_TARGETS.MEASURE,
      renderMode: type === "ending" ? PALETTE_RENDER_MODES.LINE : PALETTE_RENDER_MODES.STRUCTURE,
      exportMapping: { musicXml: type, value },
      tags: ["repeat", "lặp", "ending", "volta", label]
    }))
  },
  {
    id: "text",
    label: "Chữ viết",
    description: "Tempo, expression, technique, fingering, lyric, rehearsal",
    items: TEXT_ITEMS.map(([id,type,label,symbol]) => item("text", {
      id,
      type,
      value: id,
      label,
      symbol,
      applyMode: ["tempoText","rehearsal"].includes(type) ? PALETTE_APPLY_MODES.MEASURE : PALETTE_APPLY_MODES.ATTACH,
      target: ["tempoText","rehearsal"].includes(type) ? PALETTE_TARGETS.MEASURE : PALETTE_TARGETS.EVENT,
      renderMode: ["tempoText","rehearsal"].includes(type) ? PALETTE_RENDER_MODES.DIRECTION : PALETTE_RENDER_MODES.TEXT,
      exportMapping: { musicXml: type, value: id },
      tags: ["text", "chữ", label, type]
    }))
  },
  {
    id: "layout-breaks",
    label: "Dàn trang",
    description: "System/page/section break, spacer, frame",
    items: [["systemBreak","System break","↵"],["pageBreak","Page break","⤓"],["sectionBreak","Section break","§"],["spacer","Spacer","⇕"],["frame","Text frame","□"],["vframe","Vertical frame","▯"],["hframe","Horizontal frame","▭"],["staffSpacer","Staff spacer","⇅"]].map(([value,label,symbol]) => item("layout-breaks", {
      id: value,
      type: "layoutBreak",
      value,
      label,
      symbol,
      applyMode: PALETTE_APPLY_MODES.MEASURE,
      target: PALETTE_TARGETS.MEASURE,
      renderMode: PALETTE_RENDER_MODES.LAYOUT,
      exportMapping: { musicXml: "layout", value },
      tags: ["layout", "break", "dàn trang", label]
    }))
  }
];


// Backward-compatible aliases for tests/projects created before v139.
// They keep old IDs such as pedal-pro.pedalLine and tempo-pro.tempo-90 working.
PROFESSIONAL_PALETTE_GROUPS.push(
  {
    id: "tempo-pro",
    label: "Tempo / Expression",
    description: "Compatibility tempo palette",
    items: [
      ["tempo-60","Lento 60","𝅘𝅥 = 60"],["tempo-90","Moderato 90","𝅘𝅥 = 90"],["tempo-120","Allegro 120","𝅘𝅥 = 120"],["rit","Ritardando","rit."],["accel","Accelerando","accel."],["a-tempo","A tempo","a tempo"],["rubato","Rubato","rubato"]
    ].map(([value,label,symbol]) => item("tempo-pro", {
      id: value,
      type: "tempoText",
      value,
      label,
      symbol,
      applyMode: PALETTE_APPLY_MODES.MEASURE,
      target: PALETTE_TARGETS.MEASURE,
      renderMode: PALETTE_RENDER_MODES.DIRECTION,
      exportMapping: { musicXml: "direction", subtype: "tempo", value },
      tags: ["tempo", "expression", "compat", label]
    }))
  },
  {
    id: "pedal-pro",
    label: "Pedal",
    description: "Compatibility pedal palette",
    items: [
      ["pedalStart","Pedal start","Ped."],["pedalStop","Pedal stop","*"],["pedalLine","Pedal line","Ped.────*"],["pedalChange","Pedal change","^"]
    ].map(([value,label,symbol]) => item("pedal-pro", {
      id: value,
      type: "pedal",
      value,
      label,
      symbol,
      lineType: "pedal",
      applyMode: PALETTE_APPLY_MODES.LINE,
      target: PALETTE_TARGETS.STAFF,
      renderMode: PALETTE_RENDER_MODES.LINE,
      exportMapping: { musicXml: "pedal", value },
      tags: ["pedal", "piano", "compat", label]
    }))
  },
  {
    id: "ornaments-pro",
    label: "Hoa mỹ",
    description: "Compatibility ornaments palette",
    items: [
      ["trill","Trill","tr"],["mordent","Mordent","𝆝"],["inverted-mordent","Inverted mordent","𝆞"],["turn","Turn","𝆗"],["inverted-turn","Inverted turn","𝆙"],["grace","Grace note","♪"]
    ].map(([value,label,symbol]) => item("ornaments-pro", {
      id: value,
      type: value === "grace" ? "graceNote" : "ornament",
      value,
      label,
      symbol,
      applyMode: value === "grace" ? PALETTE_APPLY_MODES.INSERT : PALETTE_APPLY_MODES.ATTACH,
      target: value === "grace" ? PALETTE_TARGETS.STAFF : PALETTE_TARGETS.EVENT,
      renderMode: PALETTE_RENDER_MODES.GLYPH,
      exportMapping: { musicXml: "ornament", value },
      tags: ["ornament", "hoa mỹ", "compat", label]
    }))
  }
);


// v171 — Advanced Palette / Symbol Library Completion
// These groups intentionally use existing semantic command types wherever possible,
// so the new library is not cosmetic-only: tools can be attached, inserted, or applied
// by the same palette command pipeline used by the core palette.
const ADVANCED_DYNAMICS_V171 = [
  ["pppp","pppp"],["ppp","ppp"],["pp","pp"],["p","p"],["mp","mp"],["mf","mf"],["f","f"],["ff","ff"],["fff","fff"],["ffff","ffff"],
  ["fp","fp"],["sf","sf"],["sfp","sfp"],["sfz","sfz"],["sffz","sffz"],["rf","rf"],["rfz","rfz"],["fz","fz"],["niente","n"],["pf","pf"]
];

const ADVANCED_ARTICULATIONS_V171 = [
  ["staccato","Staccato","•"],["staccatissimo","Staccatissimo","▾"],["tenuto","Tenuto","—"],["accent","Accent",">"],["marcato","Marcato","^"],
  ["strong-accent","Strong accent","𝆜"],["portato","Portato","—•"],["detached-legato","Detached legato","•—"],["spiccato","Spiccato","ˇ"],
  ["fermata","Fermata","𝄐"],["short-fermata","Short fermata","𝄐"],["long-fermata","Long fermata","𝄐"],["very-long-fermata","Very long fermata","𝄐"],
  ["breath","Breath mark","’"],["caesura","Caesura","//"],["up-bow","Up bow","∨"],["down-bow","Down bow","Π"],
  ["snap-pizzicato","Snap pizzicato","⊙"],["open-string","Open string","○"],["stopped","Stopped","+"],["harmonic","Harmonic","◇"]
];

const ADVANCED_ORNAMENTS_V171 = [
  ["trill","Trill","tr"],["trill-line","Trill line","tr~~~"],["mordent","Mordent","𝆝"],["inverted-mordent","Inverted mordent","𝆞"],
  ["turn","Turn","𝆗"],["inverted-turn","Inverted turn","𝆙"],["delayed-turn","Delayed turn","𝆗"],["delayed-inverted-turn","Delayed inverted turn","𝆙"],
  ["tremolo-1","Tremolo 1","/"],["tremolo-2","Tremolo 2","//"],["tremolo-3","Tremolo 3","///"],
  ["arpeggio-up","Arpeggio up","⌇↑"],["arpeggio-down","Arpeggio down","⌇↓"],["arpeggio-bracket","Arpeggio bracket","⌇"],
  ["glissando","Glissando","gliss."],["slide","Slide","╱"],["shake","Shake","𝆛"],["prall","Prall","𝆝"]
];

const ADVANCED_LINES_V171 = [
  ["slur","Slur","︵","slur"],["tie","Tie","‿","tie"],["phrase-slur","Phrase slur","︵","slur"],
  ["hairpin-crescendo","Crescendo","<","hairpin"],["hairpin-diminuendo","Diminuendo",">","hairpin"],
  ["pedal-line","Pedal line","Ped.────*","pedal"],["pedal-change","Pedal change","Ped. ^","pedal"],
  ["ottava-8va","Ottava 8va","8va ───","ottava"],["ottava-8vb","Ottava 8vb","8vb ───","ottava"],["ottava-15ma","Quindicesima 15ma","15ma ───","ottava"],["ottava-15mb","Quindicesima 15mb","15mb ───","ottava"],
  ["trill-line","Trill line","tr~~~~","trill"],["glissando-line","Glissando line","gliss.──","glissando"],
  ["volta-1","Volta 1","1. ───","volta"],["volta-2","Volta 2","2. ───","volta"],["volta-open","Open volta","┌────","volta"]
];

const ADVANCED_TEXT_V171 = [
  ["tempo-40","tempoText","Grave 40","𝅘𝅥 = 40"],["tempo-60","tempoText","Lento 60","𝅘𝅥 = 60"],["tempo-72","tempoText","Andante 72","𝅘𝅥 = 72"],["tempo-90","tempoText","Moderato 90","𝅘𝅥 = 90"],["tempo-120","tempoText","Allegro 120","𝅘𝅥 = 120"],["tempo-144","tempoText","Presto 144","𝅘𝅥 = 144"],
  ["rit","tempoText","Ritardando","rit."],["rall","tempoText","Rallentando","rall."],["accel","tempoText","Accelerando","accel."],["a-tempo","tempoText","A tempo","a tempo"],["rubato","tempoText","Rubato","rubato"],
  ["dolce","expression","Dolce","dolce"],["cantabile","expression","Cantabile","cantabile"],["espressivo","expression","Espressivo","espr."],["legato","expression","Legato","legato"],["pizz","expression","Pizzicato","pizz."],["arco","expression","Arco","arco"],
  ["finger-1","fingering","Finger 1","1"],["finger-2","fingering","Finger 2","2"],["finger-3","fingering","Finger 3","3"],["finger-4","fingering","Finger 4","4"],["finger-5","fingering","Finger 5","5"],
  ["lyric-verse","lyric","Lyric syllable","la"],["rehearsal-c","rehearsal","Rehearsal C","C"],["rehearsal-d","rehearsal","Rehearsal D","D"]
];

const ADVANCED_NOTEHEADS_V171 = [
  ["normal","Normal","●"],["cross","Cross","×"],["x-circle","X circle","ⓧ"],["diamond","Diamond","◆"],["triangle","Triangle","▲"],["slash","Slash","╱"],
  ["parentheses","Parentheses","(●)"],["small","Small","●"],["cue","Cue","◦"],["large","Large","●"],["brevis","Brevis","𝅜"],
  ["do","Shape do","do"],["re","Shape re","re"],["mi","Shape mi","mi"],["fa","Shape fa","fa"],["sol","Shape sol","sol"],["la","Shape la","la"],["ti","Shape ti","ti"],
  ["mensural","Mensural","◇"],["harmonic","Harmonic","◇"],["alt-brevis","Alt brevis","𝅜"]
];

const ADVANCED_BRAKETS_FRAMES_V171 = [
  ["systemBreak","System break","↵"],["pageBreak","Page break","⤓"],["sectionBreak","Section break","§"],["spacer","Spacer","⇕"],
  ["staffSpacer","Staff spacer","⇅"],["frame","Text frame","□"],["vframe","Vertical frame","▯"],["hframe","Horizontal frame","▭"]
];

PROFESSIONAL_PALETTE_GROUPS.push(
  {
    id: "advanced-dynamics-v171",
    label: "Cường độ nâng cao",
    description: "Dynamic đầy đủ hơn cho piano/score chuyên nghiệp",
    items: ADVANCED_DYNAMICS_V171.map(([value, symbol]) => item("advanced-dynamics-v171", {
      id: value,
      type: "dynamic",
      value,
      label: symbol,
      symbol,
      applyMode: PALETTE_APPLY_MODES.ATTACH,
      target: PALETTE_TARGETS.EVENT,
      renderMode: PALETTE_RENDER_MODES.DIRECTION,
      exportMapping: { musicXml: "dynamics", value },
      tags: ["dynamic", "advanced", "cường độ", value]
    }))
  },
  {
    id: "advanced-articulations-v171",
    label: "Diễn đạt nâng cao",
    description: "Articulation, bowing, fermata, breath/caesura, string markings",
    items: ADVANCED_ARTICULATIONS_V171.map(([value, label, symbol]) => item("advanced-articulations-v171", {
      id: value,
      type: "articulation",
      value,
      label,
      symbol,
      applyMode: PALETTE_APPLY_MODES.ATTACH,
      target: PALETTE_TARGETS.EVENT,
      renderMode: PALETTE_RENDER_MODES.GLYPH,
      exportMapping: { musicXml: "articulation", value },
      tags: ["articulation", "advanced", "diễn đạt", label, value]
    }))
  },
  {
    id: "advanced-ornaments-v171",
    label: "Hoa mỹ nâng cao",
    description: "Trill/mordent/turn/tremolo/arpeggio/glissando mở rộng",
    items: ADVANCED_ORNAMENTS_V171.map(([value, label, symbol]) => item("advanced-ornaments-v171", {
      id: value,
      type: value.startsWith("tremolo") ? "tremolo" : value.startsWith("arpeggio") ? "arpeggio" : value.includes("gliss") || value === "slide" ? "glissando" : "ornament",
      value,
      label,
      symbol,
      applyMode: value.includes("gliss") ? PALETTE_APPLY_MODES.LINE : PALETTE_APPLY_MODES.ATTACH,
      target: value.includes("gliss") ? PALETTE_TARGETS.STAFF : PALETTE_TARGETS.EVENT,
      renderMode: value.includes("gliss") ? PALETTE_RENDER_MODES.LINE : PALETTE_RENDER_MODES.GLYPH,
      exportMapping: { musicXml: "ornament", value },
      tags: ["ornament", "advanced", "hoa mỹ", label, value]
    }))
  },
  {
    id: "advanced-lines-v171",
    label: "Đường/ký hiệu kéo dài nâng cao",
    description: "Slur/tie/hairpin/pedal/ottava/trill/glissando/volta mở rộng",
    items: ADVANCED_LINES_V171.map(([value, label, symbol, lineType]) => item("advanced-lines-v171", {
      id: value,
      type: ["slur", "tie", "hairpin-crescendo", "hairpin-diminuendo", "pedal-line", "ottava-8va", "ottava-8vb", "trill-line", "glissando-line", "volta-1"].includes(value) ? value : "line",
      value,
      label,
      symbol,
      lineType,
      applyMode: PALETTE_APPLY_MODES.LINE,
      target: ["slur", "tie", "hairpin"].includes(lineType) ? PALETTE_TARGETS.EVENT : PALETTE_TARGETS.STAFF,
      renderMode: PALETTE_RENDER_MODES.LINE,
      exportMapping: { musicXml: "line", lineType, value },
      tags: ["line", "advanced", lineType, label, value]
    }))
  },
  {
    id: "advanced-text-v171",
    label: "Chữ/tempo/kỹ thuật nâng cao",
    description: "Tempo, expression, fingering, lyric, rehearsal mở rộng",
    items: ADVANCED_TEXT_V171.map(([id, type, label, symbol]) => item("advanced-text-v171", {
      id,
      type,
      value: id,
      label,
      symbol,
      applyMode: ["tempoText", "rehearsal"].includes(type) ? PALETTE_APPLY_MODES.MEASURE : PALETTE_APPLY_MODES.ATTACH,
      target: ["tempoText", "rehearsal"].includes(type) ? PALETTE_TARGETS.MEASURE : PALETTE_TARGETS.EVENT,
      renderMode: ["tempoText", "rehearsal"].includes(type) ? PALETTE_RENDER_MODES.DIRECTION : PALETTE_RENDER_MODES.TEXT,
      exportMapping: { musicXml: type, value: id },
      tags: ["text", "advanced", type, label]
    }))
  },
  {
    id: "advanced-noteheads-v171",
    label: "Đầu nốt nâng cao",
    description: "Notehead family, shape-note, harmonic, cue/small/parentheses",
    items: ADVANCED_NOTEHEADS_V171.map(([value, label, symbol]) => item("advanced-noteheads-v171", {
      id: value,
      type: "notehead",
      value,
      label,
      symbol,
      applyMode: PALETTE_APPLY_MODES.ATTACH,
      target: PALETTE_TARGETS.NOTE,
      renderMode: PALETTE_RENDER_MODES.NOTEHEAD,
      exportMapping: { musicXml: "notehead", value },
      tags: ["notehead", "advanced", "đầu nốt", label, value]
    }))
  },
  {
    id: "advanced-layout-v171",
    label: "Dàn trang / frame nâng cao",
    description: "Break, spacer, frame đồng bộ page layout v168",
    items: ADVANCED_BRAKETS_FRAMES_V171.map(([value, label, symbol]) => item("advanced-layout-v171", {
      id: value,
      type: "layoutBreak",
      value,
      label,
      symbol,
      applyMode: PALETTE_APPLY_MODES.MEASURE,
      target: PALETTE_TARGETS.MEASURE,
      renderMode: PALETTE_RENDER_MODES.LAYOUT,
      exportMapping: { musicXml: "layout", value },
      tags: ["layout", "advanced", "dàn trang", label]
    }))
  }
);

export const PROFESSIONAL_PALETTE_ITEMS = PROFESSIONAL_PALETTE_GROUPS.flatMap((g) => g.items.map((it) => ({ ...it, groupId: g.id, groupLabel: g.label })));

export function findPaletteItemById(id) {
  return PROFESSIONAL_PALETTE_ITEMS.find((it) => it.id === id) || null;
}

export function searchPaletteItems(query = "", groupId = "all") {
  const q = String(query || "").trim().toLowerCase();
  return PROFESSIONAL_PALETTE_ITEMS.filter((it) => {
    if (groupId !== "all" && it.groupId !== groupId) return false;
    if (!q) return true;
    return [it.label, it.symbol, it.type, it.value, it.groupLabel, it.rawId, it.lineType, ...(it.tags || [])].join(" ").toLowerCase().includes(q);
  });
}

export function paletteToolToDragPayload(tool) {
  if (!tool) return null;
  return {
    ...tool,
    id: tool.id,
    rawId: tool.rawId,
    type: tool.type,
    value: tool.value,
    label: tool.label,
    symbol: tool.symbol,
    preview: tool.preview,
    applyMode: tool.applyMode,
    target: tool.target,
    groupId: tool.groupId,
    groupLabel: tool.groupLabel,
    lineType: tool.lineType,
    renderMode: tool.renderMode,
    exportMapping: tool.exportMapping,
    droppedAt: Date.now()
  };
}

export function describePaletteTool(tool) {
  if (!tool) return "Chưa chọn công cụ";
  return `${tool.groupLabel || tool.groupId || "Palette"} · ${tool.label || tool.value || tool.type} · ${tool.applyMode}/${tool.target}`;
}
