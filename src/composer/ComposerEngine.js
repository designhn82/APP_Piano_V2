// src/composer/ComposerEngine.js
// Score Studio Pro Advanced Notation v51: deterministic MusicXML composition model.
// Independent from playback/practice engines; exports clean MusicXML for OSMD/timeline.

export const COMPOSER_VERSION = 116;
export const COMPOSER_DIVISIONS = 960;

import { defaultComposerLayout, layoutToMusicXmlDefaults, normalizeComposerLayout, shouldStartNewSystem } from "./ComposerLayoutPrint.js";
import { upgradeComposerStateToScoreModel, auditComposerScoreModel } from "./ComposerScoreRuntime.js";

export const DURATION_OPTIONS = [
  { id: "breve", label: "Breve / đôi tròn", ticks: 7680, type: "breve", group: "Dài" },
  { id: "whole", label: "Tròn", ticks: 3840, type: "whole", group: "Cơ bản" },
  { id: "dotted-half", label: "Trắng chấm dôi", ticks: 2880, type: "half", dots: 1, group: "Chấm dôi" },
  { id: "half", label: "Trắng", ticks: 1920, type: "half", group: "Cơ bản" },
  { id: "dotted-quarter", label: "Đen chấm dôi", ticks: 1440, type: "quarter", dots: 1, group: "Chấm dôi" },
  { id: "quarter", label: "Đen", ticks: 960, type: "quarter", group: "Cơ bản" },
  { id: "quarter-triplet", label: "Đen liên ba", ticks: 640, type: "quarter", tuplet: { actual: 3, normal: 2 }, group: "Liên ba" },
  { id: "dotted-eighth", label: "Móc đơn chấm dôi", ticks: 720, type: "eighth", dots: 1, group: "Chấm dôi" },
  { id: "eighth", label: "Móc đơn", ticks: 480, type: "eighth", group: "Cơ bản" },
  { id: "eighth-triplet", label: "Móc đơn liên ba", ticks: 320, type: "eighth", tuplet: { actual: 3, normal: 2 }, group: "Liên ba" },
  { id: "dotted-sixteenth", label: "Móc kép chấm dôi", ticks: 360, type: "16th", dots: 1, group: "Chấm dôi" },
  { id: "sixteenth", label: "Móc kép", ticks: 240, type: "16th", group: "Cơ bản" },
  { id: "sixteenth-triplet", label: "Móc kép liên ba", ticks: 160, type: "16th", tuplet: { actual: 3, normal: 2 }, group: "Liên ba" },
  { id: "thirty-second", label: "Móc ba", ticks: 120, type: "32nd", group: "Nhanh" },
  { id: "sixty-fourth", label: "Móc bốn", ticks: 60, type: "64th", group: "Nhanh" }
];

export const TIME_SIGNATURES = [
  { id: "4/4", beats: 4, beatType: 4, measureTicks: 3840 },
  { id: "3/4", beats: 3, beatType: 4, measureTicks: 2880 },
  { id: "2/4", beats: 2, beatType: 4, measureTicks: 1920 },
  { id: "6/8", beats: 6, beatType: 8, measureTicks: 2880 },
  { id: "9/8", beats: 9, beatType: 8, measureTicks: 4320 },
  { id: "12/8", beats: 12, beatType: 8, measureTicks: 5760 }
];

export const STAFF_OPTIONS = [
  { id: 1, label: "Tay phải / khóa Sol" },
  { id: 2, label: "Tay trái / khóa Fa" }
];

export const NOTE_PICKER = Array.from({ length: 61 }, (_, i) => 36 + i); // C2 → C7, including chromatic notes

export const DYNAMIC_OPTIONS = ["", "ppp", "pp", "p", "mp", "mf", "f", "ff", "fff", "sfz", "fp", "rfz"];
export const ARTICULATION_OPTIONS = [
  { id: "", label: "Không" },
  { id: "staccato", label: "Staccato" },
  { id: "staccatissimo", label: "Staccatissimo" },
  { id: "accent", label: "Accent" },
  { id: "tenuto", label: "Tenuto" },
  { id: "detached-legato", label: "Detached legato" },
  { id: "strong-accent", label: "Marcato" },
  { id: "spiccato", label: "Spiccato" },
  { id: "fermata", label: "Fermata" }
];

const COMPOSER_CLEFS = [
  { id: "G2", sign: "G", line: 2 },
  { id: "F4", sign: "F", line: 4 },
  { id: "C3", sign: "C", line: 3 },
  { id: "C4", sign: "C", line: 4 }
];

function composerClefById(id = "G2") {
  return COMPOSER_CLEFS.find((c) => c.id === id) || COMPOSER_CLEFS[0];
}

