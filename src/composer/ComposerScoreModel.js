// src/composer/ComposerScoreModel.js
// v116 — Clean Score Data Model.
// MuseScore-inspired normalized model: Score → Part → Staff → Voice → Measure → Segment → Elements.
// This is original JS code, not MuseScore source code.

import {
  COMPOSER_DIVISIONS,
  DURATION_OPTIONS,
  getDuration,
  getTimeSignature,
  midiToLabel,
  midiToPitch
} from "./ComposerEngine.js";

export const COMPOSER_SCORE_MODEL_VERSION = "v116-clean-score-model";
export const SCORE_MODEL_SCHEMA_VERSION = 1;

export const ELEMENT_TYPES = Object.freeze({
  CHORD: "chord",
  NOTE: "note",
  REST: "rest",
  CLEF: "clef",
  KEY_SIGNATURE: "keySignature",
  TIME_SIGNATURE: "timeSignature",
  BARLINE: "barline",
  DYNAMIC: "dynamic",
  ARTICULATION: "articulation",
  TEXT: "text",
  PEDAL: "pedal",
  REPEAT: "repeat",
  ENDING: "ending",
  ORNAMENT: "ornament",
  SLUR: "slur",
  TIE: "tie",
  FINGERING: "fingering"
});

export const DEFAULT_PART_ID = "part-piano";
export const DEFAULT_STAFF_IDS = { 1: "staff-rh", 2: "staff-lh" };
export const DEFAULT_VOICE_IDS = { 1: "voice-1", 2: "voice-2", 3: "voice-3", 4: "voice-4" };

