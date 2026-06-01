// src/composer/ComposerTrueNoteInputWorkflowPro.js
// v165 — True Note Input Workflow Pro
// A deterministic note-entry command layer for MuseScore-like step input:
// duration-first entry, replace rest -> note, chord stacking, caret advance,
// keyboard navigation and delete-to-rest semantics.

import {
  createEmptyMeasure,
  createEventId,
  ensureMeasure,
  getDuration,
  midiToLabel,
  normalizeComposerState
} from "./ComposerEngine.js";
import {
  durationTicksFor,
  normalizeDurationId
} from "./ComposerDurationRenderingEngine.js";
import {
  advanceCursorAfterIntent,
  cursorFromStaffPointer,
  measureTicksForState,
  normalizeNoteInputCursor,
  resolveNoteInputIntent
} from "./ComposerNoteInputWorkflow.js";

export const TRUE_NOTE_INPUT_WORKFLOW_PRO_VERSION = "v165-true-note-input-workflow-pro";

export const TRUE_NOTE_INPUT_ACTIONS = Object.freeze({
  SET_CARET: "SetCaret",
  SET_DURATION: "SetDuration",
  INSERT_NOTE: "InsertNote",
  INSERT_REST: "InsertRest",
  ADD_CHORD_PITCH: "AddChordPitch",
  DELETE_TO_REST: "DeleteToRest",
  MOVE_LEFT: "MoveLeft",
  MOVE_RIGHT: "MoveRight",
  MOVE_UP: "MoveUp",
  MOVE_DOWN: "MoveDown"
});

export const COMPUTER_KEY_TO_DURATION = Object.freeze({
  "1": "sixty-fourth",
  "2": "thirty-second",
  "3": "sixteenth",
  "4": "eighth",
  "5": "quarter",
  "6": "half",
  "7": "whole"
});

export const LETTER_TO_REFERENCE_MIDI = Object.freeze({ C: 60, D: 62, E: 64, F: 65, G: 67, A: 69, B: 71 });

function clamp(n, min, max, fallback = min) {
  const v = Number(n);
  return Math.max(min, Math.min(max, Number.isFinite(v) ? v : fallback));
}

function clone(obj) {
  return JSON.parse(JSON.stringify(obj || {}));
}

function staffEvents(state = {}, measureIndex = 0, staff = 1) {
  const s = Number(staff) === 2 ? 2 : 1;
  return state?.measures?.[measureIndex]?.events?.[s] || [];
}

function eventDurationTicks(ev = {}, fallback = "quarter") {
  return Math.max(1, Number(ev.duration || durationTicksFor(ev.durationId || fallback)));
}

function eventStartTick(ev = {}, fallbackTick = 0) {
  return Math.max(0, Number.isFinite(ev.tick) ? Number(ev.tick) : Number(fallbackTick || 0));
}

function eventEndTick(ev = {}, fallbackTick = 0) {
  return eventStartTick(ev, fallbackTick) + eventDurationTicks(ev);
}

function sortEventsByTick(list = []) {
  return [...list].sort((a, b) => {
    const at = eventStartTick(a, 0);
    const bt = eventStartTick(b, 0);
    if (at !== bt) return at - bt;
    return String(a.id || "").localeCompare(String(b.id || ""));
  });
}

function ensureStateMeasure(state = {}, measureIndex = 0) {
  const mi = Math.max(0, Number(measureIndex || 0));
  const next = ensureMeasure(state, mi);
  while ((next.measures || []).length <= mi) next.measures.push(createEmptyMeasure(next.measures.length + 1, next.timeSignature));
  if (!next.measures[mi].events) next.measures[mi].events = { 1: [], 2: [] };
  if (!Array.isArray(next.measures[mi].events[1])) next.measures[mi].events[1] = [];
  if (!Array.isArray(next.measures[mi].events[2])) next.measures[mi].events[2] = [];
  return next;
}

function indexAtOrAfterTick(list = [], tick = 0) {
  const idx = list.findIndex((ev) => eventStartTick(ev, 0) >= tick);
  return idx < 0 ? list.length : idx;
}

function findEventAtTick(list = [], tick = 0, tolerance = 2) {
  return list.findIndex((ev) => Math.abs(eventStartTick(ev, 0) - Number(tick || 0)) <= tolerance);
}