function normalizeMeasureStructure(raw = {}) {
  const out = {};
  if (raw.keyFifths !== undefined && raw.keyFifths !== "") {
    const fifths = Math.max(-7, Math.min(7, Number(raw.keyFifths)));
    if (Number.isFinite(fifths)) out.keyFifths = fifths;
  }
  if (raw.timeSignature) out.timeSignature = getTimeSignature(raw.timeSignature).id;
  if (raw.clef1) out.clef1 = composerClefById(raw.clef1).id;
  if (raw.clef2) out.clef2 = composerClefById(raw.clef2).id;
  if (raw.repeatStart) out.repeatStart = true;
  if (raw.repeatEnd) out.repeatEnd = true;
  if (raw.repeatTimes) out.repeatTimes = Math.max(2, Math.min(12, Number(raw.repeatTimes) || 2));
  if (raw.endingStart) out.endingStart = true;
  if (raw.endingStop) out.endingStop = true;
  if (raw.endingDiscontinue) out.endingDiscontinue = true;
  if (raw.endingNumber) out.endingNumber = String(raw.endingNumber).slice(0, 16);
  if (raw.rehearsalMark) out.rehearsalMark = String(raw.rehearsalMark).slice(0, 16);
  if (raw.sectionLabel) out.sectionLabel = String(raw.sectionLabel).slice(0, 64);
  if (raw.coda) out.coda = true;
  if (raw.segno) out.segno = true;
  if (raw.fine) out.fine = true;
  if (raw.toCoda) out.toCoda = true;
  if (raw.dacapo) out.dacapo = true;
  if (raw.dalsegno) out.dalsegno = true;
  if (raw.barStyle) out.barStyle = String(raw.barStyle).slice(0, 32);
  if (raw.multiMeasureRestCount) out.multiMeasureRestCount = Math.max(1, Math.min(999, Number(raw.multiMeasureRestCount) || 1));
  if (raw.systemBreak) out.systemBreak = true;
  if (raw.pageBreak) out.pageBreak = true;
  if (raw.sectionBreak) out.sectionBreak = true;
  if (raw.spacer) out.spacer = true;
  if (raw.textFrame) out.textFrame = true;
  if (raw.multiMeasureRest) out.multiMeasureRest = true;
  if (raw.vframe) out.vframe = true;
  if (raw.hframe) out.hframe = true;
  if (raw.staffSpacer) out.staffSpacer = true;
  if (Array.isArray(raw.paletteDirections)) {
    out.paletteDirections = raw.paletteDirections
      .map((d) => ({
        id: String(d?.id || createEventId("dir")),
        type: String(d?.type || "direction").slice(0, 40),
        value: d?.value === undefined ? "" : String(d.value).slice(0, 160),
        label: d?.label === undefined ? "" : String(d.label).slice(0, 160),
        symbol: d?.symbol === undefined ? "" : String(d.symbol).slice(0, 80),
        staff: Number(d?.staff) === 2 ? 2 : 1,
        beatRatio: Math.max(0, Math.min(1, Number(d?.beatRatio || 0))),
        placement: d?.placement === "below" ? "below" : "above",
        tempoBpm: d?.tempoBpm === undefined ? undefined : Math.max(20, Math.min(320, Number(d.tempoBpm) || 90)),
        tempoText: d?.tempoText === undefined ? undefined : String(d.tempoText).slice(0, 80),
        expressionText: d?.expressionText === undefined ? undefined : String(d.expressionText).slice(0, 120)
      }))
      .slice(0, 64);
  }
  if (Array.isArray(raw.lineObjects)) {
    out.lineObjects = raw.lineObjects
      .map((line) => ({
        id: String(line?.id || createEventId("line")),
        type: String(line?.type || "slur").slice(0, 32),
        value: line?.value === undefined ? "" : String(line.value).slice(0, 80),
        start: { ...(line?.start || {}) },
        end: { ...(line?.end || {}) },
        placement: line?.placement === "below" ? "below" : line?.placement === "above" ? "above" : "auto",
        curve: { ...(line?.curve || {}) },
        style: { ...(line?.style || {}) },
        metadata: { ...(line?.metadata || {}) }
      }))
      .slice(0, 128);
  }
  return out;
}

function activeMeasureStructure(state, measureIndex = 0) {
  let keyFifths = Number(state?.keyFifths || 0);
  let timeSignature = state?.timeSignature || "4/4";
  let clef1 = "G2";
  let clef2 = "F4";
  for (let i = 0; i <= Math.max(0, Number(measureIndex || 0)); i += 1) {
    const s = state?.measures?.[i]?.structure || {};
    if (s.keyFifths !== undefined) keyFifths = Number(s.keyFifths);
    if (s.timeSignature) timeSignature = s.timeSignature;
    if (s.clef1) clef1 = s.clef1;
    if (s.clef2) clef2 = s.clef2;
  }
  return { keyFifths, timeSignature, clef1, clef2 };
}

const STEP_NAMES = ["C", "C", "D", "D", "E", "F", "F", "G", "G", "A", "A", "B"];
const ALTER_BY_PC = [0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0];
const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

export function midiToLabel(midi) {
  const n = Number(midi);
  if (!Number.isFinite(n)) return "—";
  return `${NOTE_NAMES[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`;
}

export function midiToPitch(midi) {
  const n = Math.max(0, Math.min(127, Number(midi) || 60));
  const pc = ((n % 12) + 12) % 12;
  return { step: STEP_NAMES[pc], alter: ALTER_BY_PC[pc], octave: Math.floor(n / 12) - 1 };
}

export function getDuration(id = "quarter") {
  return DURATION_OPTIONS.find((d) => d.id === id) || DURATION_OPTIONS.find((d) => d.id === "quarter");
}

export function getDurationByTicks(ticks) {
  const t = Number(ticks || 0);
  return DURATION_OPTIONS.find((d) => d.ticks === t) || null;
}

export function getTimeSignature(id = "4/4") {
  return TIME_SIGNATURES.find((t) => t.id === id) || TIME_SIGNATURES[0];
}

