// src/composer/ComposerSelectionEditCommandEngine.js
// v166 — Selection / Inspector / Edit Command Pro
// One command layer for single selection, marquee multi-select, measure range edits,
// and inspector batch changes. Designed to sit above v152/v157/v165 without
// reintroducing renderer-specific state mutations.

import {
  DURATION_OPTIONS,
  cloneComposerState,
  normalizeComposerState,
  getDuration,
  createEventId
} from "./ComposerEngine.js";
import {
  normalizeSelection,
  SELECTION_OBJECT_TYPES,
  applyInspectorEdit
} from "./ComposerSelectionInspectorEngine.js";
import {
  normalizeMultiSelection,
  isMultiSelection,
  eventSelectionToMulti,
  selectionItemKey
} from "./ComposerMultiSelectionEngine.js";
import { buildScoreLayout } from "./ComposerEngravingEngine.js";

export const SELECTION_EDIT_COMMAND_VERSION = "v166-selection-inspector-edit-command-pro";

const DURATION_MAP = new Map(DURATION_OPTIONS.map((d) => [d.id, d]));

const INSPECTOR_BATCH_FIELDS = Object.freeze([
  "pitch",
  "durationId",
  "voice",
  "staff",
  "notation.accidental",
  "notation.notehead",
  "notation.stemDirection",
  "notation.articulation",
  "notation.dynamic",
  "notation.fingering",
  "notation.lyric",
  "velocity",
  "playbackDurationFactor",
  "visible",
  "printObject",
  "color"
]);

export const EDIT_COMMANDS_V166 = Object.freeze({
  DELETE_TO_REST: "selection.deleteToRest",
  DELETE: "selection.delete",
  TRANSPOSE: "selection.transpose",
  OCTAVE: "selection.octave",
  DURATION: "selection.duration",
  TOGGLE_REST: "selection.toggleRest",
  MOVE_STAFF: "selection.moveStaff",
  SET_VOICE: "selection.setVoice",
  SET_INSPECTOR_FIELD: "selection.setInspectorField",
  COPY_RANGE: "range.copy",
  PASTE_RANGE: "range.paste",
  DELETE_RANGE: "range.delete",
  TRANSPOSE_RANGE: "range.transpose",
  DURATION_RANGE: "range.duration"
});

function clamp(n, min, max, fallback = min) {
  const x = Number(n);
  return Math.max(min, Math.min(max, Number.isFinite(x) ? x : fallback));
}

function clone(obj) { return JSON.parse(JSON.stringify(obj ?? null)); }

function deepGet(obj, path) {
  return String(path || "").split(".").filter(Boolean).reduce((acc, key) => acc?.[key], obj);
}

function deepSetMutable(obj, path, value) {
  const parts = String(path || "").split(".").filter(Boolean);
  if (!parts.length) return;
  let cur = obj;
  for (const key of parts.slice(0, -1)) {
    if (!cur[key] || typeof cur[key] !== "object") cur[key] = {};
    cur = cur[key];
  }
  cur[parts[parts.length - 1]] = value;
}

function normalizeEventItem(raw = {}, state = {}) {
  const s = normalizeSelection(raw);
  const ev = state?.measures?.[s.measureIndex]?.events?.[s.staff]?.[s.eventIndex];
  return {
    kind: "event",
    measureIndex: s.measureIndex,
    staff: s.staff,
    eventIndex: s.eventIndex,
    id: raw.id || ev?.id,
    headIndex: Number.isInteger(raw.headIndex) ? raw.headIndex : null,
    bbox: raw.bbox || null
  };
}

export function normalizeSelectionScope(state = {}, selection = {}, options = {}) {
  if (selection?.type === "range") return buildRangeSelection(state, selection);
  if (isMultiSelection(selection) || selection?.type === "multi-event") return normalizeMultiSelection(selection);
  if (Number.isInteger(selection?.eventIndex)) return eventSelectionToMulti(selection, state);
  if (options.fallbackToMeasure && Number.isInteger(selection?.measureIndex)) {
    return buildRangeSelection(state, {
      type: "range",
      measureStart: selection.measureIndex,
      measureEnd: selection.measureIndex,
      staff: selection.staff || "both"
    });
  }
  return normalizeMultiSelection({ items: [] });
}