function nearestReferencePitchForLetter(letter = "C", staff = 1, currentMidi = null) {
  const upper = String(letter || "C").toUpperCase();
  const base = LETTER_TO_REFERENCE_MIDI[upper] ?? 60;
  const anchor = Number.isFinite(currentMidi) ? Number(currentMidi) : (Number(staff) === 2 ? 48 : 60);
  let best = base;
  let bestDist = Infinity;
  for (let octaveShift = -4; octaveShift <= 4; octaveShift++) {
    const midi = base + octaveShift * 12;
    const dist = Math.abs(midi - anchor);
    if (midi >= 21 && midi <= 108 && dist < bestDist) {
      best = midi;
      bestDist = dist;
    }
  }
  return best;
}

export function normalizeTrueNoteInputSession(session = {}, state = {}) {
  const selection = session.selection || {};
  const rawCursor = session.cursor || {};
  const cursor = normalizeNoteInputCursor({
    measureIndex: session.measureIndex ?? rawCursor.measureIndex ?? selection.measureIndex ?? 0,
    staff: session.staff ?? rawCursor.staff ?? selection.staff ?? 1,
    voice: session.voice ?? rawCursor.voice ?? selection.voice ?? 1,
    eventIndex: Number.isInteger(session.eventIndex) ? session.eventIndex : (Number.isInteger(rawCursor.eventIndex) ? rawCursor.eventIndex : (Number.isInteger(selection.eventIndex) ? selection.eventIndex : null)),
    tick: Number.isFinite(session.tick) ? session.tick : (Number.isFinite(rawCursor.tick) ? rawCursor.tick : null),
    durationId: session.durationId || rawCursor.durationId || selection.durationId || "quarter",
    pitch: session.pitch || rawCursor.pitch || (Number(session.staff || rawCursor.staff || selection.staff) === 2 ? 48 : 60),
    insertMode: session.insertMode || rawCursor.insertMode || "step"
  });
  const measureTicks = measureTicksForState(state, cursor.measureIndex);
  return {
    version: TRUE_NOTE_INPUT_WORKFLOW_PRO_VERSION,
    active: session.active !== false,
    durationId: normalizeDurationId(session.durationId || cursor.durationId || "quarter"),
    chordMode: Boolean(session.chordMode),
    replaceRest: session.replaceRest !== false,
    autoAdvance: session.autoAdvance !== false,
    cursor: { ...cursor, tick: clamp(cursor.tick ?? 0, 0, measureTicks, 0) },
    measureTicks
  };
}

export function createTrueNoteInputSession(state = {}, selection = {}, options = {}) {
  const events = staffEvents(state, selection.measureIndex || 0, selection.staff || 1);
  let tick = Number.isFinite(options.tick) ? Number(options.tick) : null;
  if (tick == null && Number.isInteger(selection.eventIndex) && events[selection.eventIndex]) {
    tick = eventStartTick(events[selection.eventIndex], 0);
  }
  if (tick == null) {
    tick = events.reduce((max, ev) => Math.max(max, eventEndTick(ev, 0)), 0);
  }
  return normalizeTrueNoteInputSession({
    ...options,
    selection,
    measureIndex: selection.measureIndex || 0,
    staff: selection.staff || 1,
    eventIndex: selection.eventIndex,
    tick,
    pitch: options.pitch || (events[selection.eventIndex]?.pitches?.[0]) || (Number(selection.staff) === 2 ? 48 : 60)
  }, state);
}

export function sessionFromStaffPointer(state = {}, pointer = {}, options = {}) {
  const cursor = cursorFromStaffPointer(state, {
    measureIndex: pointer.measureIndex || 0,
    staff: pointer.staff || 1,
    eventIndex: pointer.eventIndex ?? null,
    beatRatio: pointer.beatRatio || 0,
    pitch: pointer.pitch || (Number(pointer.staff) === 2 ? 48 : 60),
    durationId: options.durationId || pointer.durationId || "quarter",
    voice: options.voice || pointer.voice || 1
  });
  return normalizeTrueNoteInputSession({ ...options, ...cursor }, state);
}

export function buildStepInputIntent(state = {}, session = {}, options = {}) {
  const safe = normalizeTrueNoteInputSession(session, state);
  const cursor = { ...safe.cursor, durationId: normalizeDurationId(options.durationId || safe.durationId), pitch: options.pitch ?? safe.cursor.pitch };
  return resolveNoteInputIntent(state, {
    cursor,
    pitch: options.pitch ?? cursor.pitch,
    durationId: cursor.durationId,
    rest: Boolean(options.rest),
    replace: Boolean(options.replace),
    source: options.source || "v165-step-input"
  });
}

