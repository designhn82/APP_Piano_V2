// src/composer/ComposerSmartStructure.js
// Score Studio Pro v52: smart score integrity, measure balancing and auto-repair.
// Keeps Composer state editable while preventing overflowing/underfilled measures from breaking MusicXML layout/playback.

import {
  cloneComposerState,
  createEmptyMeasure,
  createEventId,
  getDurationByTicks,
  getTimeSignature,
  normalizeComposerState
} from './ComposerEngine.js';

export const COMPOSER_SMART_STRUCTURE_VERSION = 52;

function eventPlayableDuration(ev = {}) {
  if (!ev || ev.notation?.grace) return 0;
  return Math.max(0, Math.round(Number(ev.duration || 0)));
}

function durationIdForTicks(ticks) {
  return getDurationByTicks(ticks)?.id || 'custom';
}

function timeSignatureForMeasure(state, measureIndex = 0) {
  let id = state?.timeSignature || '4/4';
  for (let i = 0; i <= measureIndex; i += 1) {
    const next = state?.measures?.[i]?.structure?.timeSignature;
    if (next) id = next;
  }
  return getTimeSignature(id);
}

export function composerMeasureCapacityTicks(state, measureIndex = 0) {
  return timeSignatureForMeasure(state, measureIndex).measureTicks;
}

export function composerStaffUsedTicks(state, measureIndex = 0, staff = 1) {
  const s = Number(staff) === 2 ? 2 : 1;
  const events = state?.measures?.[measureIndex]?.events?.[s] || [];
  return events.reduce((sum, ev) => sum + eventPlayableDuration(ev), 0);
}

export function analyzeComposerIntegrity(rawState) {
  const state = normalizeComposerState(rawState);
  const problems = [];
  const summary = {
    version: COMPOSER_SMART_STRUCTURE_VERSION,
    measures: state.measures.length,
    notes: 0,
    rests: 0,
    overflowMeasures: 0,
    underfilledMeasures: 0,
    emptyMeasures: 0,
    customDurationEvents: 0,
    problemCount: 0
  };

  state.measures.forEach((m, measureIndex) => {
    const capacity = composerMeasureCapacityTicks(state, measureIndex);
    [1, 2].forEach((staff) => {
      const events = m.events?.[staff] || [];
      let used = 0;
      let realEvents = 0;
      events.forEach((ev, eventIndex) => {
        if (ev?.rest) summary.rests += 1; else summary.notes += ev?.pitches?.length || 0;
        if (eventPlayableDuration(ev) > 0) realEvents += 1;
        if (ev?.durationId === 'custom' || (!getDurationByTicks(ev?.duration) && !ev?.notation?.grace)) {
          summary.customDurationEvents += 1;
          problems.push({ type: 'custom-duration', severity: 'info', measureIndex, staff, eventIndex, message: `Ô ${measureIndex + 1} staff ${staff} có duration tuỳ chỉnh ${ev?.duration || 0}` });
        }
        used += eventPlayableDuration(ev);
      });
      if (used > capacity) {
        summary.overflowMeasures += 1;
        problems.push({ type: 'overflow', severity: 'error', measureIndex, staff, used, capacity, message: `Ô ${measureIndex + 1} staff ${staff} vượt nhịp ${used - capacity} tick` });
      } else if (used < capacity) {
        summary.underfilledMeasures += 1;
        problems.push({ type: 'underfilled', severity: 'warn', measureIndex, staff, used, capacity, missing: capacity - used, message: `Ô ${measureIndex + 1} staff ${staff} thiếu ${capacity - used} tick` });
      }
      if (realEvents === 0) summary.emptyMeasures += 1;
    });
  });
  summary.problemCount = problems.length;
  return { ok: !problems.some((p) => p.severity === 'error'), state, summary, problems };
}