let idCounter = 0;
export function createModelId(prefix = "id") {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

export function clampMidi(midi = 60) {
  return Math.max(0, Math.min(127, Math.round(Number(midi) || 60)));
}

export function normalizeDurationId(durationId = "quarter") {
  return getDuration(durationId || "quarter").id;
}

export function durationTicks(durationId = "quarter") {
  return getDuration(durationId || "quarter").ticks;
}

export function normalizeNotation(notation = {}) {
  const n = notation || {};
  return {
    dynamic: n.dynamic || "",
    articulation: n.articulation || "",
    fingering: n.fingering || "",
    ornament: n.ornament || "",
    pedal: n.pedal || "",
    expression: n.expression || n.expressionText || "",
    lyric: n.lyric || "",
    color: n.color || "",
    stemDirection: n.stemDirection || "auto",
    notehead: n.notehead || "normal",
    accidental: n.accidental || "",
    clef: n.clef || "",
    tempoText: n.tempoText || "",
    tempoBpm: n.tempoBpm || "",
    hairpin: n.hairpin || "",
    tieStart: Boolean(n.tieStart),
    tieStop: Boolean(n.tieStop),
    slurStart: Boolean(n.slurStart),
    slurStop: Boolean(n.slurStop),
    pedalStart: Boolean(n.pedalStart),
    pedalStop: Boolean(n.pedalStop),
    pedalLineStart: Boolean(n.pedalLineStart),
    pedalLineStop: Boolean(n.pedalLineStop),
    pedalChange: Boolean(n.pedalChange),
    grace: Boolean(n.grace),
    graceType: n.graceType || "",
    cue: Boolean(n.cue),
    small: Boolean(n.small),
    slash: Boolean(n.slash),
    ghost: Boolean(n.ghost),
    parentheses: Boolean(n.parentheses),
    hiddenRest: Boolean(n.hiddenRest),
    dottedRest: Boolean(n.dottedRest),
    dots: Number.isFinite(Number(n.dots)) ? Math.max(0, Math.min(3, Number(n.dots))) : 0,
    tremolo: n.tremolo || "",
    arpeggio: n.arpeggio || "",
    glissandoStart: Boolean(n.glissandoStart),
    trillLineStart: Boolean(n.trillLineStart),
    lineStartId: n.lineStartId || "",
    beam: n.beam || "",
    printObject: n.printObject !== false,
    visible: n.visible !== false,
    offsetX: n.offsetX || 0,
    offsetY: n.offsetY || 0,
    layoutBreak: n.layoutBreak || ""
  };
}

export function normalizeMeasureStructureModel(raw = {}) {
  const out = {};
  if (raw.keyFifths !== undefined && raw.keyFifths !== "") {
    const n = Math.max(-7, Math.min(7, Number(raw.keyFifths)));
    if (Number.isFinite(n)) out.keyFifths = n;
  }
  if (raw.timeSignature) out.timeSignature = getTimeSignature(raw.timeSignature).id;
  if (raw.clef1) out.clef1 = String(raw.clef1);
  if (raw.clef2) out.clef2 = String(raw.clef2);
  if (raw.repeatStart) out.repeatStart = true;
  if (raw.repeatEnd) out.repeatEnd = true;
  if (raw.repeatTimes) out.repeatTimes = Math.max(2, Math.min(12, Number(raw.repeatTimes) || 2));
  if (raw.endingStart) out.endingStart = true;
  if (raw.endingStop) out.endingStop = true;
  if (raw.endingDiscontinue) out.endingDiscontinue = true;
  if (raw.endingNumber) out.endingNumber = String(raw.endingNumber).slice(0, 16);
  if (raw.rehearsalMark) out.rehearsalMark = String(raw.rehearsalMark).slice(0, 32);
  if (raw.sectionLabel) out.sectionLabel = String(raw.sectionLabel).slice(0, 64);
  if (raw.barStyle) out.barStyle = String(raw.barStyle).slice(0, 32);
  if (raw.multiMeasureRestCount) out.multiMeasureRestCount = Math.max(1, Math.min(999, Number(raw.multiMeasureRestCount) || 1));
  // v136: preserve palette/layout directions through ScoreModel normalization.
  // Golden tests depend on these because direction rendering lives on measure.structure.
  if (Array.isArray(raw.paletteDirections)) {
    out.paletteDirections = raw.paletteDirections.slice(0, 64).map((dir) => ({
      id: String(dir.id || `dir_${Math.random().toString(36).slice(2, 7)}`),
      type: String(dir.type || "direction").slice(0, 48),
      value: dir.value == null ? "" : String(dir.value).slice(0, 96),
      label: dir.label == null ? "" : String(dir.label).slice(0, 96),
      symbol: dir.symbol == null ? "" : String(dir.symbol).slice(0, 32),
      staff: Number(dir.staff) === 2 ? 2 : 1,
      beatRatio: Math.max(0, Math.min(1, Number(dir.beatRatio || 0))),
      placement: dir.placement === "below" ? "below" : "above",
      tempoBpm: dir.tempoBpm == null ? undefined : Number(dir.tempoBpm),
      tempoText: dir.tempoText == null ? undefined : String(dir.tempoText).slice(0, 96),
      expressionText: dir.expressionText == null ? undefined : String(dir.expressionText).slice(0, 96),
      hairpin: dir.hairpin == null ? undefined : String(dir.hairpin).slice(0, 32)
    }));
  }
  if (Array.isArray(raw.lineObjects)) {
    out.lineObjects = raw.lineObjects.slice(0, 128).map((line) => ({
      id: String(line.id || `line_${Math.random().toString(36).slice(2, 7)}`),
      type: String(line.type || "slur").slice(0, 32),
      value: line.value == null ? "" : String(line.value).slice(0, 64),
      start: { ...(line.start || {}) },
      end: { ...(line.end || {}) },
      placement: line.placement === "below" ? "below" : line.placement === "above" ? "above" : "auto",
      curve: { ...(line.curve || {}) },
      style: { ...(line.style || {}) },
      metadata: { ...(line.metadata || {}) }
    }));
  }
  ["coda", "segno", "fine", "toCoda", "dacapo", "dalsegno", "systemBreak", "pageBreak", "sectionBreak", "spacer", "textFrame", "multiMeasureRest", "vframe", "hframe", "staffSpacer"].forEach((key) => {
    if (raw[key]) out[key] = true;
  });
  return out;
}

export function createNote({ midi = 60, accidental = "auto", tieStart = false, tieStop = false, id = null, velocity = null, color = null } = {}) {
  const safeMidi = clampMidi(midi);
  return {
    id: id || createModelId("note"),
    type: ELEMENT_TYPES.NOTE,
    midi: safeMidi,
    pitch: midiToPitch(safeMidi),
    label: midiToLabel(safeMidi),
    accidental,
    tieStart: Boolean(tieStart),
    tieStop: Boolean(tieStop),
    velocity: velocity == null ? null : Math.max(1, Math.min(127, Number(velocity) || 64)),
    color: color || null,
    hidden: false
  };
}

export function createChord({ tick = 0, durationId = "quarter", notes = [createNote()], notation = {}, voice = 1, staff = 1, id = null } = {}) {
  const d = normalizeDurationId(durationId);
  return {
    id: id || createModelId("chord"),
    type: ELEMENT_TYPES.CHORD,
    tick: Math.max(0, Number(tick) || 0),
    durationId: d,
    duration: durationTicks(d),
    staff: Number(staff) || 1,
    voice: Number(voice) || 1,
    notes: (notes || []).map((n) => n?.type === ELEMENT_TYPES.NOTE ? n : createNote(n)),
    notation: normalizeNotation(notation),
    visible: true
  };
}

export function createRest({ tick = 0, durationId = "quarter", notation = {}, voice = 1, staff = 1, id = null } = {}) {
  const d = normalizeDurationId(durationId);
  return {
    id: id || createModelId("rest"),
    type: ELEMENT_TYPES.REST,
    tick: Math.max(0, Number(tick) || 0),
    durationId: d,
    duration: durationTicks(d),
    staff: Number(staff) || 1,
    voice: Number(voice) || 1,
    notation: normalizeNotation(notation),
    visible: true
  };
}

export function createMeasureSegment({ tick = 0, elements = [], id = null } = {}) {
  return { id: id || createModelId("segment"), tick: Math.max(0, Number(tick) || 0), elements: Array.isArray(elements) ? elements : [] };
}

export function createVoice({ voice = 1, segments = [], id = null } = {}) {
  return { id: id || DEFAULT_VOICE_IDS[voice] || createModelId("voice"), index: Number(voice) || 1, segments: Array.isArray(segments) ? segments : [] };
}

export function createStaff({ staff = 1, voices = null, id = null, clef = null } = {}) {
  const index = Number(staff) || 1;
  return {
    id: id || DEFAULT_STAFF_IDS[index] || createModelId("staff"),
    index,
    clef: clef || (index === 2 ? "F4" : "G2"),
    voices: voices || [1, 2, 3, 4].map((v) => createVoice({ voice: v }))
  };
}

export function createMeasure({ index = 0, number = null, duration = null, structure = {}, staves = null, id = null } = {}) {
  const time = getTimeSignature(structure.timeSignature || "4/4");
  return {
    id: id || createModelId("measure"),
    index: Math.max(0, Number(index) || 0),
    number: number == null ? Math.max(1, Number(index) + 1) : Number(number),
    duration: duration || time.measureTicks,
    structure: normalizeMeasureStructureModel(structure),
    staves: staves || [createStaff({ staff: 1 }), createStaff({ staff: 2 })],
    layout: { lineBreak: false, pageBreak: false, systemBreak: false, stretch: 1 }
  };
}

export function createPart({ id = DEFAULT_PART_ID, name = "Piano", staves = 2 } = {}) {
  return {
    id,
    name,
    abbreviation: name,
    instrument: { id: "piano", name: "Piano", midiProgram: 1, midiChannel: 1 },
    staffCount: staves
  };
}

export function createScoreModel({ title = "Untitled", subtitle = "", composer = "", timeSignature = "4/4", keyFifths = 0, measures = [], layout = {}, metadata = {}, id = "score-1" } = {}) {
  return normalizeScoreModel({
    schemaVersion: SCORE_MODEL_SCHEMA_VERSION,
    modelVersion: COMPOSER_SCORE_MODEL_VERSION,
    id,
    title,
    subtitle,
    composer,
    metadata: { createdWith: "Piano Engine Composer", ...metadata },
    defaults: { divisions: COMPOSER_DIVISIONS, keyFifths: Number(keyFifths) || 0, timeSignature: getTimeSignature(timeSignature || "4/4").id, tempo: 90 },
    parts: [createPart()],
    measures: measures.length ? measures : [createMeasure({ index: 0, structure: { timeSignature, keyFifths } })],
    layout: { pagePreset: "A4", staffSize: 1, measuresPerLine: 4, ...layout }
  });
}

export function normalizeScoreModel(model = {}) {
  const out = {
    schemaVersion: SCORE_MODEL_SCHEMA_VERSION,
    modelVersion: COMPOSER_SCORE_MODEL_VERSION,
    id: model.id || "score-1",
    title: String(model.title || "Untitled"),
    subtitle: String(model.subtitle || ""),
    composer: String(model.composer || ""),
    metadata: { ...(model.metadata || {}) },
    defaults: {
      divisions: COMPOSER_DIVISIONS,
      keyFifths: Number(model.defaults?.keyFifths ?? 0) || 0,
      timeSignature: getTimeSignature(model.defaults?.timeSignature || "4/4").id,
      tempo: Number(model.defaults?.tempo || 90)
    },
    parts: Array.isArray(model.parts) && model.parts.length ? model.parts : [createPart()],
    measures: [],
    layout: { ...(model.layout || {}) }
  };
  const rawMeasures = Array.isArray(model.measures) && model.measures.length ? model.measures : [createMeasure({ index: 0 })];
  out.measures = rawMeasures.map((m, i) => normalizeMeasureModel(m, i, out.defaults));
  return out;
}

export function normalizeMeasureModel(measure, index = 0, defaults = {}) {
  const structure = normalizeMeasureStructureModel({ ...(index === 0 ? { timeSignature: defaults.timeSignature, keyFifths: defaults.keyFifths } : {}), ...(measure?.structure || {}) });
  const time = getTimeSignature(structure.timeSignature || defaults.timeSignature || "4/4");
  const rawStaves = Array.isArray(measure?.staves) && measure.staves.length ? measure.staves : [createStaff({ staff: 1 }), createStaff({ staff: 2 })];
  return {
    id: measure?.id || createModelId("measure"),
    index,
    number: Number(measure?.number || index + 1),
    duration: Number(measure?.duration || time.measureTicks),
    structure,
    staves: rawStaves.map((s, si) => normalizeStaffModel(s, si + 1)),
    layout: { ...(measure?.layout || {}) }
  };
}

export function normalizeStaffModel(staff, fallbackIndex = 1) {
  const index = Number(staff?.index || fallbackIndex);
  const rawVoices = Array.isArray(staff?.voices) && staff.voices.length ? staff.voices : [createVoice({ voice: 1 })];
  return {
    id: staff?.id || DEFAULT_STAFF_IDS[index] || createModelId("staff"),
    index,
    clef: staff?.clef || (index === 2 ? "F4" : "G2"),
    voices: rawVoices.map((v, i) => normalizeVoiceModel(v, i + 1))
  };
}

export function normalizeVoiceModel(voice, fallbackIndex = 1) {
  const index = Number(voice?.index || fallbackIndex);
  return { id: voice?.id || DEFAULT_VOICE_IDS[index] || createModelId("voice"), index, segments: normalizeSegments(voice?.segments || []) };
}

export function normalizeSegments(segments = []) {
  return [...segments].sort((a, b) => Number(a.tick || 0) - Number(b.tick || 0)).map((seg) => ({
    id: seg.id || createModelId("segment"),
    tick: Math.max(0, Number(seg.tick || 0)),
    elements: Array.isArray(seg.elements) ? seg.elements.map(normalizeElementModel).filter(Boolean) : []
  }));
}

export function normalizeElementModel(el) {
  if (!el || !el.type) return null;
  if (el.type === ELEMENT_TYPES.CHORD) return createChord({ ...el, notes: Array.isArray(el.notes) ? el.notes : [], notation: el.notation || {} });
  if (el.type === ELEMENT_TYPES.REST) return createRest(el);
  return { ...el, id: el.id || createModelId(el.type) };
}

export function modelMeasureStaffVoice(model, measureIndex = 0, staffIndex = 1, voiceIndex = 1) {
  const measure = model?.measures?.[measureIndex];
  const staff = measure?.staves?.find((s) => Number(s.index) === Number(staffIndex));
  const voice = staff?.voices?.find((v) => Number(v.index) === Number(voiceIndex));
  return { measure, staff, voice };
}

export function nextAvailableTick(voice) {
  let tick = 0;
  for (const segment of voice?.segments || []) {
    for (const el of segment.elements || []) {
      if (el.type === ELEMENT_TYPES.CHORD || el.type === ELEMENT_TYPES.REST) tick = Math.max(tick, Number(segment.tick || 0) + Number(el.duration || 0));
    }
  }
  return tick;
}

export function flattenModelEvents(model, measureIndex = 0, staffIndex = 1, voiceIndex = 1) {
  const { voice } = modelMeasureStaffVoice(model, measureIndex, staffIndex, voiceIndex);
  const out = [];
  for (const seg of voice?.segments || []) {
    for (const el of seg.elements || []) {
      if (el.type === ELEMENT_TYPES.CHORD) out.push({ id: el.id, rest: false, tick: seg.tick, duration: el.duration, durationId: el.durationId, pitches: el.notes.map((n) => n.midi), notation: el.notation || {}, staff: staffIndex, voice: voiceIndex, modelElementId: el.id, modelSegmentId: seg.id });
      if (el.type === ELEMENT_TYPES.REST) out.push({ id: el.id, rest: true, tick: seg.tick, duration: el.duration, durationId: el.durationId, notation: el.notation || {}, staff: staffIndex, voice: voiceIndex, modelElementId: el.id, modelSegmentId: seg.id });
    }
  }
  return out.sort((a, b) => a.tick - b.tick);
}

export function scoreModelToLegacyComposerState(model, legacy = {}) {
  const safe = normalizeScoreModel(model);
  return {
    ...legacy,
    title: safe.title,
    subtitle: safe.subtitle,
    composer: safe.composer,
    timeSignature: safe.defaults.timeSignature,
    keyFifths: safe.defaults.keyFifths,
    scoreModel: safe,
    measures: safe.measures.map((m, i) => ({ id: m.id, number: m.number, structure: { ...(m.structure || {}) }, events: { 1: flattenModelEvents(safe, i, 1, 1), 2: flattenModelEvents(safe, i, 2, 1) } }))
  };
}

export function legacyComposerStateToScoreModel(state = {}) {
  const measures = (state.measures || []).map((m, measureIndex) => {
    const staves = [1, 2].map((staffIndex) => {
      const events = m.events?.[staffIndex] || [];
      const segments = [];
      let cursor = 0;
      for (const ev of events) {
        const tick = Number.isFinite(ev.tick) ? Number(ev.tick) : cursor;
        const element = ev.rest
          ? createRest({ ...ev, tick, staff: staffIndex, voice: ev.voice || 1, notation: ev.notation || {} })
          : createChord({ ...ev, tick, staff: staffIndex, voice: ev.voice || 1, notes: (ev.pitches || [60]).map((midi) => createNote({ midi })), notation: ev.notation || {} });
        segments.push(createMeasureSegment({ tick, elements: [element] }));
        cursor = Math.max(cursor, tick + Number(element.duration || 0));
      }
      return createStaff({ staff: staffIndex, clef: m.structure?.[`clef${staffIndex}`] || (staffIndex === 2 ? "F4" : "G2"), voices: [createVoice({ voice: 1, segments })] });
    });
    return createMeasure({ id: m.id, index: measureIndex, number: m.number || measureIndex + 1, structure: { ...(measureIndex === 0 ? { timeSignature: state.timeSignature || "4/4", keyFifths: state.keyFifths || 0 } : {}), ...(m.structure || {}) }, staves });
  });
  return createScoreModel({ title: state.title || "Untitled", subtitle: state.subtitle || "", composer: state.composer || "", timeSignature: state.timeSignature || "4/4", keyFifths: state.keyFifths || 0, layout: state.layout || {}, metadata: { legacyComposerVersion: state.version || null }, measures: measures.length ? measures : undefined });
}

export function ensureScoreModel(state = {}) {
  if (state.scoreModel?.schemaVersion === SCORE_MODEL_SCHEMA_VERSION) return normalizeScoreModel(state.scoreModel);
  return legacyComposerStateToScoreModel(state);
}

export function composerStateWithScoreModel(state = {}) {
  const model = ensureScoreModel(state);
  return scoreModelToLegacyComposerState(model, { ...state, version: state.version });
}

export function validateScoreModel(model) {
  const safe = normalizeScoreModel(model);
  const issues = [];
  safe.measures.forEach((measure, mi) => {
    if (!measure.staves?.length) issues.push({ level: "error", path: `measures[${mi}]`, message: "Measure has no staves" });
    measure.staves.forEach((staff) => staff.voices.forEach((voice) => voice.segments.forEach((seg) => seg.elements.forEach((el) => {
      if (el.type === ELEMENT_TYPES.CHORD && !el.notes?.length) issues.push({ level: "error", path: el.id, message: "Chord has no notes" });
      if ((el.type === ELEMENT_TYPES.CHORD || el.type === ELEMENT_TYPES.REST) && !DURATION_OPTIONS.some((d) => d.id === el.durationId)) issues.push({ level: "error", path: el.id, message: `Invalid duration ${el.durationId}` });
    }))));
  });
  return { ok: !issues.some((x) => x.level === "error"), issues, measureCount: safe.measures.length, partCount: safe.parts.length };
}
