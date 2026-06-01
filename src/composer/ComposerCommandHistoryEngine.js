// src/composer/ComposerCommandHistoryEngine.js
// v154 — Command History + Keyboard Workflow Pro
// Professional command layer on top of v153 measure editing:
// unified command execution, undo/redo transactions, keyboard shortcuts,
// and command palette data derived from real context actions.

import {
  CONTEXT_ACTIONS,
  applyMeasureEditingAction,
  buildContextMenuModel,
  contextActionStatus
} from "./ComposerMeasureEditingEngine.js";
import { normalizeSelection } from "./ComposerSelectionInspectorEngine.js";
import { buildScoreLayout } from "./ComposerEngravingEngine.js";

export const COMPOSER_COMMAND_HISTORY_VERSION = "v154-command-history-keyboard-workflow-pro";

export const COMMAND_HISTORY_ACTIONS = Object.freeze({
  UNDO: "history.undo",
  REDO: "history.redo",
  OPEN_PALETTE: "command.palette.open"
});

const LEGACY_COMMAND_TO_CONTEXT_ACTION = Object.freeze({
  "note.delete": CONTEXT_ACTIONS.DELETE,
  "note.transpose.up": CONTEXT_ACTIONS.TRANSPOSE_UP,
  "note.transpose.down": CONTEXT_ACTIONS.TRANSPOSE_DOWN,
  "note.octave.up": CONTEXT_ACTIONS.OCTAVE_UP,
  "note.octave.down": CONTEXT_ACTIONS.OCTAVE_DOWN,
  "measure.copy": CONTEXT_ACTIONS.COPY,
  "measure.paste": CONTEXT_ACTIONS.PASTE,
  "measure.duplicate": CONTEXT_ACTIONS.DUPLICATE_MEASURE,
  "measure.insertBefore": CONTEXT_ACTIONS.INSERT_MEASURE_BEFORE,
  "measure.insertAfter": CONTEXT_ACTIONS.INSERT_MEASURE_AFTER,
  "measure.delete": CONTEXT_ACTIONS.DELETE_MEASURE,
  "note.duration.eighth": CONTEXT_ACTIONS.DURATION_EIGHTH,
  "note.duration.quarter": CONTEXT_ACTIONS.DURATION_QUARTER,
  "note.duration.half": CONTEXT_ACTIONS.DURATION_HALF,
  "note.toggleRest": CONTEXT_ACTIONS.TOGGLE_REST,
  "note.move.treble": CONTEXT_ACTIONS.MOVE_TO_TREBLE,
  "note.move.bass": CONTEXT_ACTIONS.MOVE_TO_BASS,
  "note.voice.1": CONTEXT_ACTIONS.VOICE_1,
  "note.voice.2": CONTEXT_ACTIONS.VOICE_2
});

const SHORTCUT_HINTS = Object.freeze({
  [CONTEXT_ACTIONS.CUT]: "Ctrl/Cmd+X",
  [CONTEXT_ACTIONS.COPY]: "Ctrl/Cmd+C",
  [CONTEXT_ACTIONS.PASTE]: "Ctrl/Cmd+V",
  [CONTEXT_ACTIONS.DELETE]: "Delete",
  [CONTEXT_ACTIONS.DUPLICATE]: "Ctrl/Cmd+D",
  [CONTEXT_ACTIONS.TRANSPOSE_UP]: "Alt+↑",
  [CONTEXT_ACTIONS.TRANSPOSE_DOWN]: "Alt+↓",
  [CONTEXT_ACTIONS.OCTAVE_UP]: "Shift+Alt+↑",
  [CONTEXT_ACTIONS.OCTAVE_DOWN]: "Shift+Alt+↓",
  [CONTEXT_ACTIONS.TOGGLE_REST]: "R",
  [CONTEXT_ACTIONS.DURATION_EIGHTH]: "1",
  [CONTEXT_ACTIONS.DURATION_QUARTER]: "2",
  [CONTEXT_ACTIONS.DURATION_HALF]: "3",
  [CONTEXT_ACTIONS.MOVE_TO_TREBLE]: "Ctrl/Cmd+Alt+↑",
  [CONTEXT_ACTIONS.MOVE_TO_BASS]: "Ctrl/Cmd+Alt+↓",
  [CONTEXT_ACTIONS.VOICE_1]: "V then 1",
  [CONTEXT_ACTIONS.VOICE_2]: "V then 2",
  [CONTEXT_ACTIONS.INSERT_MEASURE_BEFORE]: "Ctrl/Cmd+Shift+I",
  [CONTEXT_ACTIONS.INSERT_MEASURE_AFTER]: "Ctrl/Cmd+I",
  [CONTEXT_ACTIONS.DELETE_MEASURE]: "Ctrl/Cmd+Shift+Delete",
  [CONTEXT_ACTIONS.DUPLICATE_MEASURE]: "Ctrl/Cmd+Shift+D"
});