export function buildRangeSelection(state = {}, range = {}) {
  const measures = state?.measures || [];
  const start = clamp(range.measureStart ?? range.startMeasure ?? range.measureIndex ?? 0, 0, Math.max(0, measures.length - 1));
  const end = clamp(range.measureEnd ?? range.endMeasure ?? start, 0, Math.max(0, measures.length - 1));
  const staffFilter = range.staff === "both" || range.staff == null ? [1, 2] : [Number(range.staff) === 2 ? 2 : 1];
  const tickStart = Number.isFinite(Number(range.tickStart)) ? Number(range.tickStart) : -Infinity;
  const tickEnd = Number.isFinite(Number(range.tickEnd)) ? Number(range.tickEnd) : Infinity;
  const a = Math.min(start, end);
  const b = Math.max(start, end);
  const items = [];
  for (let m = a; m <= b; m += 1) {
    for (const staff of staffFilter) {
      const events = measures[m]?.events?.[staff] || [];
      events.forEach((ev, eventIndex) => {
        const tick = Number(ev.tick ?? 0);
        if (tick >= tickStart && tick <= tickEnd) {
          items.push({ kind: "event", measureIndex: m, staff, eventIndex, id: ev.id });
        }
      });
    }
  }
  return normalizeMultiSelection({ type: "multi-event", items, anchor: items[0] || null });
}

function sortedMutationItems(selection = {}) {
  return [...(selection.items || [])].sort((a, b) => {
    if (a.measureIndex !== b.measureIndex) return b.measureIndex - a.measureIndex;
    if (a.staff !== b.staff) return b.staff - a.staff;
    return b.eventIndex - a.eventIndex;
  });
}

function getEventByItem(state = {}, item = {}) {
  const events = state?.measures?.[item.measureIndex]?.events?.[item.staff];
  const ev = events?.[item.eventIndex];
  if (!ev) return { events, ev: null };
  if (item.id && ev.id && String(item.id) !== String(ev.id)) return { events, ev: null };
  return { events, ev };
}

function setDuration(ev = {}, durationId = "quarter") {
  const d = getDuration(durationId) || DURATION_MAP.get("quarter");
  ev.durationId = d.id;
  ev.duration = d.ticks;
  ev.dots = d.dots || 0;
  if (d.tuplet) ev.tuplet = { ...d.tuplet };
  else delete ev.tuplet;
}

function eventToRest(ev = {}, fallbackDurationId = "quarter") {
  const durationId = ev.durationId || fallbackDurationId;
  const d = getDuration(durationId);
  return {
    id: ev.id || createEventId("rest"),
    rest: true,
    durationId,
    duration: ev.duration || d.ticks,
    dots: ev.dots || d.dots || 0,
    voice: clamp(ev.voice, 1, 4, 1),
    tick: Number(ev.tick || 0),
    notation: { ...(ev.notation || {}) }
  };
}

function ensureNotePitches(ev = {}, item = {}) {
  if (!Array.isArray(ev.pitches) || !ev.pitches.length) ev.pitches = [item.staff === 2 ? 48 : 60];
  ev.rest = false;
}

function applyFieldToEvent(ev = {}, item = {}, field = "", value) {
  if (field === "pitch") {
    ensureNotePitches(ev, item);
    const idx = item.headIndex == null ? 0 : clamp(item.headIndex, 0, Math.max(0, ev.pitches.length - 1));
    ev.pitches[idx] = clamp(value, 21, 108, ev.pitches[idx] || 60);
    ev.pitches = Array.from(new Set(ev.pitches.map(Number))).sort((a, b) => a - b);
    return "pitch";
  }
  if (field === "durationId") { setDuration(ev, value || "quarter"); return "duration"; }
  if (field === "voice") { ev.voice = clamp(value, 1, 4, 1); return "voice"; }
  if (field === "staff") { return "move-staff"; }
  if (field === "velocity") { ev.velocity = clamp(value, 1, 127, 88); return "velocity"; }
  if (field === "playbackDurationFactor") { ev.playbackDurationFactor = clamp(value, 0.05, 3, 1); return "playback"; }
  if (field === "visible" || field === "printObject") { ev[field] = Boolean(value); return field; }
  if (field === "color") { ev.color = String(value || "").slice(0, 32); return "color"; }
  if (field.startsWith("notation.")) {
    ev.notation = { ...(ev.notation || {}) };
    deepSetMutable(ev, field, value);
    return "notation";
  }
  deepSetMutable(ev, field, value);
  return "custom";
}

