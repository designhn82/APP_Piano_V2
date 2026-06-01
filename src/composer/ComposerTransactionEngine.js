// src/composer/ComposerTransactionEngine.js
// v124 — Undo / Redo Transaction Engine

import { cloneComposerState, addEventToComposer, addMeasure, removeLastMeasure } from "./ComposerEngine.js";
import { deleteSelectedComposerEvent, updateSelectedComposerEvent } from "./ComposerCommandSystem.js";

export const COMPOSER_TRANSACTION_ENGINE_VERSION = 124;

export function createTransaction(type, payload = {}, description = type) {
  return {
    id: `txn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    type,
    description,
    payload,
    createdAt: new Date().toISOString()
  };
}

export function applyTransaction(state, transaction, selection = {}) {
  const tx = transaction || {};
  switch (tx.type) {
    case "InsertNote":
      return { state: addEventToComposer(state, { ...tx.payload, rest: false }), selection: tx.payload.selectionAfter || selection, status: tx.description };
    case "InsertRest":
      return { state: addEventToComposer(state, { ...tx.payload, rest: true }), selection: tx.payload.selectionAfter || selection, status: tx.description };
    case "DeleteNote":
      return { state: deleteSelectedComposerEvent(state, tx.payload.selection || selection), selection: { ...(tx.payload.selection || selection), eventIndex: null }, status: tx.description };
    case "MovePitch":
      return { state: updateSelectedComposerEvent(state, tx.payload.selection || selection, (ev) => ev.rest ? ev : { ...ev, pitches: (ev.pitches || []).map((p) => Math.max(21, Math.min(108, Number(p) + Number(tx.payload.delta || 0)))) }), selection: tx.payload.selection || selection, status: tx.description };
    case "ChangeDuration":
      return { state: updateSelectedComposerEvent(state, tx.payload.selection || selection, (ev) => ({ ...ev, durationId: tx.payload.durationId, duration: tx.payload.duration })), selection: tx.payload.selection || selection, status: tx.description };
    case "ApplySymbol":
      return { state: updateSelectedComposerEvent(state, tx.payload.selection || selection, (ev) => ({ ...ev, notation: { ...(ev.notation || {}), ...(tx.payload.notation || {}) } })), selection: tx.payload.selection || selection, status: tx.description };
    case "InsertMeasure":
      return { state: addMeasure(state), selection, status: tx.description };
    case "DeleteMeasure":
      return { state: removeLastMeasure(state), selection: { ...selection, measureIndex: Math.max(0, Number(selection.measureIndex || 0) - 1) }, status: tx.description };
    case "PastePhrase":
      return { state: tx.payload.nextState || state, selection: tx.payload.selectionAfter || selection, status: tx.description };
    case "ImportXml":
      return { state: tx.payload.nextState || state, selection: { measureIndex: 0, staff: 1, eventIndex: null }, status: tx.description };
    default:
      return { state, selection, status: `Transaction không hỗ trợ: ${tx.type}` };
  }
}

export function invertTransaction(beforeState, afterState, transaction, selectionBefore = {}, selectionAfter = {}) {
  return {
    id: `${transaction?.id || "txn"}-undo`,
    type: "RestoreSnapshot",
    description: `Undo: ${transaction?.description || transaction?.type || "transaction"}`,
    payload: { beforeState: cloneComposerState(beforeState), afterState: cloneComposerState(afterState), selectionBefore, selectionAfter }
  };
}

export function createTransactionHistory(initialState, initialSelection = { measureIndex: 0, staff: 1, eventIndex: null }) {
  return { stack: [], undone: [], state: cloneComposerState(initialState), selection: initialSelection, revision: 0 };
}

export function commitTransaction(history, transaction) {
  const before = cloneComposerState(history.state);
  const beforeSel = { ...(history.selection || {}) };
  const result = applyTransaction(history.state, transaction, history.selection);
  return {
    stack: [...history.stack, { transaction, before, after: cloneComposerState(result.state), beforeSel, afterSel: result.selection }],
    undone: [],
    state: cloneComposerState(result.state),
    selection: result.selection,
    revision: Number(history.revision || 0) + 1,
    lastStatus: result.status
  };
}

export function undoTransaction(history) {
  const item = history.stack.at(-1);
  if (!item) return history;
  return { ...history, stack: history.stack.slice(0, -1), undone: [item, ...history.undone], state: cloneComposerState(item.before), selection: item.beforeSel, revision: history.revision + 1, lastStatus: `Undo: ${item.transaction.description}` };
}

export function redoTransaction(history) {
  const item = history.undone[0];
  if (!item) return history;
  return { ...history, stack: [...history.stack, item], undone: history.undone.slice(1), state: cloneComposerState(item.after), selection: item.afterSel, revision: history.revision + 1, lastStatus: `Redo: ${item.transaction.description}` };
}
