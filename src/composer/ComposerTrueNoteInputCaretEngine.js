// src/composer/ComposerTrueNoteInputCaretEngine.js
// v158 — True Note Input Caret Pro.
// Computes a deterministic note-entry caret so palette click, keyboard note input
// and direct staff entry share the same visible rhythmic slot.

import { durationTicksFor, normalizeDurationId } from "./ComposerDurationRenderingEngine.js";
import { measureTicksForState, normalizeNoteInputCursor } from "./ComposerNoteInputWorkflow.js";

export const COMPOSER_TRUE_NOTE_INPUT_CARET_VERSION = "v158-true-note-input-caret-pro";

export function buildTrueNoteInputCaret(state = {}, selection = {}, selectedEvent = null, options = {}) {
  const measureIndex = Math.max(0, Number(selection?.measureIndex || 0));
  const staff = Number(selection?.staff) === 2 ? 2 : 1;
  const events = state?.measures?.[measureIndex]?.events?.[staff] || [];
  const durationId = normalizeDurationId(options.durationId || selectedEvent?.durationId || selection?.durationId || "quarter");
  let tick = Number.isFinite(options.tick) ? Number(options.tick) : null;
  if (tick == null && Number.isInteger(selection?.eventIndex) && events[selection.eventIndex]) {
    const ev = events[selection.eventIndex];
    tick = Number(ev.tick || 0) + (options.afterSelected ? durationTicksFor(ev.durationId || durationId) : 0);
  }
  if (tick == null) {
    tick = events.reduce((max, ev) => Math.max(max, Number(ev.tick || 0) + durationTicksFor(ev.durationId || durationId)), 0);
  }
  const measureTicks = measureTicksForState(state, measureIndex);
  const cursor = normalizeNoteInputCursor({ measureIndex, staff, tick: Math.min(measureTicks, Math.max(0, tick)), durationId, voice: selection?.voice || 1, pitch: selectedEvent?.pitches?.[0] || (staff === 2 ? 48 : 60) });
  return {
    version: COMPOSER_TRUE_NOTE_INPUT_CARET_VERSION,
    active: true,
    cursor,
    measureIndex,
    staff,
    tick: cursor.tick,
    durationId,
    beatRatio: measureTicks ? cursor.tick / measureTicks : 0,
    measureTicks,
    label: `Caret ô ${measureIndex + 1}, ${staff === 2 ? "bass" : "treble"}, tick ${Math.round(cursor.tick)}`
  };
}

export function caretXInMeasure(caret = {}, measureX = 0, measureWidth = 1) {
  const ratio = Math.max(0, Math.min(1, Number(caret.beatRatio || 0)));
  return Number(measureX || 0) + ratio * Math.max(1, Number(measureWidth || 1));
}

export function advanceTrueNoteInputCaretAfterInsert(state = {}, caret = {}, durationId = null) {
  const dur = normalizeDurationId(durationId || caret.durationId || "quarter");
  const measureTicks = measureTicksForState(state, caret.measureIndex || 0);
  const nextTick = Math.min(measureTicks, Number(caret.tick || 0) + durationTicksFor(dur));
  return buildTrueNoteInputCaret(state, { measureIndex: caret.measureIndex || 0, staff: caret.staff || 1, eventIndex: null, voice: caret.cursor?.voice || 1, durationId: dur }, null, { tick: nextTick, durationId: dur });
}

export function auditTrueNoteInputCaret(caret = {}) {
  const ok = caret.version === COMPOSER_TRUE_NOTE_INPUT_CARET_VERSION && Number.isFinite(caret.tick) && caret.cursor && caret.active;
  return { ok, version: COMPOSER_TRUE_NOTE_INPUT_CARET_VERSION, tick: caret.tick, measureIndex: caret.measureIndex, staff: caret.staff };
}