function clone(obj) {
  return JSON.parse(JSON.stringify(obj ?? null));
}

function stableStringify(obj) {
  return JSON.stringify(obj ?? null);
}

function createEmptyHistory() {
  return { version: COMPOSER_COMMAND_HISTORY_VERSION, undoStack: [], redoStack: [], lastCommand: null };
}

export function normalizeCommandHistory(history = null) {
  const h = history || createEmptyHistory();
  return {
    version: COMPOSER_COMMAND_HISTORY_VERSION,
    undoStack: Array.isArray(h.undoStack) ? h.undoStack.map(clone) : [],
    redoStack: Array.isArray(h.redoStack) ? h.redoStack.map(clone) : [],
    lastCommand: h.lastCommand || null
  };
}

export function commandActionFromLegacy(command = "") {
  return LEGACY_COMMAND_TO_CONTEXT_ACTION[command] || command;
}

export function buildKeyboardCommand(e = {}) {
  const key = String(e.key || "");
  const lower = key.toLowerCase();
  const mod = !!(e.ctrlKey || e.metaKey);
  const shift = !!e.shiftKey;
  const alt = !!e.altKey;

  if (mod && lower === "z" && !shift) return COMMAND_HISTORY_ACTIONS.UNDO;
  if ((mod && lower === "z" && shift) || (mod && lower === "y")) return COMMAND_HISTORY_ACTIONS.REDO;
  if (mod && lower === "k") return COMMAND_HISTORY_ACTIONS.OPEN_PALETTE;

  if (mod && lower === "x") return CONTEXT_ACTIONS.CUT;
  if (mod && lower === "c") return CONTEXT_ACTIONS.COPY;
  if (mod && lower === "v") return CONTEXT_ACTIONS.PASTE;
  if (mod && lower === "d" && shift) return CONTEXT_ACTIONS.DUPLICATE_MEASURE;
  if (mod && lower === "d") return CONTEXT_ACTIONS.DUPLICATE;
  if (mod && lower === "i" && shift) return CONTEXT_ACTIONS.INSERT_MEASURE_BEFORE;
  if (mod && lower === "i") return CONTEXT_ACTIONS.INSERT_MEASURE_AFTER;
  if (mod && shift && (key === "Delete" || key === "Backspace")) return CONTEXT_ACTIONS.DELETE_MEASURE;

  if (alt && shift && key === "ArrowUp") return CONTEXT_ACTIONS.OCTAVE_UP;
  if (alt && shift && key === "ArrowDown") return CONTEXT_ACTIONS.OCTAVE_DOWN;
  if (alt && mod && key === "ArrowUp") return CONTEXT_ACTIONS.MOVE_TO_TREBLE;
  if (alt && mod && key === "ArrowDown") return CONTEXT_ACTIONS.MOVE_TO_BASS;
  if (alt && key === "ArrowUp") return CONTEXT_ACTIONS.TRANSPOSE_UP;
  if (alt && key === "ArrowDown") return CONTEXT_ACTIONS.TRANSPOSE_DOWN;

  if (key === "Delete" || key === "Backspace") return CONTEXT_ACTIONS.DELETE;
  if (lower === "r") return CONTEXT_ACTIONS.TOGGLE_REST;
  if (key === "1") return CONTEXT_ACTIONS.DURATION_EIGHTH;
  if (key === "2") return CONTEXT_ACTIONS.DURATION_QUARTER;
  if (key === "3") return CONTEXT_ACTIONS.DURATION_HALF;
  return null;
}

export function buildCommandPaletteModel(state = {}, selection = {}, clipboard = null, history = null) {
  const h = normalizeCommandHistory(history);
  const menu = buildContextMenuModel(state, selection, clipboard);
  const items = [
    {
      action: COMMAND_HISTORY_ACTIONS.UNDO,
      label: "Hoàn tác",
      shortcut: "Ctrl/Cmd+Z",
      enabled: h.undoStack.length > 0,
      group: "history"
    },
    {
      action: COMMAND_HISTORY_ACTIONS.REDO,
      label: "Làm lại",
      shortcut: "Ctrl/Cmd+Shift+Z / Ctrl+Y",
      enabled: h.redoStack.length > 0,
      group: "history"
    },
    ...menu.items.map((item) => ({
      ...item,
      shortcut: SHORTCUT_HINTS[item.action] || "",
      enabled: true,
      group: "edit"
    }))
  ];
  return {
    version: COMPOSER_COMMAND_HISTORY_VERSION,
    selection: normalizeSelection(selection),
    groups: [
      items.filter((x) => x.group === "history"),
      ...menu.groups.map((group) => items.filter((x) => group.includes(x.action)))
    ].filter((group) => group.length),
    items
  };
}