export function createEmptyComposerState(options = {}) {
  const timeSignature = options.timeSignature || "4/4";
  const measureCount = Math.max(1, Math.min(64, Number(options.measureCount || 4)));
  return {
    version: COMPOSER_VERSION,
    id: options.id || `composer_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    title: options.title || "Bản nhạc mới",
    composer: options.composer || "Piano Engine Composer",
    tempo: Number(options.tempo || 90),
    timeSignature,
    keyFifths: Number(options.keyFifths || 0),
    measures: Array.from({ length: measureCount }, (_, i) => createEmptyMeasure(i + 1, timeSignature)),
    layout: normalizeComposerLayout(options.layout || defaultComposerLayout())
  };
}

export function createBlankStaffComposerState(options = {}) {
  return createEmptyComposerState({ title: "Bản nhạc mới", tempo: 90, timeSignature: "4/4", measureCount: 8, ...options });
}

export function createEmptyMeasure(number = 1, timeSignature = "4/4") {
  return { number, structure: {}, events: { 1: [], 2: [] } };
}

export function cloneComposerState(state) {
  return JSON.parse(JSON.stringify(state || createEmptyComposerState()));
}

export function createEventId(prefix = "ev") {
  return `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

function normalizeNotation(raw = {}) {
  const out = {};
  if (raw.dynamic && DYNAMIC_OPTIONS.includes(raw.dynamic)) out.dynamic = raw.dynamic;
  if (raw.articulation) out.articulation = String(raw.articulation);
  if (raw.fingering) out.fingering = String(raw.fingering).slice(0, 4);
  if (raw.lyric) out.lyric = String(raw.lyric).slice(0, 80);
  if (raw.chordSymbol) out.chordSymbol = String(raw.chordSymbol).slice(0, 24);
  if (raw.tieStart) out.tieStart = true;
  if (raw.tieStop) out.tieStop = true;
  if (raw.slurStart) out.slurStart = true;
  if (raw.slurStop) out.slurStop = true;
  if (raw.grace) out.grace = true;
  if (raw.graceType) out.graceType = String(raw.graceType).slice(0, 32);
  if (raw.cue) out.cue = true;
  if (raw.small) out.small = true;
  if (raw.slash) out.slash = true;
  if (raw.ghost) out.ghost = true;
  if (raw.parentheses) out.parentheses = true;
  if (raw.hiddenRest) out.hiddenRest = true;
  if (raw.dottedRest) out.dottedRest = true;
  if (raw.dots !== undefined) out.dots = Math.max(0, Math.min(3, Number(raw.dots) || 0));

  if (raw.beam) out.beam = String(raw.beam);
  if (raw.pedalStart) out.pedalStart = true;
  if (raw.pedalStop) out.pedalStop = true;
  if (raw.pedalLineStart) out.pedalLineStart = true;
  if (raw.pedalLineStop) out.pedalLineStop = true;
  if (raw.ornament) out.ornament = String(raw.ornament).slice(0, 32);
  if (raw.tremolo) out.tremolo = String(raw.tremolo).slice(0, 32);
  if (raw.arpeggio) out.arpeggio = String(raw.arpeggio).slice(0, 32);
  if (raw.glissandoStart) out.glissandoStart = true;
  if (raw.trillLineStart) out.trillLineStart = true;
  if (raw.lineStartId) out.lineStartId = String(raw.lineStartId).slice(0, 64);

  if (raw.expressionText) out.expressionText = String(raw.expressionText).slice(0, 120);
  if (raw.tempoText) out.tempoText = String(raw.tempoText).slice(0, 80);
  if (raw.tempoBpm) out.tempoBpm = Math.max(20, Math.min(320, Number(raw.tempoBpm) || 90));
  if (raw.playbackVelocity) out.playbackVelocity = Math.max(1, Math.min(127, Number(raw.playbackVelocity) || 88));
  if (raw.accidental) out.accidental = String(raw.accidental).slice(0, 32);
  if (raw.notehead) out.notehead = String(raw.notehead).slice(0, 32);
  if (raw.stemDirection) out.stemDirection = String(raw.stemDirection).slice(0, 16);
  if (raw.hairpin) out.hairpin = String(raw.hairpin).slice(0, 32);
  if (raw.pedalChange) out.pedalChange = true;
  if (raw.clef) out.clef = String(raw.clef).slice(0, 8);
  if (raw.visible !== undefined) out.visible = Boolean(raw.visible);
  if (raw.printObject !== undefined) out.printObject = Boolean(raw.printObject);
  if (raw.offsetX !== undefined) out.offsetX = Math.max(-100, Math.min(100, Number(raw.offsetX) || 0));
  if (raw.offsetY !== undefined) out.offsetY = Math.max(-100, Math.min(100, Number(raw.offsetY) || 0));
  if (raw.color) out.color = String(raw.color).slice(0, 32);
  if (raw.expression) out.expressionText = String(raw.expression).slice(0, 120);
  if (raw.layoutBreak) out.layoutBreak = String(raw.layoutBreak).slice(0, 32);
  return out;
}

export function normalizeEvent(ev) {
  if (!ev) return null;
  const duration = Math.max(1, Math.round(Number(ev.duration || ev.ticks || COMPOSER_DIVISIONS)));
  const durationId = ev.durationId || getDurationByTicks(duration)?.id || "custom";
  const notation = normalizeNotation(ev.notation || ev);
  const tickPatch = Number.isFinite(ev.tick) ? { tick: Math.max(0, Number(ev.tick)) } : {};
  const modelPatch = {
    ...(ev.modelElementId ? { modelElementId: ev.modelElementId } : {}),
    ...(ev.modelSegmentId ? { modelSegmentId: ev.modelSegmentId } : {})
  };
  if (ev.rest) return { id: ev.id || createEventId("rest"), rest: true, duration, durationId, voice: Math.max(1, Math.min(4, Number(ev.voice || 1))), notation, ...tickPatch, ...modelPatch };
  const pitches = Array.from(new Set((ev.pitches || [ev.pitch]).map(Number).filter((p) => Number.isFinite(p) && p > 0 && p <= 127))).sort((a, b) => a - b);
  if (!pitches.length) return null;
  return { id: ev.id || createEventId(pitches.length > 1 ? "chord" : "note"), rest: false, pitches, duration, durationId, voice: Math.max(1, Math.min(4, Number(ev.voice || 1))), velocity: Number(ev.velocity || 88), notation, ...tickPatch, ...modelPatch };
}

export function normalizeComposerState(state) {
  const next = cloneComposerState(state || createEmptyComposerState());
  next.version = COMPOSER_VERSION;
  next.title = String(next.title || "Bản nhạc mới").slice(0, 160);
  next.composer = String(next.composer || "Piano Engine Composer").slice(0, 160);
  next.tempo = Math.max(30, Math.min(240, Number(next.tempo || 90)));
  next.timeSignature = getTimeSignature(next.timeSignature).id;
  next.layout = normalizeComposerLayout(next.layout || defaultComposerLayout());
  if (!Array.isArray(next.measures) || !next.measures.length) next.measures = [createEmptyMeasure(1, next.timeSignature)];
  next.measures = next.measures.map((m, index) => ({
    id: m?.id,
    number: index + 1,
    structure: normalizeMeasureStructure(m?.structure || {}),
    events: {
      1: Array.isArray(m?.events?.[1]) ? m.events[1].map(normalizeEvent).filter(Boolean) : [],
      2: Array.isArray(m?.events?.[2]) ? m.events[2].map(normalizeEvent).filter(Boolean) : []
    }
  }));
  if (!next.__skipScoreModelUpgrade) {
    try {
      // v117.3 critical fix:
      // Most current editor actions still mutate the legacy `measures/events` shape first.
      // If we keep the old `scoreModel` here, the adapter will prefer that stale model
      // and overwrite the newly inserted note/rest during normalization.
      // Therefore rebuild the model from the freshly normalized legacy measures.
      const legacyForModel = {
        ...next,
        scoreModel: null,
        scoreModelAudit: null,
        __skipScoreModelUpgrade: true
      };
      const upgraded = upgradeComposerStateToScoreModel(legacyForModel);
      next.scoreModel = upgraded.scoreModel;
      next.scoreModelAudit = auditComposerScoreModel(upgraded);
    } catch (err) {
      next.scoreModelAudit = { ok: false, issues: [{ level: "error", message: String(err?.message || err) }] };
    }
  }
  delete next.__skipScoreModelUpgrade;
  return next;
}

export function measureUsedTicks(state, measureIndex, staff) {
  const ts = getTimeSignature(state?.timeSignature);
  const events = state?.measures?.[measureIndex]?.events?.[staff] || [];
  const used = events.reduce((sum, ev) => sum + Math.max(0, Number(ev.duration || 0)), 0);
  return Math.min(used, ts.measureTicks);
}

export function measureRemainingTicks(state, measureIndex, staff) {
  const ts = getTimeSignature(state?.timeSignature);
  return Math.max(0, ts.measureTicks - measureUsedTicks(state, measureIndex, staff));
}

export function ensureMeasure(state, measureIndex) {
  const next = cloneComposerState(state);
  while (next.measures.length <= measureIndex) next.measures.push(createEmptyMeasure(next.measures.length + 1, next.timeSignature));
  next.measures = next.measures.map((m, i) => ({ ...m, number: i + 1 }));
  return next;
}

export function addChordEventToComposer(state, { measureIndex = 0, staff = 1, pitches = [60], durationId = "quarter", velocity = 88, notation = {} } = {}) {
  let next = ensureMeasure(state, measureIndex);
  const s = Number(staff) === 2 ? 2 : 1;
  let cleanPitches = Array.from(new Set((pitches || []).map(Number).filter((p) => Number.isFinite(p) && p > 0 && p <= 127))).sort((a, b) => a - b);
  if (!cleanPitches.length) cleanPitches = [60];
  const requested = getDuration(durationId).ticks;
  if (measureRemainingTicks(next, measureIndex, s) <= 0) {
    next.measures.push(createEmptyMeasure(next.measures.length + 1, next.timeSignature));
    measureIndex = next.measures.length - 1;
  }
  const duration = Math.min(requested, Math.max(1, measureRemainingTicks(next, measureIndex, s)));
  next.measures[measureIndex].events[s].push({
    id: createEventId(cleanPitches.length > 1 ? "chord" : "note"), rest: false, pitches: cleanPitches, duration, durationId, voice: s === 2 ? 2 : 1, velocity: Number(velocity || 88), notation: normalizeNotation(notation)
  });
  return normalizeComposerState(next);
}

export function addEventToComposer(state, { measureIndex = 0, staff = 1, pitch = 60, durationId = "quarter", rest = false, notation = {}, insertIndex = null } = {}) {
  let next = ensureMeasure(state, measureIndex);
  const s = Number(staff) === 2 ? 2 : 1;
  if (measureRemainingTicks(next, measureIndex, s) <= 0) {
    next.measures.push(createEmptyMeasure(next.measures.length + 1, next.timeSignature));
    measureIndex = next.measures.length - 1;
  }
  const dur = getDuration(durationId);
  const finalDuration = Math.min(dur.ticks, Math.max(1, measureRemainingTicks(next, measureIndex, s)));
  const ev = rest
    ? { id: createEventId("rest"), rest: true, duration: finalDuration, durationId, voice: s === 2 ? 2 : 1, notation: normalizeNotation(notation) }
    : { id: createEventId("note"), rest: false, pitches: [Number(pitch || 60)], duration: finalDuration, durationId, voice: s === 2 ? 2 : 1, velocity: 88, notation: normalizeNotation(notation) };
  const list = next.measures[measureIndex].events[s];
  if (Number.isFinite(insertIndex)) {
    const idx = Math.max(0, Math.min(list.length, Number(insertIndex)));
    list.splice(idx, 0, ev);
  } else {
    list.push(ev);
  }
  return normalizeComposerState(next);
}

export function addChordPitchToLastEvent(state, { measureIndex = 0, staff = 1, pitch = 64 } = {}) {
  const next = ensureMeasure(state, measureIndex);
  const s = Number(staff) === 2 ? 2 : 1;
  const list = next.measures[measureIndex].events[s];
  const last = [...list].reverse().find((ev) => ev && !ev.rest);
  if (!last) return addEventToComposer(next, { measureIndex, staff: s, pitch, durationId: "quarter", rest: false });
  last.pitches = Array.from(new Set([...(last.pitches || []), Number(pitch || 60)])).sort((a, b) => a - b);
  return normalizeComposerState(next);
}

export function applyNotationToLastEvent(state, { measureIndex = 0, staff = 1, notation = {} } = {}) {
  const next = ensureMeasure(state, measureIndex);
  const s = Number(staff) === 2 ? 2 : 1;
  const list = next.measures[measureIndex].events[s] || [];
  const last = [...list].reverse().find((ev) => ev && !ev.rest);
  if (!last) return normalizeComposerState(next);
  last.notation = { ...(last.notation || {}), ...normalizeNotation(notation) };
  return normalizeComposerState(next);
}

export function deleteLastEvent(state, { measureIndex = 0, staff = 1 } = {}) {
  const next = ensureMeasure(state, measureIndex);
  const s = Number(staff) === 2 ? 2 : 1;
  next.measures[measureIndex].events[s].pop();
  return normalizeComposerState(next);
}

export function addMeasure(state) {
  const next = cloneComposerState(state);
  next.measures.push(createEmptyMeasure(next.measures.length + 1, next.timeSignature));
  return normalizeComposerState(next);
}

export function removeLastMeasure(state) {
  const next = cloneComposerState(state);
  if (next.measures.length > 1) next.measures.pop();
  return normalizeComposerState(next);
}

function xmlEscape(value = "") {
  return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function normalizeAccidentalForMusicXml(value = "") {
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) return "";
  const map = {
    "#": "sharp", "♯": "sharp", sharp: "sharp",
    "b": "flat", "♭": "flat", flat: "flat",
    "n": "natural", "♮": "natural", natural: "natural",
    "double-sharp": "double-sharp", "x": "double-sharp", "𝄪": "double-sharp",
    "double-flat": "flat-flat", "bb": "flat-flat", "𝄫": "flat-flat",
    "courtesy-sharp": "sharp", "courtesy-flat": "flat", "courtesy-natural": "natural",
    "bracket-sharp": "sharp", "bracket-flat": "flat", "bracket-natural": "natural"
  };
  return map[raw] || raw.replace(/^courtesy-/, "").replace(/^bracket-/, "");
}

function renderAccidentalXml(notation = {}) {
  const acc = normalizeAccidentalForMusicXml(notation.accidental || notation.displayAccidental || "");
  if (!acc) return "";
  const raw = String(notation.accidental || notation.displayAccidental || "").toLowerCase();
  const cautionary = raw.includes("courtesy") || Boolean(notation.cautionaryAccidental);
  const parentheses = raw.includes("courtesy") || Boolean(notation.parenthesesAccidental);
  const bracket = raw.includes("bracket") || Boolean(notation.bracketAccidental);
  return `<accidental${cautionary ? ' cautionary="yes"' : ''}${parentheses ? ' parentheses="yes"' : ''}${bracket ? ' bracket="yes"' : ''}>${xmlEscape(acc)}</accidental>`;
}

function renderNoteheadXml(notation = {}) {
  const id = String(notation.notehead || "").trim().toLowerCase();
  if (!id || id === "normal") return "";
  const map = { slash: "slash", diamond: "diamond", triangle: "triangle", cross: "x", x: "x", circle: "circle-x", square: "square", ghost: "normal", cue: "normal" };
  const nh = map[id] || id;
  return `<notehead>${xmlEscape(nh)}</notehead>`;
}

function beamLevelForType(type = "") {
  if (type === "eighth") return 1;
  if (type === "16th") return 2;
  if (type === "32nd") return 3;
  if (type === "64th") return 4;
  return 0;
}

function renderBeamsXml(ev, beamValue = "") {
  const info = durationInfo(ev || {});
  const level = beamLevelForType(info.type);
  if (!level || !beamValue) return "";
  return Array.from({ length: level }, (_, i) => `<beam number="${i + 1}">${xmlEscape(beamValue)}</beam>`).join("");
}

function renderTupletNotationXml(info = {}, notation = {}) {
  if (!info.tuplet) return "";
  const type = notation.tupletType || notation.tupletStart ? "start" : notation.tupletStop ? "stop" : "start";
  return `<tuplet type="${xmlEscape(type)}" number="${xmlEscape(notation.tupletNumber || 1)}"/>`;
}

function durationInfo(ev) {
  return getDurationByTicks(ev.duration) || getDuration(ev.durationId) || { type: ev.duration >= 3840 ? "whole" : ev.duration >= 1920 ? "half" : ev.duration >= 960 ? "quarter" : ev.duration >= 480 ? "eighth" : ev.duration >= 240 ? "16th" : ev.duration >= 120 ? "32nd" : "64th", dots: 0 };
}

function renderPitchXml(midi) {
  const p = midiToPitch(midi);
  return `<pitch><step>${p.step}</step>${p.alter ? `<alter>${p.alter}</alter>` : ""}<octave>${p.octave}</octave></pitch>`;
}

function renderHarmonyXml(symbol = "") {
  if (!symbol) return "";
  const root = String(symbol).trim().match(/[A-G](#|b)?/)?.[0] || "C";
  const step = root[0];
  const alter = root.includes("#") ? 1 : root.includes("b") ? -1 : 0;
  const kind = /m(?!aj)/.test(symbol) ? "minor" : /7/.test(symbol) ? "dominant" : "major";
  return `<harmony><root><root-step>${step}</root-step>${alter ? `<root-alter>${alter}</root-alter>` : ""}</root><kind>${kind}</kind></harmony>`;
}

function renderDirectionXml(notation = {}, { staff = 1 } = {}) {
  const parts = [];
  const placement = staff === 2 ? "below" : "above";
  if (notation.dynamic) parts.push(`<direction placement="${placement}"><direction-type><dynamics><${notation.dynamic}/></dynamics></direction-type><staff>${staff}</staff></direction>`);
  if (notation.expressionText) parts.push(`<direction placement="${placement}"><direction-type><words font-style="italic">${xmlEscape(notation.expressionText)}</words></direction-type><staff>${staff}</staff></direction>`);
  if (notation.tempoText || notation.tempoBpm) {
    const bpm = Number(notation.tempoBpm || 0);
    const metronome = bpm > 0 ? `<direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${Math.round(bpm)}</per-minute></metronome></direction-type><sound tempo="${Math.round(bpm)}"/>` : "";
    const words = notation.tempoText ? `<direction-type><words font-weight="bold">${xmlEscape(notation.tempoText)}</words></direction-type>` : "";
    parts.push(`<direction placement="above">${words}${metronome}<staff>${staff}</staff></direction>`);
  }
  if (notation.pedalStart || notation.pedalLineStart) parts.push(`<direction placement="below"><direction-type><pedal type="start" line="yes"/></direction-type><staff>2</staff></direction>`);
  if (notation.pedalStop || notation.pedalLineStop) parts.push(`<direction placement="below"><direction-type><pedal type="stop" line="yes"/></direction-type><staff>2</staff></direction>`);
  return parts.join("\n");
}

function renderNotationsXml(notation = {}, info = {}) {
  const items = [];
  const articulations = [];
  if (["staccato", "staccatissimo", "accent", "tenuto", "detached-legato", "strong-accent", "spiccato"].includes(notation.articulation)) articulations.push(`<${notation.articulation}/>`);
  if (articulations.length) items.push(`<articulations>${articulations.join("")}</articulations>`);
  if (notation.ornament) items.push(`<ornaments><${xmlEscape(notation.ornament)}/></ornaments>`);
  if (notation.articulation === "fermata") items.push(`<fermata type="upright"/>`);
  if (notation.fingering) items.push(`<technical><fingering>${xmlEscape(notation.fingering)}</fingering></technical>`);
  if (notation.tieStart) items.push(`<tied type="start"/>`);
  if (notation.tieStop) items.push(`<tied type="stop"/>`);
  if (notation.slurStart) items.push(`<slur type="start" number="1"/>`);
  if (notation.slurStop) items.push(`<slur type="stop" number="1"/>`);
  if (notation.tupletStart || notation.tupletStop || info.tuplet) items.push(renderTupletNotationXml(info, notation));
  return items.length ? `<notations>${items.join("")}</notations>` : "";
}

function isBeamableEvent(ev) {
  const info = durationInfo(ev || {});
  return !ev?.rest && !ev?.notation?.grace && ["eighth", "16th", "32nd", "64th"].includes(info.type);
}

function beamValueFor(events = [], index = 0) {
  const ev = events[index];
  if (!isBeamableEvent(ev)) return "";
  const prev = events[index - 1];
  const next = events[index + 1];
  const prevOk = isBeamableEvent(prev) && durationInfo(prev).type === durationInfo(ev).type;
  const nextOk = isBeamableEvent(next) && durationInfo(next).type === durationInfo(ev).type;
  if (!prevOk && nextOk) return "begin";
  if (prevOk && nextOk) return "continue";
  if (prevOk && !nextOk) return "end";
  return "";
}

function renderNoteXml(ev, { staff = 1, voice = 1, beamValue = "" } = {}) {
  const info = durationInfo(ev);
  const dots = Array.from({ length: Number(info.dots || 0) }, () => "<dot/>").join("");
  const timeMod = info.tuplet ? `<time-modification><actual-notes>${info.tuplet.actual}</actual-notes><normal-notes>${info.tuplet.normal}</normal-notes></time-modification>` : "";
  const finalBeam = ev.notation?.beam || beamValue;
  const beam = renderBeamsXml(ev, finalBeam);
  const notation = ev.notation || {};
  if (ev.rest) {
    const printAttr = ev.printObject === false ? ' print-object="no"' : '';
    return `<note${printAttr}><rest/><duration>${ev.duration}</duration><voice>${voice}</voice><type>${info.type}</type>${dots}${timeMod}<staff>${staff}</staff></note>`;
  }
  const pitches = ev.pitches || [];
  return pitches.map((pitch, index) => {
    const first = index === 0;
    const tie = `${notation.tieStop ? '<tie type="stop"/>' : ''}${notation.tieStart ? '<tie type="start"/>' : ''}`;
    const lyric = first && notation.lyric ? `<lyric><text>${xmlEscape(notation.lyric)}</text></lyric>` : "";
    const grace = notation.grace ? `<grace slash="yes"/>` : "";
    const durationXml = notation.grace ? "" : `<duration>${ev.duration}</duration>`;
    const stem = staff === 2 ? "<stem>down</stem>" : "<stem>up</stem>";
    return `${first ? `${renderHarmonyXml(notation.chordSymbol)}${renderDirectionXml(notation, { staff })}` : ""}<note>${index > 0 ? "<chord/>" : ""}${grace}${renderPitchXml(pitch)}${durationXml}${tie}<voice>${voice}</voice><type>${info.type}</type>${dots}${timeMod}${renderAccidentalXml(notation)}${stem}${renderNoteheadXml(notation)}${beam}<staff>${staff}</staff>${first ? renderNotationsXml(notation, info) : ""}${lyric}</note>`;
  }).join("\n");
}

function fillEventsToMeasure(events = [], measureTicks = 3840) {
  const out = [];
  let used = 0;
  for (const ev of events.map(normalizeEvent).filter(Boolean)) {
    if (used >= measureTicks) break;
    const duration = Math.min(Number(ev.duration || 0), measureTicks - used);
    if (duration <= 0) continue;
    out.push({ ...ev, duration });
    used += duration;
  }
  if (used < measureTicks) out.push({ id: createEventId("fill_rest"), rest: true, duration: measureTicks - used, durationId: getDurationByTicks(measureTicks - used)?.id || "custom", printObject: false });
  return out;
}


function renderClefXml(clefId, number) {
  const clef = composerClefById(clefId || (number === 2 ? "F4" : "G2"));
  return `<clef number="${number}"><sign>${clef.sign}</sign><line>${clef.line}</line></clef>`;
}

function renderMeasureAttributesXml(state, measure, index) {
  const structure = activeMeasureStructure(state, index);
  const mStruct = measure?.structure || {};
  const needs = index === 0 || mStruct.keyFifths !== undefined || mStruct.timeSignature || mStruct.clef1 || mStruct.clef2;
  if (!needs) return "";
  const ts = getTimeSignature(structure.timeSignature);
  return `
      <attributes>
        ${index === 0 ? `<divisions>${COMPOSER_DIVISIONS}</divisions>` : ""}
        <key><fifths>${Number(structure.keyFifths || 0)}</fifths></key>
        <time><beats>${ts.beats}</beats><beat-type>${ts.beatType}</beat-type></time>
        ${index === 0 ? "<staves>2</staves>" : ""}
        ${renderClefXml(structure.clef1, 1)}
        ${renderClefXml(structure.clef2, 2)}
      </attributes>`;
}

function renderStructureDirectionsXml(structure = {}) {
  const parts = [];
  if (structure.rehearsalMark) parts.push(`<direction placement="above"><direction-type><rehearsal>${xmlEscape(structure.rehearsalMark)}</rehearsal></direction-type></direction>`);
  if (structure.sectionLabel) parts.push(`<direction placement="above"><direction-type><words font-style="italic">${xmlEscape(structure.sectionLabel)}</words></direction-type></direction>`);
  if (structure.segno) parts.push(`<direction placement="above"><direction-type><segno/></direction-type></direction>`);
  if (structure.coda) parts.push(`<direction placement="above"><direction-type><coda/></direction-type></direction>`);
  if (structure.toCoda) parts.push(`<direction placement="above"><direction-type><words font-weight="bold">To Coda</words></direction-type><sound tocoda="coda"/></direction>`);
  if (structure.fine) parts.push(`<direction placement="above"><direction-type><words font-weight="bold">Fine</words></direction-type><sound fine="yes"/></direction>`);
  if (structure.dacapo) parts.push(`<direction placement="above"><direction-type><words font-weight="bold">D.C.</words></direction-type><sound dacapo="yes"/></direction>`);
  if (structure.dalsegno) parts.push(`<direction placement="above"><direction-type><words font-weight="bold">D.S.</words></direction-type><sound dalsegno="segno"/></direction>`);
  for (const d of structure.paletteDirections || []) {
    const staff = Number(d.staff) === 2 ? 2 : 1;
    const placement = d.placement === "below" ? "below" : "above";
    if (d.type === "tempo" || d.tempoText || d.tempoBpm) {
      const bpm = Number(d.tempoBpm || 0);
      const words = d.tempoText || d.value ? `<direction-type><words font-weight="bold">${xmlEscape(d.tempoText || d.value)}</words></direction-type>` : "";
      const metro = bpm > 0 ? `<direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${Math.round(bpm)}</per-minute></metronome></direction-type><sound tempo="${Math.round(bpm)}"/>` : "";
      parts.push(`<direction placement="above">${words}${metro}<staff>${staff}</staff></direction>`);
    } else if (d.type === "pedal") {
      parts.push(`<direction placement="below"><direction-type><pedal type="start" line="yes"/></direction-type><staff>2</staff></direction>`);
    } else if (d.expressionText || d.type === "expression") {
      parts.push(`<direction placement="${placement}"><direction-type><words font-style="italic">${xmlEscape(d.expressionText || d.value || d.label)}</words></direction-type><staff>${staff}</staff></direction>`);
    } else {
      parts.push(`<direction placement="${placement}"><direction-type><words>${xmlEscape(d.value || d.label || d.type)}</words></direction-type><staff>${staff}</staff></direction>`);
    }
  }
  return parts.join("\n");
}

function renderBarlineXml(structure = {}, location = "right") {
  const items = [];
  if (location === "left" && structure.repeatStart) {
    return `<barline location="left"><bar-style>heavy-light</bar-style><repeat direction="forward"/></barline>`;
  }
  if (location !== "right") return "";
  if (structure.endingStart) items.push(`<ending number="${xmlEscape(structure.endingNumber || "1")}" type="start"/>`);
  if (structure.endingStop) items.push(`<ending number="${xmlEscape(structure.endingNumber || "1")}" type="stop"/>`);
  if (structure.endingDiscontinue) items.push(`<ending number="${xmlEscape(structure.endingNumber || "1")}" type="discontinue"/>`);
  if (structure.repeatEnd) items.push(`<bar-style>light-heavy</bar-style><repeat direction="backward"${structure.repeatTimes ? ` times="${Number(structure.repeatTimes)}"` : ""}/>`);
  if (!structure.repeatEnd && structure.barStyle) items.push(`<bar-style>${xmlEscape(structure.barStyle)}</bar-style>`);
  return items.length ? `<barline location="right">${items.join("")}</barline>` : "";
}

export function exportComposerToMusicXml(rawState) {
  const state = normalizeComposerState(rawState);
  const ts = getTimeSignature(state.timeSignature);
  const title = xmlEscape(state.title);
  const composer = xmlEscape(state.composer);
  const tempo = Math.round(Number(state.tempo || 90));
  const layout = normalizeComposerLayout(state.layout);
  const defaultsXml = layoutToMusicXmlDefaults(layout);
  const measures = state.measures.map((measure, index) => {
    const active = activeMeasureStructure(state, index);
    const mts = getTimeSignature(active.timeSignature);
    const rightEvents = fillEventsToMeasure(measure.events[1], mts.measureTicks);
    const leftEvents = fillEventsToMeasure(measure.events[2], mts.measureTicks);
    const systemPrint = shouldStartNewSystem(index, layout) ? `<print new-system="yes"/>` : "";
    const attributes = renderMeasureAttributesXml(state, measure, index);
    const tempoDirection = index === 0 ? `<direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${tempo}</per-minute></metronome></direction-type><sound tempo="${tempo}"/></direction>` : "";
    const structureDirections = renderStructureDirectionsXml(measure.structure || {});
    const leftBarline = renderBarlineXml(measure.structure || {}, "left");
    const rightBarline = renderBarlineXml(measure.structure || {}, "right");
    const rightXml = rightEvents.map((ev, ei) => renderNoteXml(ev, { staff: 1, voice: ev.voice || 1, beamValue: beamValueFor(rightEvents, ei) })).join("\n");
    const leftXml = leftEvents.map((ev, ei) => renderNoteXml(ev, { staff: 2, voice: ev.voice || 2, beamValue: beamValueFor(leftEvents, ei) })).join("\n");
    return `<measure number="${index + 1}">${systemPrint}${leftBarline}${attributes}${tempoDirection}${structureDirections}
      ${rightXml}
      <backup><duration>${mts.measureTicks}</duration></backup>
      ${leftXml}
      ${rightBarline}
    </measure>`;
  }).join("\n");

  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="4.0">
  <work><work-title>${title}</work-title></work>
  ${defaultsXml}
  <identification><creator type="composer">${composer}</creator><encoding><software>Piano Engine Score Studio Pro v167 / MuseScore Roundtrip Compatibility</software></encoding></identification>
  <part-list>
    <score-part id="P1"><part-name>Piano</part-name><score-instrument id="P1-I1"><instrument-name>Piano</instrument-name></score-instrument><midi-instrument id="P1-I1"><midi-channel>1</midi-channel><midi-program>1</midi-program></midi-instrument></score-part>
  </part-list>
  <part id="P1">
    ${measures}
  </part>
</score-partwise>`;
}

export function validateComposerState(state) {
  const safe = normalizeComposerState(state);
  const warnings = [];
  let noteCount = 0;
  safe.measures.forEach((m, idx) => {
    const ts = getTimeSignature(activeMeasureStructure(safe, idx).timeSignature);
    [1, 2].forEach((staff) => {
      const rawUsed = (m.events[staff] || []).reduce((sum, ev) => sum + Math.max(0, ev.notation?.grace ? 0 : Number(ev.duration || 0)), 0);
      if (rawUsed > ts.measureTicks) warnings.push(`Ô ${idx + 1} staff ${staff} vượt nhịp`);
      for (const ev of m.events[staff] || []) if (!ev.rest) noteCount += ev.pitches?.length || 0;
    });
  });
  return { ok: warnings.length === 0, warnings, noteCount, measureCount: safe.measures.length, canRenderBlankStaff: true };
}

export function downloadMusicXml(xml, filename = "composer.musicxml") {
  const blob = new Blob([xml], { type: "application/vnd.recordare.musicxml+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".musicxml") ? filename : `${filename}.musicxml`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
