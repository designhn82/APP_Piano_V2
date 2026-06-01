import { cloneComposerState, createEmptyComposerState } from "./ComposerEngine.js";

export const COMPOSER_HISTORY_LIMIT = 160;

export function createComposerHistory(initialState = createEmptyComposerState()) {
  return {
    stack: [cloneComposerState(initialState)],
    index: 0,
    lastAction: "Khởi tạo",
    revision: 0
  };
}

export function currentComposerHistoryState(history) {
  return cloneComposerState(history?.stack?.[history?.index || 0] || createEmptyComposerState());
}

export function commitComposerHistory(history, nextState, action = "Cập nhật") {
  const base = history || createComposerHistory();
  const safeIndex = Math.max(0, Math.min(base.index || 0, (base.stack || []).length - 1));
  const stack = (base.stack || []).slice(0, safeIndex + 1);
  stack.push(cloneComposerState(nextState));
  while (stack.length > COMPOSER_HISTORY_LIMIT) stack.shift();
  return {
    stack,
    index: stack.length - 1,
    lastAction: action,
    revision: Number(base.revision || 0) + 1
  };
}

export function undoComposerHistory(history) {
  const base = history || createComposerHistory();
  return {
    ...base,
    index: Math.max(0, Number(base.index || 0) - 1),
    lastAction: "Undo",
    revision: Number(base.revision || 0) + 1
  };
}

export function redoComposerHistory(history) {
  const base = history || createComposerHistory();
  return {
    ...base,
    index: Math.min((base.stack || []).length - 1, Number(base.index || 0) + 1),
    lastAction: "Redo",
    revision: Number(base.revision || 0) + 1
  };
}

export function resetComposerHistory(nextState = createEmptyComposerState(), action = "Reset") {
  return {
    stack: [cloneComposerState(nextState)],
    index: 0,
    lastAction: action,
    revision: Date.now()
  };
}

export function composerHistoryStatus(history) {
  const index = Number(history?.index || 0);
  const total = (history?.stack || []).length;
  return {
    index,
    total,
    canUndo: index > 0,
    canRedo: index < total - 1,
    lastAction: history?.lastAction || "Sẵn sàng"
  };
}
