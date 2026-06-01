// src/composer/ComposerNoteInputWorkflow.js
// v149 — MuseScore-like Note Input Workflow
// A deterministic note-entry cursor/intent layer. It keeps staff clicks, keyboard entry,
// palette entry, rest insertion and auto-advance consistent instead of letting each UI path
// guess eventIndex/tick independently.

import {
  durationTicksFor,
  fitDurationToRemaining,
  normalizeDurationId
} from "./ComposerDurationRenderingEngine.js";

export const COMPOSER_NOTE_INPUT_WORKFLOW_VERSION = "v149-musescore-like-note-input-workflow";

export const NOTE_INPUT_KEY_DURATION_MAP = Object.freeze({
  "1": "sixty-fourth",
  "2": "thirty-second",
  "3": "sixteenth",
  "4": "eighth",
  "5": "quarter",
  "6": "half",
  "7": "whole"
});

export const NOTE_INPUT_LETTERS = Object.freeze(["A", "B", "C", "D", "E", "F", "G"]);

export function normalizeNoteInputCursor(cursor = {}) {
  return {
    measureIndex: Math.max(0, Number(cursor.measureIndex || 0)),
    staff: Number(cursor.staff) === 2 ? 2 : 1,
    voice: Math.max(1, Math.min(4, Number(cursor.voice || 1))),
    eventIndex: Number.isInteger(cursor.eventIndex) ? Math.max(0, cursor.eventIndex) : null,
    tick: Number.isFinite(cursor.tick) ? Math.max(0, Number(cursor.tick)) : null,
    durationId: normalizeDurationId(cursor.durationId || "quarter"),
    insertMode: cursor.insertMode || "step",
    pitch: Number.isFinite(cursor.pitch) ? Math.max(21, Math.min(108, Number(cursor.pitch))) : (Number(cursor.staff) === 2 ? 48 : 60)
  };
}

export function eventsForCursor(state = {}, cursor = {}) {
  const c = normalizeNoteInputCursor(cursor);
  return state?.measures?.[c.measureIndex]?.events?.[c.staff] || [];
}

export function measureTicksForState(state = {}, measureIndex = 0) {
  const ts = String(state?.measures?.[measureIndex]?.structure?.timeSignature || state?.timeSignature || "4/4");
  const [n, d] = ts.split("/").map((v) => Number(v));
  if (Number.isFinite(n) && Number.isFinite(d) && d > 0) return Math.round(n * (3840 / d));
  return 3840;
}

export function eventEndTick(ev = {}) {
  return Number(ev.tick || 0) + Math.max(1, Number(ev.duration || durationTicksFor(ev.durationId || "quarter")));
}

export function nextTickForCursor(state = {}, cursor = {}) {
  const c = normalizeNoteInputCursor(cursor);
  const events = eventsForCursor(state, c);
  if (Number.isFinite(c.tick)) return c.tick;
  if (Number.isInteger(c.eventIndex) && events[c.eventIndex]) return eventEndTick(events[c.eventIndex]);
  return events.reduce((max, ev) => Math.max(max, eventEndTick(ev)), 0);
}

export function cursorFromStaffPointer(state = {}, {
  measureIndex = 0,
  staff = 1,
  eventIndex = null,
  beatRatio = 0,
  pitch = 60,
  durationId = "quarter",
  voice = 1
} = {}) {
  const mi = Math.max(0, Number(measureIndex || 0));
  const ticks = measureTicksForState(state, mi);
  const quant = durationTicksFor(durationId || "quarter");
  const rawTick = Math.max(0, Math.min(1, Number(beatRatio || 0))) * ticks;
  const tick = Math.max(0, Math.min(ticks, Math.round(rawTick / Math.max(1, quant)) * quant));
  return normalizeNoteInputCursor({ measureIndex: mi, staff, voice, eventIndex, tick, pitch, durationId });
}

export function resolveNoteInputIntent(state = {}, {
  cursor = {},
  pitch = null,
  durationId = null,
  rest = false,
  replace = false,
  source = "unknown"
} = {}) {
  const c = normalizeNoteInputCursor({ ...cursor, durationId: durationId || cursor.durationId || "quarter", pitch: pitch ?? cursor.pitch });
  const measureTicks = measureTicksForState(state, c.measureIndex);
  const events = eventsForCursor(state, c);
  const preferredDuration = normalizeDurationId(durationId || c.durationId || "quarter");
  const requestedTicks = durationTicksFor(preferredDuration);
  const tick = Number.isFinite(c.tick) ? c.tick : nextTickForCursor(state, c);
  const remaining = Math.max(0, measureTicks - tick);
  let targetMeasureIndex = c.measureIndex;
  let finalTick = tick;
  let finalDurationId = preferredDuration;
  let autoAdvancedMeasure = false;
  let durationFitted = false;

  if (!replace && requestedTicks > remaining) {
    const fit = fitDurationToRemaining(preferredDuration, remaining);
    if (fit) {
      finalDurationId = fit;
      durationFitted = fit !== preferredDuration;
    } else {
      targetMeasureIndex = Math.min((state.measures?.length || 1) - 1, c.measureIndex + 1);
      finalTick = 0;
      autoAdvancedMeasure = targetMeasureIndex !== c.measureIndex;
    }
  }

  const insertIndex = replace && Number.isInteger(c.eventIndex)
    ? c.eventIndex
    : events.findIndex((ev) => Number(ev.tick || 0) >= finalTick);

  return {
    type: rest ? "insert-rest" : "insert-note",
    source,
    cursor: c,
    measureIndex: targetMeasureIndex,
    staff: c.staff,
    voice: c.voice,
    eventIndex: replace ? c.eventIndex : null,
    insertIndex: insertIndex < 0 ? null : insertIndex,
    tick: finalTick,
    pitch: Math.max(21, Math.min(108, Number(pitch ?? c.pitch))),
    durationId: finalDurationId,
    rest: Boolean(rest),
    replace: Boolean(replace),
    autoAdvancedMeasure,
    durationFitted,
    remainingTicks: remaining,
    requestedTicks,
    measureTicks
  };
}

export function advanceCursorAfterIntent(state = {}, intent = {}) {
  const ticks = measureTicksForState(state, intent.measureIndex);
  const nextTick = Number(intent.tick || 0) + durationTicksFor(intent.durationId || "quarter");
  if (nextTick >= ticks && intent.measureIndex + 1 < (state.measures?.length || 1)) {
    return normalizeNoteInputCursor({
      ...intent,
      measureIndex: intent.measureIndex + 1,
      tick: 0,
      eventIndex: null,
      durationId: intent.durationId
    });
  }
  return normalizeNoteInputCursor({
    ...intent,
    tick: Math.min(ticks, nextTick),
    eventIndex: Number.isInteger(intent.insertIndex) ? intent.insertIndex + 1 : null,
    durationId: intent.durationId
  });
}

export function describeNoteInputIntent(intent = {}) {
  const action = intent.rest ? "nghỉ" : "nốt";
  const flags = [];
  if (intent.autoAdvancedMeasure) flags.push("tự sang ô kế tiếp");
  if (intent.durationFitted) flags.push("fit trường độ");
  return `Nhập ${action} ${intent.durationId || "quarter"} tại ô ${(intent.measureIndex || 0) + 1}, tick ${Math.round(intent.tick || 0)}${flags.length ? ` · ${flags.join(" · ")}` : ""}`;
}