export function applyStepInputCommand(state = {}, session = {}, command = {}) {
  const safe = normalizeTrueNoteInputSession(session, state);
  const action = command.action || TRUE_NOTE_INPUT_ACTIONS.INSERT_NOTE;
  const durationId = normalizeDurationId(command.durationId || safe.durationId || "quarter");
  const rest = action === TRUE_NOTE_INPUT_ACTIONS.INSERT_REST || command.rest === true;
  const pitch = clamp(command.pitch ?? safe.cursor.pitch, 21, 108, safe.cursor.staff === 2 ? 48 : 60);
  const intent = buildStepInputIntent(state, safe, { pitch, durationId, rest, source: command.source || action });
  let next = ensureStateMeasure(state, intent.measureIndex);
  const s = Number(intent.staff) === 2 ? 2 : 1;
  const mi = Math.max(0, Number(intent.measureIndex || 0));
  const list = sortEventsByTick(next.measures[mi].events[s] || []);
  const tick = clamp(intent.tick, 0, measureTicksForState(next, mi), 0);
  const duration = Math.max(1, Math.min(durationTicksFor(durationId), measureTicksForState(next, mi) - tick || durationTicksFor(durationId)));
  const voice = clamp(intent.voice || safe.cursor.voice || (s === 2 ? 2 : 1), 1, 4, s === 2 ? 2 : 1);
  const sameTickIndex = findEventAtTick(list, tick);
  const targetAtTick = sameTickIndex >= 0 ? list[sameTickIndex] : null;
  let insertedIndex = sameTickIndex;

  if (action === TRUE_NOTE_INPUT_ACTIONS.ADD_CHORD_PITCH || command.chordMode || safe.chordMode) {
    if (targetAtTick && !targetAtTick.rest) {
      const pitches = Array.from(new Set([...(targetAtTick.pitches || []), pitch])).sort((a, b) => a - b);
      list[sameTickIndex] = { ...targetAtTick, pitches, rest: false, duration, durationId, voice };
    } else {
      insertedIndex = sameTickIndex >= 0 ? sameTickIndex : indexAtOrAfterTick(list, tick);
      list.splice(insertedIndex, sameTickIndex >= 0 ? 1 : 0, {
        id: createEventId("chord"), rest: false, pitches: [pitch], duration, durationId, voice, tick, velocity: Number(command.velocity || 88), notation: { ...(command.notation || {}) }
      });
    }
  } else if (safe.replaceRest && targetAtTick?.rest) {
    list[sameTickIndex] = rest
      ? { ...targetAtTick, rest: true, duration, durationId, voice, tick, notation: { ...(targetAtTick.notation || {}), ...(command.notation || {}) } }
      : { id: targetAtTick.id || createEventId("note"), rest: false, pitches: [pitch], duration, durationId, voice, tick, velocity: Number(command.velocity || 88), notation: { ...(targetAtTick.notation || {}), ...(command.notation || {}) } };
  } else {
    insertedIndex = Number.isInteger(command.insertIndex) ? clamp(command.insertIndex, 0, list.length, list.length) : indexAtOrAfterTick(list, tick);
    list.splice(insertedIndex, 0, rest
      ? { id: createEventId("rest"), rest: true, duration, durationId, voice, tick, notation: { ...(command.notation || {}) } }
      : { id: createEventId("note"), rest: false, pitches: [pitch], duration, durationId, voice, tick, velocity: Number(command.velocity || 88), notation: { ...(command.notation || {}) } });
  }

  next.measures[mi].events[s] = sortEventsByTick(list);
  const normalized = normalizeComposerState(next);
  const finalList = normalized.measures?.[mi]?.events?.[s] || [];
  const finalIndex = Math.max(0, Math.min(finalList.length - 1, findEventAtTick(finalList, tick) >= 0 ? findEventAtTick(finalList, tick) : insertedIndex));
  const nextCursor = safe.autoAdvance
    ? advanceCursorAfterIntent(normalized, { ...intent, measureIndex: mi, staff: s, tick, durationId, insertIndex: finalIndex })
    : normalizeNoteInputCursor({ ...safe.cursor, measureIndex: mi, staff: s, tick, durationId, pitch });
  return {
    ok: true,
    version: TRUE_NOTE_INPUT_WORKFLOW_PRO_VERSION,
    state: normalized,
    intent,
    session: normalizeTrueNoteInputSession({ ...safe, durationId, cursor: nextCursor }, normalized),
    selection: { type: "event", measureIndex: mi, staff: s, eventIndex: finalIndex, voice },
    event: finalList[finalIndex],
    status: `${rest ? "Đã nhập dấu nghỉ" : (action === TRUE_NOTE_INPUT_ACTIONS.ADD_CHORD_PITCH || command.chordMode || safe.chordMode ? "Đã nhập hợp âm" : "Đã nhập nốt")} ${durationId} tại ô ${mi + 1}, tick ${Math.round(tick)}${!rest ? ` · ${midiToLabel(pitch)}` : ""}`
  };
}

