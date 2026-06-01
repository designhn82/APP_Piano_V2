// src/composer/ComposerSelectionInspectorEngine.js
// v152 — Real Selection / Inspector Editing Pro
// Centralized object selection + inspector editing engine.

import { getDuration } from "./ComposerEngine.js";

export const COMPOSER_SELECTION_INSPECTOR_VERSION = "v152-real-selection-inspector-editing-pro";

export const SELECTION_OBJECT_TYPES = Object.freeze({
  EVENT: "event",
  NOTEHEAD: "notehead",
  DIRECTION: "direction",
  LINE: "lineObject",
  MEASURE: "measure",
  STAFF: "staff"
});

export function normalizeSelection(selection = {}) {
  const type = selection.type || (Number.isInteger(selection.eventIndex) ? SELECTION_OBJECT_TYPES.EVENT : SELECTION_OBJECT_TYPES.MEASURE);
  return {
    type,
    measureIndex: Math.max(0, Number(selection.measureIndex || 0)),
    staff: Number(selection.staff) === 2 ? 2 : 1,
    voice: Math.max(1, Math.min(4, Number(selection.voice || 1))),
    eventIndex: Number.isInteger(selection.eventIndex) ? Math.max(0, selection.eventIndex) : null,
    headIndex: Number.isInteger(selection.headIndex) ? Math.max(0, selection.headIndex) : null,
    directionIndex: Number.isInteger(selection.directionIndex) ? Math.max(0, selection.directionIndex) : null,
    lineIndex: Number.isInteger(selection.lineIndex) ? Math.max(0, selection.lineIndex) : null,
    id: selection.id || null
  };
}

export function getSelectedMeasure(state = {}, selection = {}) {
  const s = normalizeSelection(selection);
  return state?.measures?.[s.measureIndex] || null;
}

export function getSelectedEvent(state = {}, selection = {}) {
  const s = normalizeSelection(selection);
  if (s.eventIndex == null) return null;
  return state?.measures?.[s.measureIndex]?.events?.[s.staff]?.[s.eventIndex] || null;
}

export function getSelectedDirection(state = {}, selection = {}) {
  const s = normalizeSelection(selection);
  if (s.directionIndex == null) return null;
  return state?.measures?.[s.measureIndex]?.structure?.paletteDirections?.[s.directionIndex] || null;
}

export function getSelectedLineObject(layoutMeasure = {}, selection = {}) {
  const s = normalizeSelection(selection);
  if (s.lineIndex == null) return null;
  return layoutMeasure?.lineObjects?.[s.lineIndex] || null;
}

function deepGet(obj, path) {
  return String(path || "").split(".").filter(Boolean).reduce((acc, key) => acc?.[key], obj);
}

function deepSet(obj, path, value) {
  const parts = String(path || "").split(".").filter(Boolean);
  if (!parts.length) return obj;
  const next = Array.isArray(obj) ? [...obj] : { ...(obj || {}) };
  let cur = next;
  parts.slice(0, -1).forEach((key) => {
    cur[key] = Array.isArray(cur[key]) ? [...cur[key]] : { ...(cur[key] || {}) };
    cur = cur[key];
  });
  cur[parts[parts.length - 1]] = value;
  return next;
}

