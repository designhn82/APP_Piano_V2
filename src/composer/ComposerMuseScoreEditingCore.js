import { cloneComposerState, midiToLabel } from './ComposerEngine.js';
import { selectedComposerEvent } from './ComposerMeasureEditor.js';

export const COMPOSER_MUSESCORE_EDITING_CORE_VERSION = 68;

function measureEvents(state, measureIndex, staff) {
  return state?.measures?.[measureIndex]?.events?.[staff] || [];
}

export function createBoxSelection(state, { startMeasure = 0, endMeasure = startMeasure, staff = 'both' } = {}) {
  const max = Math.max(0, (state?.measures?.length || 1) - 1);
  const a = Math.max(0, Math.min(max, Number(startMeasure) || 0));
  const b = Math.max(0, Math.min(max, Number(endMeasure) || a));
  const from = Math.min(a, b);
  const to = Math.max(a, b);
  const staves = staff === 'both' ? [1, 2] : [Number(staff) || 1];
  const items = [];
  for (let mi = from; mi <= to; mi += 1) {
    for (const s of staves) {
      const events = measureEvents(state, mi, s);
      events.forEach((event, eventIndex) => items.push({ measureIndex: mi, staff: s, eventIndex, event }));
    }
  }
  return { version: COMPOSER_MUSESCORE_EDITING_CORE_VERSION, startMeasure: from, endMeasure: to, staff, count: items.length, items };
}

export function copySelectionPayload(state, selectionRange) {
  const box = createBoxSelection(state, selectionRange);
  return {
    version: COMPOSER_MUSESCORE_EDITING_CORE_VERSION,
    startMeasure: box.startMeasure,
    endMeasure: box.endMeasure,
    staff: box.staff,
    measures: Array.from({ length: box.endMeasure - box.startMeasure + 1 }, (_, offset) => {
      const source = state.measures[box.startMeasure + offset];
      return {
        number: offset + 1,
        events: {
          1: JSON.parse(JSON.stringify(source?.events?.[1] || [])),
          2: JSON.parse(JSON.stringify(source?.events?.[2] || []))
        }
      };
    })
  };
}

export function pasteSelectionPayload(state, payload, targetMeasure = 0) {
  const next = cloneComposerState(state);
  if (!payload?.measures?.length) return next;
  const start = Math.max(0, Math.min(next.measures.length - 1, Number(targetMeasure) || 0));
  payload.measures.forEach((m, offset) => {
    const idx = start + offset;
    while (idx >= next.measures.length) {
      next.measures.push({ number: next.measures.length + 1, events: { 1: [], 2: [] }, structure: {} });
    }
    next.measures[idx].events = {
      1: JSON.parse(JSON.stringify(m.events?.[1] || [])),
      2: JSON.parse(JSON.stringify(m.events?.[2] || []))
    };
  });
  next.measures.forEach((m, i) => { m.number = i + 1; });
  return next;
}

export function transposeSelectionByKey(state, semitones = 0, selectionRange = {}) {
  const next = cloneComposerState(state);
  const box = createBoxSelection(next, selectionRange);
  for (const item of box.items) {
    const ev = selectedComposerEvent(next, item);
    if (ev?.pitches?.length) {
      ev.pitches = ev.pitches.map((p) => Math.max(21, Math.min(108, Number(p) + Number(semitones || 0))));
    }
  }
  return next;
}

export function buildSmartBeamGroups(state, measureIndex = 0, staff = 1) {
  const events = measureEvents(state, measureIndex, staff);
  const beamable = events
    .map((ev, eventIndex) => ({ ev, eventIndex }))
    .filter(({ ev }) => !ev.rest && ['eighth', '16th', '32nd', '64th'].includes(ev.durationId || ev.duration));
  if (beamable.length < 2) return [];
  return beamable.map((item, idx) => ({
    eventIndex: item.eventIndex,
    beam: idx === 0 ? 'begin' : idx === beamable.length - 1 ? 'end' : 'continue'
  }));
}

export function applySmartBeamGroups(state, measureIndex = 0, staff = 1) {
  const next = cloneComposerState(state);
  const groups = buildSmartBeamGroups(next, measureIndex, staff);
  for (const g of groups) {
    const ev = selectedComposerEvent(next, { measureIndex, staff, eventIndex: g.eventIndex });
    if (ev) ev.notation = { ...(ev.notation || {}), beam: g.beam };
  }
  return { state: next, groups };
}

export function createComposerEditingSummary(state, selectionRange = {}) {
  const box = createBoxSelection(state, selectionRange);
  const pitches = [];
  for (const item of box.items) {
    if (item.event?.pitches?.length) pitches.push(...item.event.pitches);
  }
  return {
    version: COMPOSER_MUSESCORE_EDITING_CORE_VERSION,
    selectedEvents: box.count,
    selectedMeasures: box.endMeasure - box.startMeasure + 1,
    pitchRange: pitches.length ? `${midiToLabel(Math.min(...pitches))}–${midiToLabel(Math.max(...pitches))}` : '—',
    canCopy: box.count > 0,
    canPaste: true
  };
}

export function deleteSelectionRange(state, selectionRange = {}) {
  const next = cloneComposerState(state);
  const box = createBoxSelection(next, selectionRange);
  for (const mi of Array.from(new Set(box.items.map((i) => i.measureIndex)))) {
    const staves = selectionRange.staff === 'both' ? [1, 2] : [Number(selectionRange.staff) || 1];
    for (const staff of staves) {
      if (next.measures?.[mi]?.events?.[staff]) next.measures[mi].events[staff] = [];
    }
  }
  return next;
}

export function dragSelectedNotePitch(state, selection = {}, targetMidi = 60) {
  const next = cloneComposerState(state);
  const ev = selectedComposerEvent(next, selection);
  if (!ev || ev.rest) return next;
  const midi = Math.max(21, Math.min(108, Number(targetMidi) || 60));
  ev.pitches = ev.pitches?.length > 1 ? ev.pitches.map((_, idx) => idx === 0 ? midi : _) : [midi];
  return next;
}

export function setSelectionSlurTie(state, selectionRange = {}, patch = {}) {
  const next = cloneComposerState(state);
  const box = createBoxSelection(next, selectionRange);
  box.items.forEach((item, idx) => {
    const ev = selectedComposerEvent(next, item);
    if (!ev || ev.rest) return;
    ev.notation = { ...(ev.notation || {}) };
    if (patch.slur) {
      if (idx === 0) ev.notation.slurStart = true;
      if (idx === box.items.length - 1) ev.notation.slurStop = true;
    }
    if (patch.tie) {
      if (idx === 0) ev.notation.tieStart = true;
      if (idx === box.items.length - 1) ev.notation.tieStop = true;
    }
  });
  return next;
}
