// src/composer/ComposerMeasureEditingEngine.js
// v153 — Measure Editing + Context Menu Pro
// MuseScore-like editing commands around real selection: measure insert/delete/duplicate,
// event copy/paste/delete, transpose, duration/staff/voice changes, toggle rest/note.

import { getDuration } from "./ComposerEngine.js";
import {
  SELECTION_OBJECT_TYPES,
  normalizeSelection,
  getSelectedEvent,
  applyInspectorEdit
} from "./ComposerSelectionInspectorEngine.js";

export const COMPOSER_MEASURE_EDITING_VERSION = "v153-measure-editing-context-menu-pro";

function clone(obj) {
  return JSON.parse(JSON.stringify(obj ?? null));
}

function createEmptyMeasureLike(template = {}, index = 0) {
  return {
    id: `measure-${Date.now().toString(36)}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    events: { 1: [], 2: [] },
    structure: {
      ...(template.structure || {}),
      paletteDirections: []
    }
  };
}

function normalizeMeasures(state = {}) {
  return (state.measures || []).map((m) => ({
    ...clone(m),
    events: { 1: [...(m.events?.[1] || [])].map(clone), 2: [...(m.events?.[2] || [])].map(clone) },
    structure: { ...(m.structure || {}) }
  }));
}

export const CONTEXT_ACTIONS = Object.freeze({
  CUT: "cut",
  COPY: "copy",
  PASTE: "paste",
  DELETE: "delete",
  DUPLICATE: "duplicate",
  INSERT_MEASURE_BEFORE: "insert-measure-before",
  INSERT_MEASURE_AFTER: "insert-measure-after",
  DELETE_MEASURE: "delete-measure",
  DUPLICATE_MEASURE: "duplicate-measure",
  TRANSPOSE_UP: "transpose-up",
  TRANSPOSE_DOWN: "transpose-down",
  OCTAVE_UP: "octave-up",
  OCTAVE_DOWN: "octave-down",
  TOGGLE_REST: "toggle-rest",
  DURATION_EIGHTH: "duration-eighth",
  DURATION_QUARTER: "duration-quarter",
  DURATION_HALF: "duration-half",
  MOVE_TO_TREBLE: "move-to-treble",
  MOVE_TO_BASS: "move-to-bass",
  VOICE_1: "voice-1",
  VOICE_2: "voice-2"
});

export function contextActionsForSelection(state = {}, selection = {}, clipboard = null) {
  const s = normalizeSelection(selection);
  const actions = [];
  if (s.type === SELECTION_OBJECT_TYPES.EVENT || s.eventIndex != null) {
    actions.push(
      CONTEXT_ACTIONS.CUT,
      CONTEXT_ACTIONS.COPY,
      CONTEXT_ACTIONS.DELETE,
      CONTEXT_ACTIONS.DUPLICATE,
      CONTEXT_ACTIONS.TRANSPOSE_UP,
      CONTEXT_ACTIONS.TRANSPOSE_DOWN,
      CONTEXT_ACTIONS.OCTAVE_UP,
      CONTEXT_ACTIONS.OCTAVE_DOWN,
      CONTEXT_ACTIONS.TOGGLE_REST,
      CONTEXT_ACTIONS.DURATION_EIGHTH,
      CONTEXT_ACTIONS.DURATION_QUARTER,
      CONTEXT_ACTIONS.DURATION_HALF,
      CONTEXT_ACTIONS.MOVE_TO_TREBLE,
      CONTEXT_ACTIONS.MOVE_TO_BASS,
      CONTEXT_ACTIONS.VOICE_1,
      CONTEXT_ACTIONS.VOICE_2
    );
  }
  actions.push(
    CONTEXT_ACTIONS.INSERT_MEASURE_BEFORE,
    CONTEXT_ACTIONS.INSERT_MEASURE_AFTER,
    CONTEXT_ACTIONS.DUPLICATE_MEASURE,
    CONTEXT_ACTIONS.DELETE_MEASURE
  );
  if (clipboard?.type === "event" || clipboard?.type === "measure") actions.push(CONTEXT_ACTIONS.PASTE);
  return actions;
}

export function buildContextMenuModel(state = {}, selection = {}, clipboard = null) {
  const s = normalizeSelection(selection);
  const actions = contextActionsForSelection(state, s, clipboard);
  const labels = {
    [CONTEXT_ACTIONS.CUT]: "Cắt",
    [CONTEXT_ACTIONS.COPY]: "Sao chép",
    [CONTEXT_ACTIONS.PASTE]: "Dán",
    [CONTEXT_ACTIONS.DELETE]: "Xóa",
    [CONTEXT_ACTIONS.DUPLICATE]: "Nhân đôi",
    [CONTEXT_ACTIONS.INSERT_MEASURE_BEFORE]: "Chèn ô trước",
    [CONTEXT_ACTIONS.INSERT_MEASURE_AFTER]: "Chèn ô sau",
    [CONTEXT_ACTIONS.DELETE_MEASURE]: "Xóa ô nhịp",
    [CONTEXT_ACTIONS.DUPLICATE_MEASURE]: "Nhân đôi ô nhịp",
    [CONTEXT_ACTIONS.TRANSPOSE_UP]: "Tăng 1 bán cung",
    [CONTEXT_ACTIONS.TRANSPOSE_DOWN]: "Giảm 1 bán cung",
    [CONTEXT_ACTIONS.OCTAVE_UP]: "Tăng 1 quãng 8",
    [CONTEXT_ACTIONS.OCTAVE_DOWN]: "Giảm 1 quãng 8",
    [CONTEXT_ACTIONS.TOGGLE_REST]: "Đổi nốt/nghỉ",
    [CONTEXT_ACTIONS.DURATION_EIGHTH]: "Đổi thành móc đơn",
    [CONTEXT_ACTIONS.DURATION_QUARTER]: "Đổi thành nốt đen",
    [CONTEXT_ACTIONS.DURATION_HALF]: "Đổi thành nốt trắng",
    [CONTEXT_ACTIONS.MOVE_TO_TREBLE]: "Chuyển tay phải",
    [CONTEXT_ACTIONS.MOVE_TO_BASS]: "Chuyển tay trái",
    [CONTEXT_ACTIONS.VOICE_1]: "Voice 1",
    [CONTEXT_ACTIONS.VOICE_2]: "Voice 2"
  };
  return {
    version: COMPOSER_MEASURE_EDITING_VERSION,
    selection: s,
    groups: [
      actions.filter((a) => [CONTEXT_ACTIONS.CUT, CONTEXT_ACTIONS.COPY, CONTEXT_ACTIONS.PASTE, CONTEXT_ACTIONS.DELETE, CONTEXT_ACTIONS.DUPLICATE].includes(a)),
      actions.filter((a) => [CONTEXT_ACTIONS.TRANSPOSE_UP, CONTEXT_ACTIONS.TRANSPOSE_DOWN, CONTEXT_ACTIONS.OCTAVE_UP, CONTEXT_ACTIONS.OCTAVE_DOWN].includes(a)),
      actions.filter((a) => [CONTEXT_ACTIONS.DURATION_EIGHTH, CONTEXT_ACTIONS.DURATION_QUARTER, CONTEXT_ACTIONS.DURATION_HALF, CONTEXT_ACTIONS.TOGGLE_REST].includes(a)),
      actions.filter((a) => [CONTEXT_ACTIONS.MOVE_TO_TREBLE, CONTEXT_ACTIONS.MOVE_TO_BASS, CONTEXT_ACTIONS.VOICE_1, CONTEXT_ACTIONS.VOICE_2].includes(a)),
      actions.filter((a) => [CONTEXT_ACTIONS.INSERT_MEASURE_BEFORE, CONTEXT_ACTIONS.INSERT_MEASURE_AFTER, CONTEXT_ACTIONS.DUPLICATE_MEASURE, CONTEXT_ACTIONS.DELETE_MEASURE].includes(a))
    ].filter((g) => g.length),
    items: actions.map((action) => ({ action, label: labels[action] || action }))
  };
}

function patchEventAt(state, selection, patcher) {
  const s = normalizeSelection(selection);
  const measures = normalizeMeasures(state);
  const measure = measures[s.measureIndex];
  const list = measure?.events?.[s.staff] || [];
  if (!measure || s.eventIndex == null || !list[s.eventIndex]) return { state, selection: s, applied: false, reason: "Event not found" };
  list[s.eventIndex] = patcher(clone(list[s.eventIndex]));
  return { state: { ...state, measures }, selection: s, applied: true };
}

export function applyMeasureEditingAction(state = {}, selection = {}, action = "", clipboard = null) {
  const s = normalizeSelection(selection);
  const measures = normalizeMeasures(state);
  const measure = measures[s.measureIndex];
  let nextClipboard = clipboard || null;

  if (action === CONTEXT_ACTIONS.COPY || action === CONTEXT_ACTIONS.CUT) {
    const ev = getSelectedEvent({ ...state, measures }, s);
    if (ev) nextClipboard = { type: "event", event: clone(ev), source: s };
    else if (measure) nextClipboard = { type: "measure", measure: clone(measure), source: s };
    if (action === CONTEXT_ACTIONS.COPY) return { state, selection: s, clipboard: nextClipboard, applied: true, operation: "Copy" };
  }

  if (action === CONTEXT_ACTIONS.DELETE || action === CONTEXT_ACTIONS.CUT) {
    if (s.eventIndex != null && measure?.events?.[s.staff]?.[s.eventIndex]) {
      measure.events[s.staff].splice(s.eventIndex, 1);
      return { state: { ...state, measures }, selection: { ...s, eventIndex: null }, clipboard: nextClipboard, applied: true, operation: action === CONTEXT_ACTIONS.CUT ? "CutEvent" : "DeleteEvent" };
    }
  }

  if (action === CONTEXT_ACTIONS.PASTE) {
    if (clipboard?.type === "event" && measure) {
      const ev = { ...clone(clipboard.event), id: `event-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}` };
      const staff = s.staff || clipboard.source?.staff || 1;
      const list = measure.events[staff] || [];
      const index = s.eventIndex == null ? list.length : Math.min(list.length, s.eventIndex + 1);
      list.splice(index, 0, ev);
      measure.events[staff] = list.sort((a, b) => Number(a.tick || 0) - Number(b.tick || 0));
      return { state: { ...state, measures }, selection: { ...s, staff, eventIndex: measure.events[staff].indexOf(ev) }, clipboard, applied: true, operation: "PasteEvent" };
    }
    if (clipboard?.type === "measure") {
      measures.splice(s.measureIndex + 1, 0, clone(clipboard.measure));
      return { state: { ...state, measures }, selection: { ...s, measureIndex: s.measureIndex + 1, eventIndex: null }, clipboard, applied: true, operation: "PasteMeasure" };
    }
  }

  if (action === CONTEXT_ACTIONS.DUPLICATE && s.eventIndex != null && measure?.events?.[s.staff]?.[s.eventIndex]) {
    const ev = { ...clone(measure.events[s.staff][s.eventIndex]), id: `event-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}` };
    measure.events[s.staff].splice(s.eventIndex + 1, 0, ev);
    return { state: { ...state, measures }, selection: { ...s, eventIndex: s.eventIndex + 1 }, clipboard, applied: true, operation: "DuplicateEvent" };
  }

  if (action === CONTEXT_ACTIONS.INSERT_MEASURE_BEFORE || action === CONTEXT_ACTIONS.INSERT_MEASURE_AFTER) {
    const idx = action === CONTEXT_ACTIONS.INSERT_MEASURE_BEFORE ? s.measureIndex : s.measureIndex + 1;
    measures.splice(idx, 0, createEmptyMeasureLike(measure, idx));
    return { state: { ...state, measures }, selection: { ...s, measureIndex: idx, eventIndex: null }, clipboard, applied: true, operation: "InsertMeasure" };
  }

  if (action === CONTEXT_ACTIONS.DELETE_MEASURE) {
    if (measures.length <= 1) return { state, selection: s, clipboard, applied: false, reason: "Cannot delete last measure" };
    measures.splice(s.measureIndex, 1);
    return { state: { ...state, measures }, selection: { ...s, measureIndex: Math.max(0, Math.min(measures.length - 1, s.measureIndex)), eventIndex: null }, clipboard, applied: true, operation: "DeleteMeasure" };
  }

  if (action === CONTEXT_ACTIONS.DUPLICATE_MEASURE && measure) {
    measures.splice(s.measureIndex + 1, 0, clone(measure));
    return { state: { ...state, measures }, selection: { ...s, measureIndex: s.measureIndex + 1, eventIndex: null }, clipboard, applied: true, operation: "DuplicateMeasure" };
  }

  const transposeMap = {
    [CONTEXT_ACTIONS.TRANSPOSE_UP]: 1,
    [CONTEXT_ACTIONS.TRANSPOSE_DOWN]: -1,
    [CONTEXT_ACTIONS.OCTAVE_UP]: 12,
    [CONTEXT_ACTIONS.OCTAVE_DOWN]: -12
  };
  if (transposeMap[action]) {
    return patchEventAt(state, s, (ev) => ev.rest ? ev : { ...ev, pitches: (ev.pitches || []).map((p) => Math.max(21, Math.min(108, Number(p) + transposeMap[action]))) });
  }

  if (action === CONTEXT_ACTIONS.TOGGLE_REST) {
    return patchEventAt(state, s, (ev) => ({ ...ev, rest: !ev.rest, pitches: ev.rest ? [s.staff === 2 ? 48 : 60] : ev.pitches }));
  }

  const durationMap = {
    [CONTEXT_ACTIONS.DURATION_EIGHTH]: "eighth",
    [CONTEXT_ACTIONS.DURATION_QUARTER]: "quarter",
    [CONTEXT_ACTIONS.DURATION_HALF]: "half"
  };
  if (durationMap[action]) {
    const dur = getDuration(durationMap[action]);
    return patchEventAt(state, s, (ev) => ({ ...ev, durationId: dur.id, duration: dur.ticks }));
  }

  if (action === CONTEXT_ACTIONS.MOVE_TO_TREBLE) return applyInspectorEdit(state, s, "staff", 1);
  if (action === CONTEXT_ACTIONS.MOVE_TO_BASS) return applyInspectorEdit(state, s, "staff", 2);
  if (action === CONTEXT_ACTIONS.VOICE_1) return applyInspectorEdit(state, s, "voice", 1);
  if (action === CONTEXT_ACTIONS.VOICE_2) return applyInspectorEdit(state, s, "voice", 2);

  return { state, selection: s, clipboard, applied: false, reason: `Unsupported action ${action}` };
}

export function contextActionStatus(result = {}, action = "") {
  if (!result.applied) return result.reason || `Không áp dụng được ${action}`;
  return `${result.operation || action} OK`;
}