export function deleteSelectionToRest(state = {}, selection = {}, options = {}) {
  const mi = Math.max(0, Number(selection.measureIndex || 0));
  const s = Number(selection.staff) === 2 ? 2 : 1;
  const idx = Number(selection.eventIndex);
  if (!Number.isInteger(idx)) return { ok: false, state, selection, status: "Không có nốt để xóa" };
  const next = ensureStateMeasure(state, mi);
  const list = [...(next.measures[mi].events[s] || [])];
  const ev = list[idx];
  if (!ev) return { ok: false, state, selection, status: "Không tìm thấy nốt" };
  const rest = { id: createEventId("rest"), rest: true, duration: eventDurationTicks(ev), durationId: ev.durationId || "quarter", voice: ev.voice || (s === 2 ? 2 : 1), tick: eventStartTick(ev, 0), notation: { ...(options.keepNotation ? ev.notation || {} : {}) } };
  list[idx] = rest;
  next.measures[mi].events[s] = sortEventsByTick(list);
  const normalized = normalizeComposerState(next);
  return { ok: true, version: TRUE_NOTE_INPUT_WORKFLOW_PRO_VERSION, state: normalized, selection: { ...selection, eventIndex: idx }, event: normalized.measures[mi].events[s][idx], status: "Đã xóa nốt và trả về dấu nghỉ cùng trường độ" };
}

export function moveStepInputCursor(state = {}, session = {}, direction = 1) {
  const safe = normalizeTrueNoteInputSession(session, state);
  const mi = safe.cursor.measureIndex;
  const s = safe.cursor.staff;
  const list = sortEventsByTick(staffEvents(state, mi, s));
  const currentTick = Number(safe.cursor.tick || 0);
  const starts = Array.from(new Set([0, ...list.map((ev) => eventStartTick(ev, 0)), measureTicksForState(state, mi)])).sort((a, b) => a - b);
  let nextTick = currentTick;
  if (direction < 0) {
    nextTick = [...starts].reverse().find((t) => t < currentTick - 1) ?? 0;
  } else {
    nextTick = starts.find((t) => t > currentTick + 1) ?? measureTicksForState(state, mi);
  }
  const eventIndex = findEventAtTick(list, nextTick);
  return normalizeTrueNoteInputSession({ ...safe, tick: nextTick, eventIndex: eventIndex >= 0 ? eventIndex : null }, state);
}

export function keyboardLetterToInputPitch(letter = "C", session = {}, state = {}) {
  const safe = normalizeTrueNoteInputSession(session, state);
  return nearestReferencePitchForLetter(letter, safe.cursor.staff, safe.cursor.pitch);
}

export function auditTrueNoteInputWorkflowPro(state = {}, session = {}) {
  const safe = normalizeTrueNoteInputSession(session, state);
  const issues = [];
  if (safe.version !== TRUE_NOTE_INPUT_WORKFLOW_PRO_VERSION) issues.push("version");
  if (!Number.isFinite(safe.cursor.tick)) issues.push("cursor.tick");
  if (!normalizeDurationId(safe.durationId)) issues.push("durationId");
  const rests = (state.measures || []).flatMap((m) => [ ...(m.events?.[1] || []), ...(m.events?.[2] || []) ]).filter((ev) => ev.rest);
  const notes = (state.measures || []).flatMap((m) => [ ...(m.events?.[1] || []), ...(m.events?.[2] || []) ]).filter((ev) => !ev.rest);
  return { ok: issues.length === 0, version: TRUE_NOTE_INPUT_WORKFLOW_PRO_VERSION, issues, cursor: safe.cursor, notes: notes.length, rests: rests.length };
}
