// src/composer/ComposerScoreRuntime.js
// v147 — Core Runtime Consolidation: ScoreModel + Adapter + Editing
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

export const COMPOSER_SCORE_MODEL_VERSION = "v147-consolidated-score-runtime";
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
    measures: safe.measures.map((m, i) => ({ id: m.id, number: m.number, structure: { ...(m.structure || {}) }, events: {
      1: [1, 2, 3, 4].flatMap((voiceIndex) => flattenModelEvents(safe, i, 1, voiceIndex)).sort((a, b) => (a.tick - b.tick) || (a.voice - b.voice)),
      2: [1, 2, 3, 4].flatMap((voiceIndex) => flattenModelEvents(safe, i, 2, voiceIndex)).sort((a, b) => (a.tick - b.tick) || (a.voice - b.voice))
    } }))
  };
}

export function legacyComposerStateToScoreModel(state = {}) {
  const measures = (state.measures || []).map((m, measureIndex) => {
    const staves = [1, 2].map((staffIndex) => {
      const events = m.events?.[staffIndex] || [];
      const byVoice = new Map();
      for (const ev of events) {
        const voiceIndex = Math.max(1, Math.min(4, Math.round(Number(ev.voice || ev.notation?.voice || 1) || 1)));
        if (!byVoice.has(voiceIndex)) byVoice.set(voiceIndex, []);
        byVoice.get(voiceIndex).push(ev);
      }
      if (!byVoice.size) byVoice.set(1, []);
      const voices = [...byVoice.entries()].sort((a, b) => a[0] - b[0]).map(([voiceIndex, voiceEvents]) => {
        const segments = [];
        let cursor = 0;
        for (const ev of voiceEvents) {
          const tick = Number.isFinite(ev.tick) ? Number(ev.tick) : cursor;
          const element = ev.rest
            ? createRest({ ...ev, tick, staff: staffIndex, voice: voiceIndex, notation: ev.notation || {} })
            : createChord({ ...ev, tick, staff: staffIndex, voice: voiceIndex, notes: (ev.pitches || [60]).map((midi) => createNote({ midi })), notation: ev.notation || {} });
          segments.push(createMeasureSegment({ tick, elements: [element] }));
          cursor = Math.max(cursor, tick + Number(element.duration || 0));
        }
        return createVoice({ voice: voiceIndex, segments });
      });
      return createStaff({ staff: staffIndex, clef: m.structure?.[`clef${staffIndex}`] || (staffIndex === 2 ? "F4" : "G2"), voices });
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


// src/composer/ComposerScoreModelAdapter.js
// v116 adapter between legacy Composer state and normalized score model.


export const COMPOSER_SCORE_MODEL_ADAPTER_VERSION = "v147-consolidated-score-runtime-adapter";

export function upgradeComposerStateToScoreModel(state = {}) {
  return composerStateWithScoreModel(state);
}

export function getComposerScoreModel(state = {}) {
  return ensureScoreModel(state);
}

export function replaceComposerScoreModel(state = {}, scoreModel) {
  return scoreModelToLegacyComposerState(scoreModel, state);
}

export function auditComposerScoreModel(state = {}) {
  const model = ensureScoreModel(state);
  return {
    adapterVersion: COMPOSER_SCORE_MODEL_ADAPTER_VERSION,
    modelVersion: COMPOSER_SCORE_MODEL_VERSION,
    ...validateScoreModel(model)
  };
}

export function migrateLegacyComposerState(state = {}) {
  const model = legacyComposerStateToScoreModel(state);
  return scoreModelToLegacyComposerState(model, state);
}


// src/composer/ComposerScoreModelEditing.js
// v137 — Real ScoreModel Editing Migration
// ScoreModel-first editing helpers. Commands should mutate the normalized ScoreModel,
// then convert back to legacy-compatible state for the existing UI renderer.

import { mergeMeasureLineObjects } from "./ComposerLineEditingEngine.js";

export const COMPOSER_SCOREMODEL_EDITING_VERSION = "v147-consolidated-scoremodel-editing";

function clampIndex(n, min, max, fallback = 0) {
  const x = Number(n);
  if (!Number.isFinite(x)) return fallback;
  return Math.max(min, Math.min(max, Math.round(x)));
}

function safeStaff(staff = 1) {
  return Number(staff) === 2 ? 2 : 1;
}

function safeVoice(voice = 1) {
  const v = Number(voice);
  return [1, 2, 3, 4].includes(v) ? v : 1;
}

export function scoreModelState(model, legacy = {}, meta = {}) {
  const safe = normalizeScoreModel(model);
  const audit = validateScoreModel(safe);
  return {
    ...scoreModelToLegacyComposerState(safe, {
      ...legacy,
      version: legacy?.version,
      lastScoreModelEdit: {
        version: COMPOSER_SCOREMODEL_EDITING_VERSION,
        at: new Date().toISOString(),
        ...meta
      }
    }),
    scoreModelAudit: {
      adapterVersion: COMPOSER_SCOREMODEL_EDITING_VERSION,
      ...audit
    }
  };
}

export function getModelVoice(model, measureIndex = 0, staffIndex = 1, voiceIndex = 1) {
  const mi = clampIndex(measureIndex, 0, Math.max(0, model.measures.length - 1), 0);
  const staffNo = safeStaff(staffIndex);
  const voiceNo = safeVoice(voiceIndex);
  const measure = model.measures[mi];
  const staff = measure.staves.find((s) => Number(s.index) === staffNo) || measure.staves[0];
  const voice = staff.voices.find((v) => Number(v.index) === voiceNo) || staff.voices[0];
  return { measureIndex: mi, staffNo, voiceNo, measure, staff, voice };
}

function nextTickForVoice(voice) {
  let tick = 0;
  for (const seg of voice?.segments || []) {
    for (const el of seg.elements || []) {
      if (el?.duration) tick = Math.max(tick, Number(seg.tick || 0) + Number(el.duration || 0));
    }
  }
  return tick;
}

function tickFromInsertIndex(voice, insertIndex = null) {
  const segments = [...(voice?.segments || [])].sort((a, b) => Number(a.tick || 0) - Number(b.tick || 0));
  if (Number.isInteger(insertIndex) && insertIndex >= 0 && insertIndex < segments.length) {
    return Number(segments[insertIndex].tick || 0);
  }
  return nextTickForVoice(voice);
}

function insertSegmentSorted(voice, segment) {
  voice.segments = [...(voice.segments || []), segment]
    .sort((a, b) => Number(a.tick || 0) - Number(b.tick || 0));
}

export function insertScoreModelElement(model, {
  measureIndex = 0,
  staff = 1,
  voice = 1,
  durationId = "quarter",
  pitch = 60,
  pitches = null,
  rest = false,
  notation = {},
  insertIndex = null,
  tick = null
} = {}) {
  const next = normalizeScoreModel(model);
  const { voice: modelVoice, measureIndex: mi, staffNo, voiceNo } = getModelVoice(next, measureIndex, staff, voice);
  const dur = getDuration(durationId || "quarter");
  const finalTick = Number.isFinite(tick) ? Math.max(0, Number(tick)) : tickFromInsertIndex(modelVoice, insertIndex);
  const element = rest
    ? createRest({ tick: finalTick, durationId: dur.id, staff: staffNo, voice: voiceNo, notation })
    : createChord({
        tick: finalTick,
        durationId: dur.id,
        staff: staffNo,
        voice: voiceNo,
        notation,
        notes: (Array.isArray(pitches) && pitches.length ? pitches : [pitch]).map((midi) => createNote({ midi }))
      });
  insertSegmentSorted(modelVoice, createMeasureSegment({ tick: finalTick, elements: [element] }));
  return { model: normalizeScoreModel(next), element, selection: { measureIndex: mi, staff: staffNo, eventIndex: Math.max(0, modelVoice.segments.findIndex((s) => s.elements?.some((el) => el.id === element.id))) } };
}

export function findModelElementByAnchor(model, anchor = {}) {
  const next = normalizeScoreModel(model);
  const { voice, measureIndex, staffNo, voiceNo } = getModelVoice(next, anchor.measureIndex || 0, anchor.staff || 1, anchor.voice || 1);
  const segments = [...(voice.segments || [])].sort((a, b) => Number(a.tick || 0) - Number(b.tick || 0));
  const eventIndex = Number.isInteger(anchor.eventIndex) ? anchor.eventIndex : null;
  if (eventIndex == null || !segments[eventIndex]) return { model: next, measureIndex, staffNo, voiceNo, voice, segment: null, element: null, eventIndex: null };
  const segment = segments[eventIndex];
  const element = segment.elements?.[0] || null;
  return { model: next, measureIndex, staffNo, voiceNo, voice, segment, element, eventIndex };
}

export function patchScoreModelElementNotation(model, anchor = {}, notationPatch = {}) {
  const next = normalizeScoreModel(model);
  const { voice, measureIndex, staffNo } = getModelVoice(next, anchor.measureIndex || 0, anchor.staff || 1, anchor.voice || 1);
  const ordered = [...(voice?.segments || [])].sort((a, b) => Number(a.tick || 0) - Number(b.tick || 0));
  const eventIndex = Number.isInteger(anchor.eventIndex) ? anchor.eventIndex : null;
  if (eventIndex == null || !ordered[eventIndex]) {
    return { model: next, applied: false, selection: { measureIndex, staff: staffNo, eventIndex: null } };
  }
  const targetSegmentId = ordered[eventIndex].id;
  voice.segments = (voice.segments || []).map((seg) => {
    if (seg.id !== targetSegmentId) return seg;
    return {
      ...seg,
      elements: (seg.elements || []).map((el, i) => i === 0
        ? { ...el, notation: { ...(el.notation || {}), ...(notationPatch || {}) } }
        : el)
    };
  });
  return { model: normalizeScoreModel(next), applied: true, selection: { measureIndex, staff: staffNo, eventIndex } };
}

export function patchScoreModelMeasureStructure(model, measureIndex = 0, patch = {}) {
  const next = normalizeScoreModel(model);
  const mi = clampIndex(measureIndex, 0, Math.max(0, next.measures.length - 1), 0);
  next.measures[mi] = {
    ...next.measures[mi],
    structure: {
      ...(next.measures[mi].structure || {}),
      ...(patch || {})
    }
  };
  return { model: normalizeScoreModel(next), selection: { measureIndex: mi, staff: 1, eventIndex: null } };
}

export function appendScoreModelPaletteDirection(model, anchor = {}, tool = {}, extra = {}) {
  const next = normalizeScoreModel(model);
  const mi = clampIndex(anchor.measureIndex || 0, 0, Math.max(0, next.measures.length - 1), 0);
  const structure = { ...(next.measures[mi].structure || {}) };
  const existing = Array.isArray(structure.paletteDirections) ? structure.paletteDirections : [];
  structure.paletteDirections = [
    ...existing,
    {
      id: `dir_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      type: tool.type || extra.type || "direction",
      value: tool.value ?? extra.value ?? "",
      label: tool.label || extra.label || String(tool.value || tool.type || ""),
      symbol: tool.symbol || extra.symbol || tool.preview || "",
      staff: safeStaff(anchor.staff || 1),
      beatRatio: Math.max(0, Math.min(1, Number(anchor.beatRatio || 0))),
      placement: extra.placement || (safeStaff(anchor.staff || 1) === 2 ? "below" : "above"),
      ...extra
    }
  ].slice(-64);
  next.measures[mi] = { ...next.measures[mi], structure };
  return { model: normalizeScoreModel(next), selection: { measureIndex: mi, staff: safeStaff(anchor.staff || 1), eventIndex: null } };
}


export function appendScoreModelLineObject(model, line = {}) {
  const next = normalizeScoreModel(model);
  const mi = clampIndex(line?.start?.measureIndex ?? 0, 0, Math.max(0, next.measures.length - 1), 0);
  const structure = { ...(next.measures[mi].structure || {}) };
  structure.lineObjects = mergeMeasureLineObjects(structure, [line]);
  next.measures[mi] = { ...next.measures[mi], structure };
  return { model: normalizeScoreModel(next), line, selection: { measureIndex: mi, staff: line?.start?.staff || 1, eventIndex: line?.start?.eventIndex ?? null } };
}

export function updateScoreModelLineObject(model, lineId, patch = {}) {
  const next = normalizeScoreModel(model);
  let selection = null;
  next.measures = next.measures.map((measure, mi) => {
    const lines = Array.isArray(measure.structure?.lineObjects) ? measure.structure.lineObjects : [];
    const updated = lines.map((line) => {
      if (line.id !== lineId) return line;
      const merged = {
        ...line,
        ...patch,
        start: patch.start ? { ...(line.start || {}), ...(patch.start || {}) } : line.start,
        end: patch.end ? { ...(line.end || {}), ...(patch.end || {}) } : line.end,
        curve: patch.curve ? { ...(line.curve || {}), ...(patch.curve || {}) } : line.curve,
        style: patch.style ? { ...(line.style || {}), ...(patch.style || {}) } : line.style
      };
      selection = { measureIndex: mi, staff: merged.start?.staff || 1, eventIndex: merged.start?.eventIndex ?? null };
      return merged;
    });
    return { ...measure, structure: { ...(measure.structure || {}), lineObjects: updated } };
  });
  return { model: normalizeScoreModel(next), applied: Boolean(selection), selection };
}

export function removeScoreModelLineObject(model, lineId) {
  const next = normalizeScoreModel(model);
  let removed = false;
  next.measures = next.measures.map((measure) => {
    const lines = Array.isArray(measure.structure?.lineObjects) ? measure.structure.lineObjects : [];
    const filtered = lines.filter((line) => line.id !== lineId);
    if (filtered.length !== lines.length) removed = true;
    return { ...measure, structure: { ...(measure.structure || {}), lineObjects: filtered } };
  });
  return { model: normalizeScoreModel(next), applied: removed };
}

export function scoreModelEditState(state = {}, editFn, meta = {}) {
  const model = ensureScoreModel(state);
  const result = editFn(model);
  const nextModel = result?.model || model;
  return {
    ...scoreModelState(nextModel, state, meta),
    __scoreModelEditResult: result
  };
}
