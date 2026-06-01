// src/composer/hybrid/HybridEditingWorkflow.js
// v189 — Editing Workflow Pro
// A UI-safe editing layer for copy/paste/delete/move/measure operations.
// It works on the existing Composer state and does not alter the v177/v178 layout.

import {
  cloneComposerState,
  createEmptyMeasure,
  createEventId,
  getDuration,
  getTimeSignature,
  midiToLabel,
  midiToPitch
} from '../ComposerEngine.js';
import { normalizeHybridDurationId, durationTicks } from './HybridComposerModel.js';

export const HYBRID_EDITING_WORKFLOW_VERSION = 'v189-editing-workflow-pro';

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, Number(value)));
}

function safeMeasureIndex(state = {}, measureIndex = 0) {
  const count = Math.max(1, (state.measures || []).length);
  return Math.max(0, Math.min(count - 1, Number(measureIndex) || 0));
}

function safeStaff(staff = 1) {
  return Number(staff) === 2 ? 2 : 1;
}

function ensureMeasureEvents(measure) {
  measure.events ||= { 1: [], 2: [] };
  measure.events[1] ||= [];
  measure.events[2] ||= [];
  return measure.events;
}

function eventTicks(ev = {}) {
  return Number(ev.ticks || ev.duration || getDuration(ev.durationId || 'quarter')?.ticks || 960);
}

function eventStartTick(events = [], index = 0) {
  const ev = events[index] || {};
  if (Number.isFinite(Number(ev.tick))) return Number(ev.tick);
  let t = 0;
  for (let i = 0; i < Math.max(0, index); i += 1) t += eventTicks(events[i]);
  return t;
}

function refreshMeasureNumbers(state) {
  (state.measures || []).forEach((m, i) => { m.number = i + 1; });
  return state;
}

function normalizeEvent(ev = {}) {
  const next = JSON.parse(JSON.stringify(ev || {}));
  next.id ||= createEventId(next.rest ? 'hybrid_rest' : 'hybrid_note');
  next.durationId = normalizeHybridDurationId(next.durationId || 'quarter');
  next.duration = durationTicks(next.durationId);
  next.ticks = durationTicks(next.durationId);
  if (!next.rest) {
    const pitches = Array.isArray(next.pitches) && next.pitches.length ? next.pitches.map(Number) : [60];
    next.pitches = pitches.map((p) => clamp(Math.round(p), 0, 127));
    next.pitch = midiToPitch(next.pitches[0]);
    next.label = next.pitches.map(midiToLabel).join('+');
    next.type = 'note';
  } else {
    next.rest = true;
    next.type = 'rest';
    delete next.pitches;
  }
  next.notation = { ...(next.notation || {}) };
  next.hybrid = { ...(next.hybrid || {}), version: HYBRID_EDITING_WORKFLOW_VERSION };
  return next;
}

function cloneEventForPaste(ev = {}, patch = {}) {
  const next = normalizeEvent({ ...JSON.parse(JSON.stringify(ev || {})), ...patch });
  next.id = createEventId(next.rest ? 'hybrid_rest' : 'hybrid_note');
  next.hybrid = { ...(next.hybrid || {}), version: HYBRID_EDITING_WORKFLOW_VERSION, pasted: true };
  return next;
}

export function normalizeHybridEditingSelection(state = {}, selection = {}) {
  const measureIndex = safeMeasureIndex(state, selection.measureIndex ?? 0);
  const staff = safeStaff(selection.staff ?? 1);
  const events = state?.measures?.[measureIndex]?.events?.[staff] || [];
  const rawIndex = Number(selection.eventIndex);
  const eventIndex = Number.isInteger(rawIndex) && rawIndex >= 0 && rawIndex < events.length ? rawIndex : null;
  return { measureIndex, staff, eventIndex, id: eventIndex == null ? null : events[eventIndex]?.id || null };
}