export function buildInspectorBatchModel(state = {}, selection = {}) {
  const scope = normalizeSelectionScope(state, selection);
  const items = scope.items || [];
  const values = {};
  const mixed = {};
  for (const field of INSPECTOR_BATCH_FIELDS) {
    const rawValues = [];
    for (const item of items) {
      const ev = getEventByItem(state, item).ev;
      if (!ev) continue;
      if (field === "pitch") rawValues.push((ev.pitches || [])[item.headIndex ?? 0] ?? null);
      else rawValues.push(deepGet(ev, field));
    }
    const unique = Array.from(new Set(rawValues.map((v) => JSON.stringify(v))));
    mixed[field] = unique.length > 1;
    values[field] = unique.length === 1 ? rawValues[0] : "__mixed__";
  }
  return {
    version: SELECTION_EDIT_COMMAND_VERSION,
    selectionType: items.length > 1 ? "multi" : items.length === 1 ? "single" : "empty",
    count: items.length,
    fields: INSPECTOR_BATCH_FIELDS.map((key) => ({ key, value: values[key], mixed: mixed[key] })),
    summary: items.length ? `Inspector v166: ${items.length} đối tượng` : "Inspector v166: chưa chọn đối tượng"
  };
}

export function copySelectionRangePayload(state = {}, selection = {}) {
  const scope = normalizeSelectionScope(state, selection, { fallbackToMeasure: true });
  const grouped = new Map();
  for (const item of scope.items || []) {
    const ev = getEventByItem(state, item).ev;
    if (!ev) continue;
    const key = `${item.measureIndex}:${item.staff}`;
    if (!grouped.has(key)) grouped.set(key, { measureIndex: item.measureIndex, staff: item.staff, events: [] });
    grouped.get(key).events.push(clone(ev));
  }
  return {
    version: SELECTION_EDIT_COMMAND_VERSION,
    type: "selection-range",
    groups: [...grouped.values()],
    count: [...grouped.values()].reduce((sum, g) => sum + g.events.length, 0)
  };
}

function validateAfterEdit(state = {}) {
  try {
    const layout = buildScoreLayout(state);
    return { ok: Array.isArray(layout.systems), systems: layout.systems?.length || 0 };
  } catch (err) {
    return { ok: false, reason: err?.message || String(err) };
  }
}