function cloneEventWithDuration(ev, duration, patchNotation = {}) {
  const next = JSON.parse(JSON.stringify(ev || {}));
  next.id = createEventId(next.rest ? 'rest' : 'note');
  next.duration = Math.max(1, Math.round(duration));
  next.durationId = durationIdForTicks(next.duration);
  next.notation = { ...(next.notation || {}), ...patchNotation };
  return next;
}

function makeRest(duration) {
  return { id: createEventId('smart_rest'), rest: true, duration: Math.max(1, Math.round(duration)), durationId: durationIdForTicks(duration), notation: {} };
}

function ensureMeasureAt(state, index) {
  while (state.measures.length <= index) state.measures.push(createEmptyMeasure(state.measures.length + 1, state.timeSignature));
  state.measures.forEach((m, i) => { m.number = i + 1; m.events ||= { 1: [], 2: [] }; m.events[1] ||= []; m.events[2] ||= []; });
}

function splitOverflowForStaff(state, measureIndex, staff) {
  ensureMeasureAt(state, measureIndex);
  const capacity = composerMeasureCapacityTicks(state, measureIndex);
  const events = state.measures[measureIndex].events[staff] || [];
  const kept = [];
  const carry = [];
  let used = 0;

  for (const ev of events) {
    const dur = eventPlayableDuration(ev);
    if (dur <= 0) { kept.push(ev); continue; }
    if (used >= capacity) { carry.push(ev); continue; }
    const remaining = capacity - used;
    if (dur <= remaining) {
      kept.push(ev);
      used += dur;
      continue;
    }
    if (remaining > 0) {
      kept.push(cloneEventWithDuration(ev, remaining, ev.rest ? {} : { tieStart: true }));
      used += remaining;
    }
    carry.push(cloneEventWithDuration(ev, dur - remaining, ev.rest ? {} : { tieStop: true }));
  }

  state.measures[measureIndex].events[staff] = kept;
  if (carry.length) {
    ensureMeasureAt(state, measureIndex + 1);
    state.measures[measureIndex + 1].events[staff] = [...carry, ...(state.measures[measureIndex + 1].events[staff] || [])];
  }
  return carry.length;
}

export function autoRepairComposerState(rawState, options = {}) {
  const settings = { splitOverflow: true, fillRests: true, removeZeroDuration: true, ...options };
  const state = normalizeComposerState(cloneComposerState(rawState));
  const actions = [];

  if (settings.removeZeroDuration) {
    state.measures.forEach((m, measureIndex) => [1, 2].forEach((staff) => {
      const before = m.events[staff]?.length || 0;
      m.events[staff] = (m.events[staff] || []).filter((ev) => ev?.notation?.grace || eventPlayableDuration(ev) > 0);
      const removed = before - m.events[staff].length;
      if (removed) actions.push(`Xoá ${removed} event duration 0 ở ô ${measureIndex + 1} staff ${staff}`);
    }));
  }

  if (settings.splitOverflow) {
    let guard = 0;
    for (let i = 0; i < state.measures.length && guard < 512; i += 1, guard += 1) {
      [1, 2].forEach((staff) => {
        const moved = splitOverflowForStaff(state, i, staff);
        if (moved) actions.push(`Tách overflow ô ${i + 1} staff ${staff} sang ô tiếp theo`);
      });
    }
  }

  if (settings.fillRests) {
    state.measures.forEach((m, measureIndex) => {
      const capacity = composerMeasureCapacityTicks(state, measureIndex);
      [1, 2].forEach((staff) => {
        const used = composerStaffUsedTicks(state, measureIndex, staff);
        if (used < capacity) {
          m.events[staff].push(makeRest(capacity - used));
          actions.push(`Thêm rest bù ${capacity - used} tick ở ô ${measureIndex + 1} staff ${staff}`);
        }
      });
    });
  }

  const repaired = normalizeComposerState(state);
  const report = analyzeComposerIntegrity(repaired);
  return { state: repaired, actions, report };
}

export function downloadComposerIntegrityReport(report, filename = 'score-studio-integrity-report.json') {
  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.json') ? filename : `${filename}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