export const INSPECTOR_FIELD_CATALOG = Object.freeze([
  { key: "pitch", label: "Pitch", type: "midi", target: "event", appliesTo: ["event","notehead"] },
  { key: "durationId", label: "Duration", type: "duration", target: "event", appliesTo: ["event"] },
  { key: "voice", label: "Voice", type: "number", min: 1, max: 4, target: "event", appliesTo: ["event"] },
  { key: "staff", label: "Staff", type: "staff", target: "event", appliesTo: ["event"] },
  { key: "notation.accidental", label: "Accidental", type: "select", target: "notation", appliesTo: ["event","notehead"], options: ["auto","sharp","flat","natural","double-sharp","double-flat","courtesy-natural"] },
  { key: "notation.notehead", label: "Notehead", type: "select", target: "notation", appliesTo: ["event","notehead"], options: ["normal","cross","diamond","triangle","slash","ghost"] },
  { key: "notation.stemDirection", label: "Stem direction", type: "select", target: "notation", appliesTo: ["event"], options: ["auto","up","down","none"] },
  { key: "notation.articulation", label: "Articulation", type: "text", target: "notation", appliesTo: ["event"] },
  { key: "notation.dynamic", label: "Dynamic", type: "text", target: "notation", appliesTo: ["event"] },
  { key: "notation.fingering", label: "Fingering", type: "text", target: "notation", appliesTo: ["event","notehead"] },
  { key: "notation.lyric", label: "Lyric", type: "text", target: "notation", appliesTo: ["event"] },
  { key: "velocity", label: "Velocity", type: "number", min: 1, max: 127, target: "playback", appliesTo: ["event"] },
  { key: "playbackDurationFactor", label: "Playback duration", type: "number", min: 0.05, max: 3, target: "playback", appliesTo: ["event"] },
  { key: "visible", label: "Visible", type: "boolean", target: "layout", appliesTo: ["event","direction","lineObject"] },
  { key: "xOffset", label: "X offset", type: "number", target: "layout", appliesTo: ["event","direction","lineObject"] },
  { key: "yOffset", label: "Y offset", type: "number", target: "layout", appliesTo: ["event","direction","lineObject"] },
  { key: "color", label: "Color", type: "color", target: "layout", appliesTo: ["event","direction","lineObject"] },
  { key: "printObject", label: "Print/export", type: "boolean", target: "layout", appliesTo: ["event","direction","lineObject"] },
  { key: "structure.timeSignature", label: "Time signature", type: "text", target: "measure", appliesTo: ["measure"] },
  { key: "structure.keyFifths", label: "Key fifths", type: "number", target: "measure", appliesTo: ["measure"] },
  { key: "structure.barStyle", label: "Barline", type: "text", target: "measure", appliesTo: ["measure"] }
]);

export function inspectorFieldsForSelection(state = {}, selection = {}) {
  const s = normalizeSelection(selection);
  const applies = s.type;
  return INSPECTOR_FIELD_CATALOG.filter((field) => field.appliesTo.includes(applies) || (applies === SELECTION_OBJECT_TYPES.NOTEHEAD && field.appliesTo.includes("event"))).map((field) => ({
    ...field,
    value: inspectorValue(state, s, field.key)
  }));
}

export function inspectorValue(state = {}, selection = {}, key = "") {
  const s = normalizeSelection(selection);
  if (s.type === SELECTION_OBJECT_TYPES.MEASURE) return deepGet(getSelectedMeasure(state, s), key);
  if (s.type === SELECTION_OBJECT_TYPES.EVENT || s.type === SELECTION_OBJECT_TYPES.NOTEHEAD) {
    const ev = getSelectedEvent(state, s);
    if (!ev) return undefined;
    if (key === "pitch") return ev.pitches?.[s.headIndex ?? 0] ?? ev.pitch ?? null;
    return deepGet(ev, key);
  }
  if (s.type === SELECTION_OBJECT_TYPES.DIRECTION) return deepGet(getSelectedDirection(state, s), key);
  return undefined;
}

function patchEvent(event = {}, selection = {}, key = "", value) {
  if (key === "pitch") {
    const pitches = [...(event.pitches || [event.pitch || 60])];
    const idx = selection.headIndex ?? 0;
    pitches[idx] = Math.max(21, Math.min(108, Number(value)));
    return { ...event, pitches };
  }
  if (key === "durationId") {
    const dur = getDuration(value);
    return { ...event, durationId: dur.id, duration: dur.ticks };
  }
  if (key === "staff") return { ...event, __moveToStaff: Number(value) === 2 ? 2 : 1 };
  if (key === "voice") return { ...event, voice: Math.max(1, Math.min(4, Number(value || 1))) };
  return deepSet(event, key, value);
}