export function applySelectionEditCommand({ state = {}, selection = {}, command = "", params = {}, clipboard = null } = {}) {
  const before = cloneComposerState(state);
  const next = cloneComposerState(state);
  const scope = normalizeSelectionScope(next, selection, { fallbackToMeasure: command.includes("range") });
  let changed = 0;
  let nextClipboard = clipboard;
  let nextSelection = scope;

  if (command === EDIT_COMMANDS_V166.COPY_RANGE) {
    nextClipboard = copySelectionRangePayload(state, selection);
    return { version: SELECTION_EDIT_COMMAND_VERSION, applied: true, changed: 0, state, selection: scope, clipboard: nextClipboard, operation: command, audit: { copied: nextClipboard.count } };
  }

  if (command === EDIT_COMMANDS_V166.PASTE_RANGE) {
    const payload = params.payload || clipboard;
    const targetMeasure = clamp(params.measureIndex ?? selection.measureIndex ?? 0, 0, Math.max(0, next.measures.length - 1));
    const measureOffset = targetMeasure - Math.min(...(payload?.groups || [{ measureIndex: targetMeasure }]).map((g) => Number(g.measureIndex || 0)));
    for (const group of payload?.groups || []) {
      const mi = clamp(Number(group.measureIndex || 0) + measureOffset, 0, Math.max(0, next.measures.length - 1));
      const staff = Number(group.staff) === 2 ? 2 : 1;
      const events = next.measures[mi].events[staff] || [];
      next.measures[mi].events[staff] = events;
      for (const ev of group.events || []) {
        events.push({ ...clone(ev), id: createEventId(ev.rest ? "rest" : "note") });
        changed += 1;
      }
      events.sort((a, b) => Number(a.tick || 0) - Number(b.tick || 0));
    }
  } else {
    for (const item of sortedMutationItems(scope)) {
      const { events, ev } = getEventByItem(next, item);
      if (!events || !ev) continue;

      if (command === EDIT_COMMANDS_V166.DELETE) {
        events.splice(item.eventIndex, 1); changed += 1; continue;
      }
      if (command === EDIT_COMMANDS_V166.DELETE_TO_REST) {
        events[item.eventIndex] = eventToRest(ev); changed += 1; continue;
      }
      if (command === EDIT_COMMANDS_V166.TRANSPOSE || command === EDIT_COMMANDS_V166.OCTAVE || command === EDIT_COMMANDS_V166.TRANSPOSE_RANGE) {
        if (!ev.rest) {
          const steps = command === EDIT_COMMANDS_V166.OCTAVE ? 12 * Math.sign(Number(params.direction || params.steps || 1)) : Number(params.steps || 0);
          ev.pitches = (ev.pitches || []).map((p) => clamp(Number(p) + steps, 21, 108, p));
          changed += 1;
        }
        continue;
      }
      if (command === EDIT_COMMANDS_V166.DURATION || command === EDIT_COMMANDS_V166.DURATION_RANGE) {
        setDuration(ev, params.durationId || "quarter"); changed += 1; continue;
      }
      if (command === EDIT_COMMANDS_V166.TOGGLE_REST) {
        if (ev.rest) ensureNotePitches(ev, item);
        else events[item.eventIndex] = eventToRest(ev);
        changed += 1; continue;
      }
      if (command === EDIT_COMMANDS_V166.MOVE_STAFF) {
        const targetStaff = Number(params.staff) === 2 ? 2 : 1;
        if (targetStaff !== item.staff) {
          const moved = clone(ev);
          events.splice(item.eventIndex, 1);
          const target = next.measures[item.measureIndex].events[targetStaff] || [];
          next.measures[item.measureIndex].events[targetStaff] = target;
          target.push(moved);
          target.sort((a, b) => Number(a.tick || 0) - Number(b.tick || 0));
          changed += 1;
        }
        continue;
      }
      if (command === EDIT_COMMANDS_V166.SET_VOICE) { ev.voice = clamp(params.voice, 1, 4, 1); changed += 1; continue; }
      if (command === EDIT_COMMANDS_V166.SET_INSPECTOR_FIELD) {
        const field = params.field || params.key;
        if (field === "staff") {
          const targetStaff = Number(params.value) === 2 ? 2 : 1;
          if (targetStaff !== item.staff) {
            const moved = clone(ev);
            events.splice(item.eventIndex, 1);
            const target = next.measures[item.measureIndex].events[targetStaff] || [];
            next.measures[item.measureIndex].events[targetStaff] = target;
            target.push(moved);
            target.sort((a, b) => Number(a.tick || 0) - Number(b.tick || 0));
            changed += 1;
          }
        } else {
          applyFieldToEvent(ev, item, field, params.value);
          changed += 1;
        }
      }
    }
  }

  const clean = normalizeComposerState(next);
  const validation = validateAfterEdit(clean);
  if (!validation.ok) {
    return { version: SELECTION_EDIT_COMMAND_VERSION, applied: false, changed: 0, state: before, selection: scope, clipboard, operation: command, reason: validation.reason, validation };
  }
  return {
    version: SELECTION_EDIT_COMMAND_VERSION,
    applied: changed > 0,
    changed,
    state: clean,
    selection: changed > 0 ? normalizeMultiSelection({ items: [] }) : scope,
    clipboard: nextClipboard,
    operation: command,
    validation,
    audit: buildInspectorBatchModel(clean, scope)
  };
}

export function applySingleInspectorEditCompat(state = {}, selection = {}, key = "", value) {
  const scope = normalizeSelectionScope(state, selection);
  if ((scope.items || []).length > 1) {
    return applySelectionEditCommand({ state, selection: scope, command: EDIT_COMMANDS_V166.SET_INSPECTOR_FIELD, params: { field: key, value } });
  }
  return applyInspectorEdit(state, normalizeSelection(selection), key, value);
}

export function selectionEditCommandSummary(result = {}) {
  if (!result.applied) return `v166: không áp dụng (${result.reason || "không đổi"})`;
  if (result.operation === EDIT_COMMANDS_V166.COPY_RANGE) return `v166: copy ${result.audit?.copied || 0} đối tượng`;
  return `v166: ${result.operation || "edit"} · ${result.changed || 0} đối tượng`;
}
