// src/composer/ComposerScoreModelEditing.js
// v137 — Real ScoreModel Editing Migration
// ScoreModel-first editing helpers. Commands should mutate the normalized ScoreModel,
// then convert back to legacy-compatible state for the existing UI renderer.

import {
  createChord,
  createMeasureSegment,
  createNote,
  createRest,
  durationTicks,
  ensureScoreModel,
  normalizeScoreModel,
  scoreModelToLegacyComposerState,
  validateScoreModel
} from "./ComposerScoreModel.js";
import { getDuration } from "./ComposerEngine.js";
import { mergeMeasureLineObjects } from "./ComposerLineEditingEngine.js";

export const COMPOSER_SCOREMODEL_EDITING_VERSION = "v137-real-scoremodel-editing-migration";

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