export function applyInspectorEdit(state = {}, selection = {}, key = "", value) {
  const s = normalizeSelection(selection);
  const next = {
    ...state,
    measures: (state.measures || []).map((m) => ({
      ...m,
      events: { 1: [...(m.events?.[1] || [])], 2: [...(m.events?.[2] || [])] },
      structure: { ...(m.structure || {}) }
    }))
  };
  const measure = next.measures[s.measureIndex];
  if (!measure) return { state, selection: s, applied: false, reason: "Measure not found" };

  if (s.type === SELECTION_OBJECT_TYPES.MEASURE) {
    next.measures[s.measureIndex] = deepSet(measure, key, value);
    return { state: next, selection: s, applied: true, operation: "EditMeasure" };
  }

  if (s.type === SELECTION_OBJECT_TYPES.EVENT || s.type === SELECTION_OBJECT_TYPES.NOTEHEAD) {
    const list = measure.events[s.staff] || [];
    if (s.eventIndex == null || !list[s.eventIndex]) return { state, selection: s, applied: false, reason: "Event not found" };
    const patched = patchEvent(list[s.eventIndex], s, key, value);
    if (patched.__moveToStaff && patched.__moveToStaff !== s.staff) {
      const clean = { ...patched };
      delete clean.__moveToStaff;
      list.splice(s.eventIndex, 1);
      measure.events[patched.__moveToStaff] = [...(measure.events[patched.__moveToStaff] || []), clean].sort((a, b) => Number(a.tick || 0) - Number(b.tick || 0));
      return { state: next, selection: { ...s, staff: patched.__moveToStaff, eventIndex: measure.events[patched.__moveToStaff].indexOf(clean) }, applied: true, operation: "MoveEventStaff" };
    }
    list[s.eventIndex] = patched;
    return { state: next, selection: s, applied: true, operation: "EditEvent" };
  }

  if (s.type === SELECTION_OBJECT_TYPES.DIRECTION) {
    const dirs = [...(measure.structure.paletteDirections || [])];
    if (s.directionIndex == null || !dirs[s.directionIndex]) return { state, selection: s, applied: false, reason: "Direction not found" };
    dirs[s.directionIndex] = deepSet(dirs[s.directionIndex], key, value);
    measure.structure.paletteDirections = dirs;
    return { state: next, selection: s, applied: true, operation: "EditDirection" };
  }

  return { state, selection: s, applied: false, reason: `Unsupported selection type ${s.type}` };
}

export function selectionSummary(state = {}, selection = {}) {
  const s = normalizeSelection(selection);
  if (s.type === SELECTION_OBJECT_TYPES.EVENT || s.type === SELECTION_OBJECT_TYPES.NOTEHEAD) {
    const ev = getSelectedEvent(state, s);
    if (!ev) return "Không có nốt";
    const kind = ev.rest ? "Rest" : (ev.pitches || []).length > 1 ? "Chord" : "Note";
    return `${kind} · ô ${s.measureIndex + 1} · tay ${s.staff === 2 ? "trái" : "phải"} · ${ev.durationId || "quarter"}`;
  }
  if (s.type === SELECTION_OBJECT_TYPES.MEASURE) return `Measure ${s.measureIndex + 1}`;
  if (s.type === SELECTION_OBJECT_TYPES.DIRECTION) return `Direction · ô ${s.measureIndex + 1}`;
  return s.type;
}

export function buildSelectionFromNotationEvent({ measureIndex = 0, staff = 1, eventIndex = 0, headIndex = null, id = null } = {}) {
  return normalizeSelection({ type: headIndex == null ? SELECTION_OBJECT_TYPES.EVENT : SELECTION_OBJECT_TYPES.NOTEHEAD, measureIndex, staff, eventIndex, headIndex, id });
}
