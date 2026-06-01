// src/composer/ComposerTrueNoteEntryKeyboardWorkflow.js
// v176.4 — True Note Entry Caret + Keyboard Workflow
// Keyboard/caret adapter that sits above v165 true-note-input and v176.3 pointer resolver.
// It makes the caret the center of note entry: duration keys choose input length,
// A-G enter notes, Shift+A-G adds chord tones, R enters rest, arrows move the caret.

import {
  COMPUTER_KEY_TO_DURATION,
  TRUE_NOTE_INPUT_ACTIONS,
  applyStepInputCommand,
  keyboardLetterToInputPitch,
  moveStepInputCursor,
  normalizeTrueNoteInputSession
} from "./ComposerTrueNoteInputWorkflowPro.js";
import { normalizeDurationId } from "./ComposerDurationRenderingEngine.js";
import { measureTicksForState } from "./ComposerNoteInputWorkflow.js";

export const TRUE_NOTE_ENTRY_KEYBOARD_WORKFLOW_VERSION = "v176.4-true-note-entry-caret-keyboard-workflow-pro";

function clamp(n, min, max, fallback = min) {
  const v = Number(n);
  return Math.max(min, Math.min(max, Number.isFinite(v) ? v : fallback));
}

export function createKeyboardCaretSession(state = {}, selection = {}, options = {}) {
  const measureIndex = clamp(options.measureIndex ?? selection.measureIndex ?? 0, 0, Math.max(0, (state.measures?.length || 1) - 1), 0);
  const staff = Number(options.staff ?? selection.staff ?? 1) === 2 ? 2 : 1;
  const events = state.measures?.[measureIndex]?.events?.[staff] || [];
  const ev = Number.isInteger(options.eventIndex ?? selection.eventIndex) ? events[options.eventIndex ?? selection.eventIndex] : null;
  const tick = Number.isFinite(options.tick) ? options.tick : (Number.isFinite(ev?.tick) ? ev.tick : 0);
  return normalizeTrueNoteInputSession({
    active: true,
    measureIndex,
    staff,
    voice: options.voice || selection.voice || (staff === 2 ? 2 : 1),
    eventIndex: Number.isInteger(options.eventIndex ?? selection.eventIndex) ? options.eventIndex ?? selection.eventIndex : null,
    tick: clamp(tick, 0, measureTicksForState(state, measureIndex), 0),
    durationId: normalizeDurationId(options.durationId || selection.durationId || ev?.durationId || "quarter"),
    pitch: options.pitch || ev?.pitches?.[0] || (staff === 2 ? 48 : 60),
    chordMode: Boolean(options.chordMode),
    replaceRest: true,
    autoAdvance: true
  }, state);
}

export function classifyKeyboardNoteEntryEvent(eventLike = {}) {
  const key = String(eventLike.key || "");
  if (eventLike.ctrlKey || eventLike.metaKey || eventLike.altKey) return null;
  if (COMPUTER_KEY_TO_DURATION[key]) return { type: "set-duration", durationId: COMPUTER_KEY_TO_DURATION[key] };
  if (/^[a-gA-G]$/.test(key)) return { type: eventLike.shiftKey ? "add-chord-pitch" : "insert-note", letter: key.toUpperCase(), chordMode: Boolean(eventLike.shiftKey) };
  if (key.toLowerCase() === "r") return { type: "insert-rest" };
  if (key === "ArrowLeft") return { type: "move-caret", direction: -1 };
  if (key === "ArrowRight") return { type: "move-caret", direction: 1 };
  if (key === "ArrowUp") return { type: "transpose-caret", semitones: eventLike.shiftKey ? 12 : 1 };
  if (key === "ArrowDown") return { type: "transpose-caret", semitones: eventLike.shiftKey ? -12 : -1 };
  if (key === "Backspace" || key === "Delete") return { type: "delete-to-rest" };
  return null;
}

export function applyKeyboardNoteEntryAction(state = {}, session = {}, keyboardAction = {}, options = {}) {
  const safe = normalizeTrueNoteInputSession(session, state);
  if (!keyboardAction) return { ok: false, state, session: safe, status: "Không có phím nhập nốt" };
  if (keyboardAction.type === "set-duration") {
    const durationId = normalizeDurationId(keyboardAction.durationId || safe.durationId);
    return {
      ok: true,
      version: TRUE_NOTE_ENTRY_KEYBOARD_WORKFLOW_VERSION,
      state,
      session: normalizeTrueNoteInputSession({ ...safe, durationId, cursor: { ...safe.cursor, durationId } }, state),
      status: `Caret v176.4: chọn trường độ ${durationId}`
    };
  }
  if (keyboardAction.type === "move-caret") {
    return {
      ok: true,
      version: TRUE_NOTE_ENTRY_KEYBOARD_WORKFLOW_VERSION,
      state,
      session: moveStepInputCursor(state, safe, keyboardAction.direction),
      status: `Caret v176.4: di chuyển ${keyboardAction.direction < 0 ? "trái" : "phải"}`
    };
  }
  if (keyboardAction.type === "transpose-caret") {
    const pitch = clamp((safe.cursor.pitch || 60) + keyboardAction.semitones, 21, 108, 60);
    return {
      ok: true,
      version: TRUE_NOTE_ENTRY_KEYBOARD_WORKFLOW_VERSION,
      state,
      session: normalizeTrueNoteInputSession({ ...safe, cursor: { ...safe.cursor, pitch } }, state),
      status: `Caret v176.4: cao độ nhập ${pitch}`
    };
  }
  if (keyboardAction.type === "insert-rest") {
    const result = applyStepInputCommand(state, safe, {
      action: TRUE_NOTE_INPUT_ACTIONS.INSERT_REST,
      rest: true,
      durationId: safe.durationId,
      source: "keyboard-rest-v1764",
      notation: options.notation || {}
    });
    return { ...result, version: TRUE_NOTE_ENTRY_KEYBOARD_WORKFLOW_VERSION, status: `${result.status} · keyboard caret v176.4` };
  }
  if (keyboardAction.type === "insert-note" || keyboardAction.type === "add-chord-pitch") {
    const pitch = keyboardLetterToInputPitch(keyboardAction.letter, safe, state);
    const result = applyStepInputCommand(state, safe, {
      action: keyboardAction.type === "add-chord-pitch" ? TRUE_NOTE_INPUT_ACTIONS.ADD_CHORD_PITCH : TRUE_NOTE_INPUT_ACTIONS.INSERT_NOTE,
      pitch,
      durationId: safe.durationId,
      chordMode: Boolean(keyboardAction.chordMode),
      source: "keyboard-note-v1764",
      notation: options.notation || {}
    });
    return { ...result, version: TRUE_NOTE_ENTRY_KEYBOARD_WORKFLOW_VERSION, status: `${result.status} · keyboard caret v176.4` };
  }
  return { ok: false, state, session: safe, status: `Phím ${keyboardAction.type} chưa được xử lý` };
}

export function auditKeyboardNoteEntryWorkflow(state = {}, session = {}) {
  const safe = normalizeTrueNoteInputSession(session, state);
  const issues = [];
  if (!safe.active) issues.push("caret inactive");
  if (!Number.isFinite(safe.cursor.tick)) issues.push("tick missing");
  if (!normalizeDurationId(safe.durationId)) issues.push("duration invalid");
  if (safe.cursor.tick < 0 || safe.cursor.tick > measureTicksForState(state, safe.cursor.measureIndex)) issues.push("tick out of measure");
  return { ok: issues.length === 0, version: TRUE_NOTE_ENTRY_KEYBOARD_WORKFLOW_VERSION, issues, session: safe };
}
