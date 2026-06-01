// src/composer/ComposerMeasureEditor.js
// Composer Visual Measure Editor v47: deterministic measure/event editing helpers.
// These helpers never touch playback/practice state. They only transform ComposerState.

import {
  cloneComposerState,
  createEmptyMeasure,
  createEventId,
  getDuration,
  midiToLabel,
  normalizeComposerState
} from "./ComposerEngine.js";

export const COMPOSER_VISUAL_EDITOR_VERSION = 47;

export function createComposerSelection(overrides = {}) {
  return {
    measureIndex: 0,
    staff: 1,
    eventIndex: null,
    ...overrides
  };
}

export function sanitizeComposerSelection(state, selection = {}) {
  const measureCount = Math.max(1, state?.measures?.length || 1);
  const measureIndex = Math.max(0, Math.min(measureCount - 1, Number(selection.measureIndex || 0)));
  const staff = Number(selection.staff) === 2 ? 2 : 1;
  const events = state?.measures?.[measureIndex]?.events?.[staff] || [];
  const eventIndex = Number.isInteger(selection.eventIndex) && selection.eventIndex >= 0 && selection.eventIndex < events.length ? selection.eventIndex : null;
  return { measureIndex, staff, eventIndex };
}

export function selectedComposerEvent(state, selection = {}) {
  const sel = sanitizeComposerSelection(state, selection);
  if (sel.eventIndex == null) return null;
  return state?.measures?.[sel.measureIndex]?.events?.[sel.staff]?.[sel.eventIndex] || null;
}

export function replaceComposerEvent(state, selection = {}, patch = {}) {
  const next = cloneComposerState(state);
  const sel = sanitizeComposerSelection(next, selection);
  if (sel.eventIndex == null) return normalizeComposerState(next);
  const events = next.measures[sel.measureIndex].events[sel.staff] || [];
  const ev = events[sel.eventIndex];
  if (!ev) return normalizeComposerState(next);
  events[sel.eventIndex] = { ...ev, ...patch, notation: { ...(ev.notation || {}), ...(patch.notation || {}) } };
  return normalizeComposerState(next);
}

export function deleteSelectedComposerEvent(state, selection = {}) {
  const next = cloneComposerState(state);
  const sel = sanitizeComposerSelection(next, selection);
  if (sel.eventIndex == null) return normalizeComposerState(next);
  next.measures[sel.measureIndex].events[sel.staff].splice(sel.eventIndex, 1);
  return normalizeComposerState(next);
}

export function moveSelectedComposerEvent(state, selection = {}, direction = 1) {
  const next = cloneComposerState(state);
  const sel = sanitizeComposerSelection(next, selection);
  if (sel.eventIndex == null) return { state: normalizeComposerState(next), selection: sel };
  const events = next.measures[sel.measureIndex].events[sel.staff];
  const to = Math.max(0, Math.min(events.length - 1, sel.eventIndex + Number(direction || 0)));
  if (to === sel.eventIndex) return { state: normalizeComposerState(next), selection: sel };
  const [ev] = events.splice(sel.eventIndex, 1);
  events.splice(to, 0, ev);
  return { state: normalizeComposerState(next), selection: { ...sel, eventIndex: to } };
}


export function setSelectedComposerEventPrimaryPitch(state, selection = {}, midi = 60) {
  const ev = selectedComposerEvent(state, selection);
  if (!ev || ev.rest) return state;
  const target = Math.max(1, Math.min(127, Number(midi || 60)));
  const source = Number(ev.pitches?.[0] || target);
  const delta = target - source;
  const pitches = (ev.pitches || [source]).map((p) => Math.max(1, Math.min(127, Number(p) + delta)));
  return replaceComposerEvent(state, selection, { pitches });
}

export function transposeSelectedComposerEvent(state, selection = {}, semitones = 0) {
  const ev = selectedComposerEvent(state, selection);
  if (!ev || ev.rest) return state;
  const pitches = (ev.pitches || []).map((p) => Math.max(1, Math.min(127, Number(p) + Number(semitones || 0))));
  return replaceComposerEvent(state, selection, { pitches });
}