function validateEditedState(state = {}) {
  try {
    const layout = buildScoreLayout(state);
    return {
      ok: Array.isArray(layout?.systems) && layout.systems.length > 0,
      systemCount: layout?.systems?.length || 0,
      measureCount: state?.measures?.length || 0
    };
  } catch (err) {
    return { ok: false, reason: err?.message || String(err) };
  }
}

function shouldPushTransaction(before, after, applied, action) {
  if (!applied) return false;
  if (action === CONTEXT_ACTIONS.COPY) return false;
  return stableStringify(before) !== stableStringify(after);
}

export function executeComposerCommand({
  state = {},
  selection = {},
  action = "",
  clipboard = null,
  history = null,
  source = "command"
} = {}) {
  const h = normalizeCommandHistory(history);
  const realAction = commandActionFromLegacy(action);
  if (!Object.values(CONTEXT_ACTIONS).includes(realAction)) {
    return {
      version: COMPOSER_COMMAND_HISTORY_VERSION,
      applied: false,
      reason: `Unsupported command: ${action}`,
      state,
      selection: normalizeSelection(selection),
      clipboard,
      history: h
    };
  }

  const beforeState = clone(state);
  const beforeSelection = normalizeSelection(selection);
  const beforeClipboard = clone(clipboard);
  const edit = applyMeasureEditingAction(state, beforeSelection, realAction, clipboard);
  const nextState = edit.state || state;
  const nextSelection = edit.selection || beforeSelection;
  const nextClipboard = edit.clipboard !== undefined ? edit.clipboard : clipboard;
  const validation = edit.applied ? validateEditedState(nextState) : { ok: true };

  if (!validation.ok) {
    return {
      version: COMPOSER_COMMAND_HISTORY_VERSION,
      applied: false,
      reason: `Command rejected: layout validation failed (${validation.reason || "invalid layout"})`,
      state,
      selection: beforeSelection,
      clipboard,
      history: h,
      validation
    };
  }

  let nextHistory = h;
  if (shouldPushTransaction(beforeState, nextState, edit.applied, realAction)) {
    const transaction = {
      id: `cmd-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      action: realAction,
      source,
      label: edit.operation || realAction,
      beforeState,
      afterState: clone(nextState),
      beforeSelection,
      afterSelection: clone(nextSelection),
      beforeClipboard,
      afterClipboard: clone(nextClipboard),
      validation
    };
    nextHistory = {
      ...h,
      undoStack: [...h.undoStack, transaction].slice(-100),
      redoStack: [],
      lastCommand: transaction
    };
  }

  return {
    version: COMPOSER_COMMAND_HISTORY_VERSION,
    ...edit,
    state: nextState,
    selection: nextSelection,
    clipboard: nextClipboard,
    history: nextHistory,
    action: realAction,
    status: contextActionStatus(edit, realAction),
    validation
  };
}

export function undoComposerCommand(history = null) {
  const h = normalizeCommandHistory(history);
  const tx = h.undoStack[h.undoStack.length - 1];
  if (!tx) {
    return { version: COMPOSER_COMMAND_HISTORY_VERSION, applied: false, reason: "Nothing to undo", history: h };
  }
  return {
    version: COMPOSER_COMMAND_HISTORY_VERSION,
    applied: true,
    operation: "Undo",
    state: clone(tx.beforeState),
    selection: clone(tx.beforeSelection),
    clipboard: clone(tx.beforeClipboard),
    transaction: tx,
    history: {
      ...h,
      undoStack: h.undoStack.slice(0, -1),
      redoStack: [...h.redoStack, tx].slice(-100),
      lastCommand: { ...tx, undone: true }
    },
    status: `Undo: ${tx.label || tx.action}`
  };
}

export function redoComposerCommand(history = null) {
  const h = normalizeCommandHistory(history);
  const tx = h.redoStack[h.redoStack.length - 1];
  if (!tx) {
    return { version: COMPOSER_COMMAND_HISTORY_VERSION, applied: false, reason: "Nothing to redo", history: h };
  }
  return {
    version: COMPOSER_COMMAND_HISTORY_VERSION,
    applied: true,
    operation: "Redo",
    state: clone(tx.afterState),
    selection: clone(tx.afterSelection),
    clipboard: clone(tx.afterClipboard),
    transaction: tx,
    history: {
      ...h,
      undoStack: [...h.undoStack, tx].slice(-100),
      redoStack: h.redoStack.slice(0, -1),
      lastCommand: { ...tx, redone: true }
    },
    status: `Redo: ${tx.label || tx.action}`
  };
}

export function commandHistoryStatus(history = null) {
  const h = normalizeCommandHistory(history);
  return {
    version: COMPOSER_COMMAND_HISTORY_VERSION,
    canUndo: h.undoStack.length > 0,
    canRedo: h.redoStack.length > 0,
    undoCount: h.undoStack.length,
    redoCount: h.redoStack.length,
    last: h.lastCommand?.label || h.lastCommand?.action || null
  };
}