export function normalizeHybridEditingSelectionList(state = {}, input = null) {
  const raw = Array.isArray(input) ? input : input?.items || input?.selections || [input || {}];
  const seen = new Set();
  return raw
    .map((sel) => normalizeHybridEditingSelection(state, sel || {}))
    .filter((sel) => sel.eventIndex !== null)
    .filter((sel) => {
      const key = `${sel.measureIndex}:${sel.staff}:${sel.eventIndex}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => a.measureIndex - b.measureIndex || a.staff - b.staff || a.eventIndex - b.eventIndex);
}

export function buildHybridBoxSelection(state = {}, range = {}) {
  const startMeasure = safeMeasureIndex(state, Math.min(Number(range.startMeasure ?? range.measureIndex ?? 0), Number(range.endMeasure ?? range.measureIndex ?? 0)));
  const endMeasure = safeMeasureIndex(state, Math.max(Number(range.startMeasure ?? range.measureIndex ?? 0), Number(range.endMeasure ?? range.measureIndex ?? 0)));
  const staves = range.staff === 'both' || range.staff == null ? [1, 2] : [safeStaff(range.staff)];
  const minPitch = Number.isFinite(Number(range.minPitch)) ? Number(range.minPitch) : -Infinity;
  const maxPitch = Number.isFinite(Number(range.maxPitch)) ? Number(range.maxPitch) : Infinity;
  const startTick = Number.isFinite(Number(range.startTick)) ? Number(range.startTick) : -Infinity;
  const endTick = Number.isFinite(Number(range.endTick)) ? Number(range.endTick) : Infinity;
  const items = [];
  for (let mi = startMeasure; mi <= endMeasure; mi += 1) {
    const measure = state.measures?.[mi];
    for (const staff of staves) {
      const events = measure?.events?.[staff] || [];
      events.forEach((ev, eventIndex) => {
        const tick = eventStartTick(events, eventIndex);
        const pitch = ev.rest ? 60 : Number(ev.pitches?.[0] ?? 60);
        if (tick < startTick || tick > endTick) return;
        if (!ev.rest && (pitch < minPitch || pitch > maxPitch)) return;
        items.push({ measureIndex: mi, staff, eventIndex, id: ev.id || null });
      });
    }
  }
  return { version: HYBRID_EDITING_WORKFLOW_VERSION, mode: 'box', items };
}

export function copyHybridSelectionToClipboard(state = {}, selection = {}, options = {}) {
  const items = normalizeHybridEditingSelectionList(state, selection);
  const events = items.map((sel) => {
    const source = state.measures?.[sel.measureIndex]?.events?.[sel.staff]?.[sel.eventIndex];
    return {
      selection: sel,
      relativeMeasure: sel.measureIndex - items[0].measureIndex,
      staff: sel.staff,
      event: JSON.parse(JSON.stringify(source || {}))
    };
  });
  const clipboard = {
    version: HYBRID_EDITING_WORKFLOW_VERSION,
    kind: 'event-selection',
    createdAt: new Date(0).toISOString(),
    anchor: items[0] || null,
    count: events.length,
    events
  };
  return { ok: events.length > 0, clipboard, message: events.length ? `Đã copy ${events.length} event` : 'Chưa có event để copy' };
}

function findInsertIndex(events = [], tick = null) {
  if (!Number.isFinite(Number(tick))) return events.length;
  const t = Number(tick);
  for (let i = 0; i < events.length; i += 1) {
    if (eventStartTick(events, i) >= t) return i;
  }
  return events.length;
}

export function pasteHybridClipboard(state = {}, clipboard = null, target = {}, options = {}) {
  if (!clipboard?.events?.length) return { ok: false, state, error: 'Clipboard trống' };
  const next = cloneComposerState(state);
  const targetMeasure = safeMeasureIndex(next, target.measureIndex ?? clipboard.anchor?.measureIndex ?? 0);
  const targetStaff = target.staff == null ? null : safeStaff(target.staff);
  const pasted = [];
  for (const item of clipboard.events) {
    const mi = safeMeasureIndex(next, targetMeasure + Number(item.relativeMeasure || 0));
    const staff = targetStaff || safeStaff(item.staff);
    const measure = next.measures[mi];
    const events = ensureMeasureEvents(measure)[staff];
    const patch = {};
    if (Number.isFinite(Number(target.tick))) patch.tick = Number(target.tick);
    const ev = cloneEventForPaste(item.event, patch);
    const insertIndex = Number.isInteger(target.insertIndex) ? Math.max(0, Math.min(events.length, target.insertIndex + pasted.length)) : findInsertIndex(events, ev.tick);
    events.splice(insertIndex, 0, ev);
    pasted.push({ measureIndex: mi, staff, eventIndex: insertIndex, id: ev.id });
  }
  return { ok: true, state: next, pasted, selection: pasted[pasted.length - 1] || null, message: `Đã paste ${pasted.length} event` };
}

export function deleteHybridSelection(state = {}, selection = {}, options = {}) {
  const items = normalizeHybridEditingSelectionList(state, selection).sort((a, b) => b.measureIndex - a.measureIndex || b.staff - a.staff || b.eventIndex - a.eventIndex);
  if (!items.length) return { ok: false, state, error: 'Chưa chọn event để xóa' };
  const next = cloneComposerState(state);
  for (const sel of items) {
    const events = next.measures?.[sel.measureIndex]?.events?.[sel.staff] || [];
    if (sel.eventIndex >= 0 && sel.eventIndex < events.length) events.splice(sel.eventIndex, 1);
  }
  const first = items[items.length - 1];
  return { ok: true, state: next, selection: { measureIndex: first.measureIndex, staff: first.staff, eventIndex: null }, deletedCount: items.length, message: `Đã xóa ${items.length} event` };
}

export function updateHybridSelectionEvents(state = {}, selection = {}, updater = (ev) => ev, options = {}) {
  const items = normalizeHybridEditingSelectionList(state, selection);
  if (!items.length) return { ok: false, state, error: 'Chưa chọn event để sửa' };
  const next = cloneComposerState(state);
  const updated = [];
  for (const sel of items) {
    const events = next.measures?.[sel.measureIndex]?.events?.[sel.staff] || [];
    const old = events[sel.eventIndex];
    if (!old) continue;
    events[sel.eventIndex] = normalizeEvent(updater(JSON.parse(JSON.stringify(old)), sel) || old);
    updated.push({ ...sel, id: events[sel.eventIndex].id });
  }
  return { ok: updated.length > 0, state: next, selection: updated[updated.length - 1] || null, updated, message: `Đã sửa ${updated.length} event` };
}

export function transposeHybridSelection(state = {}, selection = {}, semitones = 0) {
  const delta = Number(semitones) || 0;
  return updateHybridSelectionEvents(state, selection, (ev) => {
    if (ev.rest) return ev;
    const pitches = Array.isArray(ev.pitches) && ev.pitches.length ? ev.pitches : [60];
    ev.pitches = pitches.map((p) => clamp(Math.round(Number(p) + delta), 0, 127));
    return ev;
  }, { kind: 'transpose' });
}

export function changeHybridSelectionDuration(state = {}, selection = {}, durationId = 'quarter') {
  const d = normalizeHybridDurationId(durationId);
  return updateHybridSelectionEvents(state, selection, (ev) => ({ ...ev, durationId: d }), { kind: 'duration' });
}

export function nudgeHybridSelectionTick(state = {}, selection = {}, deltaTicks = 0) {
  const delta = Number(deltaTicks) || 0;
  return updateHybridSelectionEvents(state, selection, (ev) => ({ ...ev, tick: Math.max(0, Number(ev.tick || 0) + delta) }), { kind: 'nudge-tick' });
}

export function duplicateHybridMeasure(state = {}, measureIndex = 0, options = {}) {
  const next = cloneComposerState(state);
  const idx = safeMeasureIndex(next, measureIndex);
  const source = next.measures[idx];
  const clone = JSON.parse(JSON.stringify(source));
  clone.events = { 1: (clone.events?.[1] || []).map((ev) => cloneEventForPaste(ev)), 2: (clone.events?.[2] || []).map((ev) => cloneEventForPaste(ev)) };
  next.measures.splice(idx + 1, 0, clone);
  refreshMeasureNumbers(next);
  return { ok: true, state: next, selection: { measureIndex: idx + 1, staff: 1, eventIndex: null }, message: `Đã nhân đôi ô ${idx + 1}` };
}

export function clearHybridMeasure(state = {}, measureIndex = 0, options = {}) {
  const next = cloneComposerState(state);
  const idx = safeMeasureIndex(next, measureIndex);
  const measure = next.measures[idx];
  ensureMeasureEvents(measure);
  const staff = options.staff === 'both' || options.staff == null ? null : safeStaff(options.staff);
  if (!staff || staff === 1) measure.events[1] = [];
  if (!staff || staff === 2) measure.events[2] = [];
  return { ok: true, state: next, selection: { measureIndex: idx, staff: staff || 1, eventIndex: null }, message: `Đã clear ô ${idx + 1}` };
}

export function insertHybridMeasure(state = {}, measureIndex = 0, options = {}) {
  const next = cloneComposerState(state);
  const idx = options.position === 'before' ? safeMeasureIndex(next, measureIndex) : safeMeasureIndex(next, measureIndex) + 1;
  const activeTime = next.measures?.[Math.max(0, idx - 1)]?.structure?.timeSignature || next.timeSignature || '4/4';
  next.measures.splice(idx, 0, createEmptyMeasure(idx + 1, getTimeSignature(activeTime).id));
  refreshMeasureNumbers(next);
  return { ok: true, state: next, selection: { measureIndex: idx, staff: 1, eventIndex: null }, message: `Đã chèn ô nhịp ${idx + 1}` };
}

export function deleteHybridMeasure(state = {}, measureIndex = 0, options = {}) {
  const next = cloneComposerState(state);
  if ((next.measures || []).length <= 1) return { ok: false, state, error: 'Phải giữ ít nhất 1 ô nhịp' };
  const idx = safeMeasureIndex(next, measureIndex);
  next.measures.splice(idx, 1);
  refreshMeasureNumbers(next);
  const nextIdx = Math.min(idx, next.measures.length - 1);
  return { ok: true, state: next, selection: { measureIndex: nextIdx, staff: 1, eventIndex: null }, message: `Đã xóa ô nhịp ${idx + 1}` };
}

export function applyHybridEditingCommand(state = {}, command = {}, context = {}) {
  const type = String(command.type || command.id || 'unknown');
  const selection = command.selection || context.selection || {};
  switch (type) {
    case 'selection.copy':
      return copyHybridSelectionToClipboard(state, selection, command);
    case 'selection.paste':
      return pasteHybridClipboard(state, command.clipboard || context.clipboard, command.target || context.target || selection, command);
    case 'selection.delete':
      return deleteHybridSelection(state, selection, command);
    case 'selection.transpose.up':
      return transposeHybridSelection(state, selection, Number(command.semitones || 1));
    case 'selection.transpose.down':
      return transposeHybridSelection(state, selection, -Math.abs(Number(command.semitones || 1)));
    case 'selection.duration':
      return changeHybridSelectionDuration(state, selection, command.durationId || context.durationId || 'quarter');
    case 'selection.nudge.left':
      return nudgeHybridSelectionTick(state, selection, -Math.abs(Number(command.ticks || durationTicks(context.durationId || 'quarter'))));
    case 'selection.nudge.right':
      return nudgeHybridSelectionTick(state, selection, Math.abs(Number(command.ticks || durationTicks(context.durationId || 'quarter'))));
    case 'measure.duplicate':
      return duplicateHybridMeasure(state, command.measureIndex ?? context.measureIndex ?? selection.measureIndex ?? 0, command);
    case 'measure.clear':
      return clearHybridMeasure(state, command.measureIndex ?? context.measureIndex ?? selection.measureIndex ?? 0, command);
    case 'measure.insert.after':
      return insertHybridMeasure(state, command.measureIndex ?? context.measureIndex ?? selection.measureIndex ?? 0, { ...command, position: 'after' });
    case 'measure.insert.before':
      return insertHybridMeasure(state, command.measureIndex ?? context.measureIndex ?? selection.measureIndex ?? 0, { ...command, position: 'before' });
    case 'measure.delete':
      return deleteHybridMeasure(state, command.measureIndex ?? context.measureIndex ?? selection.measureIndex ?? 0, command);
    default:
      return { ok: false, state, error: `Editing workflow chưa hỗ trợ command: ${type}` };
  }
}

export function summarizeHybridEditingWorkflow(state = {}, selection = {}, clipboard = null) {
  const selected = normalizeHybridEditingSelectionList(state, selection).length;
  return {
    version: HYBRID_EDITING_WORKFLOW_VERSION,
    selectedEvents: selected,
    hasClipboard: Boolean(clipboard?.events?.length),
    clipboardEvents: clipboard?.events?.length || 0,
    measures: state?.measures?.length || 0,
    summary: `Editing v189: ${selected} selected · clipboard ${clipboard?.events?.length || 0} · ${state?.measures?.length || 0} ô`
  };
}