export function changeSelectedDuration(state, selection = {}, durationId = "quarter") {
  const d = getDuration(durationId);
  return replaceComposerEvent(state, selection, { durationId: d.id, duration: d.ticks });
}

export function duplicateMeasure(state, measureIndex = 0) {
  const next = cloneComposerState(state);
  const idx = Math.max(0, Math.min(next.measures.length - 1, Number(measureIndex || 0)));
  const source = JSON.parse(JSON.stringify(next.measures[idx] || createEmptyMeasure(idx + 1, next.timeSignature)));
  source.events = {
    1: (source.events?.[1] || []).map((ev) => ({ ...ev, id: createEventId(ev.rest ? "rest" : "note") })),
    2: (source.events?.[2] || []).map((ev) => ({ ...ev, id: createEventId(ev.rest ? "rest" : "note") }))
  };
  next.measures.splice(idx + 1, 0, source);
  return renumberAndNormalize(next);
}

export function insertMeasureAt(state, measureIndex = 0, position = "after") {
  const next = cloneComposerState(state);
  const idx = Math.max(0, Math.min(next.measures.length - 1, Number(measureIndex || 0)));
  const insertAt = position === "before" ? idx : idx + 1;
  next.measures.splice(insertAt, 0, createEmptyMeasure(insertAt + 1, next.timeSignature));
  return renumberAndNormalize(next);
}

export function deleteMeasureAt(state, measureIndex = 0) {
  const next = cloneComposerState(state);
  if (next.measures.length <= 1) return normalizeComposerState(next);
  const idx = Math.max(0, Math.min(next.measures.length - 1, Number(measureIndex || 0)));
  next.measures.splice(idx, 1);
  return renumberAndNormalize(next);
}

export function clearMeasure(state, measureIndex = 0, staff = "both") {
  const next = cloneComposerState(state);
  const idx = Math.max(0, Math.min(next.measures.length - 1, Number(measureIndex || 0)));
  if (staff === 1 || staff === "1") next.measures[idx].events[1] = [];
  else if (staff === 2 || staff === "2") next.measures[idx].events[2] = [];
  else next.measures[idx].events = { 1: [], 2: [] };
  return normalizeComposerState(next);
}

export function copyMeasurePayload(state, measureIndex = 0) {
  const idx = Math.max(0, Math.min((state?.measures?.length || 1) - 1, Number(measureIndex || 0)));
  const m = state?.measures?.[idx] || createEmptyMeasure(idx + 1, state?.timeSignature || "4/4");
  return {
    version: COMPOSER_VISUAL_EDITOR_VERSION,
    copiedAt: new Date().toISOString(),
    timeSignature: state?.timeSignature || "4/4",
    events: JSON.parse(JSON.stringify(m.events || { 1: [], 2: [] }))
  };
}

export function pasteMeasurePayload(state, measureIndex = 0, payload) {
  if (!payload?.events) return normalizeComposerState(state);
  const next = cloneComposerState(state);
  const idx = Math.max(0, Math.min(next.measures.length - 1, Number(measureIndex || 0)));
  next.measures[idx].events = {
    1: (payload.events[1] || []).map((ev) => ({ ...ev, id: createEventId(ev.rest ? "rest" : "note") })),
    2: (payload.events[2] || []).map((ev) => ({ ...ev, id: createEventId(ev.rest ? "rest" : "note") }))
  };
  return normalizeComposerState(next);
}

function renumberAndNormalize(state) {
  const next = cloneComposerState(state);
  next.measures = next.measures.map((m, i) => ({ ...m, number: i + 1 }));
  return normalizeComposerState(next);
}

export function describeSelection(state, selection = {}) {
  const sel = sanitizeComposerSelection(state, selection);
  const ev = selectedComposerEvent(state, sel);
  if (!ev) return `Ô ${sel.measureIndex + 1} · ${sel.staff === 1 ? "tay phải" : "tay trái"}`;
  if (ev.rest) return `Ô ${sel.measureIndex + 1} · ${sel.staff === 1 ? "tay phải" : "tay trái"} · nghỉ ${ev.duration}`;
  return `Ô ${sel.measureIndex + 1} · ${sel.staff === 1 ? "tay phải" : "tay trái"} · ${(ev.pitches || []).map(midiToLabel).join("+")}`;
}
