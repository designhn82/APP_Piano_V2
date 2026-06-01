// src/composer/hybrid/HybridStaffHitTest.js
// v188 — True Staff Hit-Test & Note Placement
// One reliable geometry path for click, drag/drop, ghost preview and command insertion.

import { getTimeSignature, getDuration, midiToLabel } from '../ComposerEngine.js';
import { measureGeometryFromItem, resolveSystemMeasureAt } from '../ComposerStaffInteractionGeometry.js';

export const HYBRID_STAFF_HIT_TEST_VERSION = 'v188-true-staff-hit-test-note-placement';

const STEPS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, Number(value)));
}

function diatonicIndex(note = {}) {
  const step = String(note.step || 'C').toUpperCase();
  return (Number(note.octave ?? 4) * 7) + Math.max(0, STEPS.indexOf(step));
}

function noteFromDiatonicIndex(index = 0) {
  const safe = Math.round(Number(index) || 0);
  const octave = Math.floor(safe / 7);
  const step = STEPS[((safe % 7) + 7) % 7];
  return { step, octave };
}

function naturalMidi(note = {}) {
  return (Number(note.octave ?? 4) + 1) * 12 + (PC[String(note.step || 'C').toUpperCase()] ?? 0);
}

export function activeClefForStaff(state = {}, measureIndex = 0, staff = 1) {
  let clef = Number(staff) === 2 ? 'F4' : 'G2';
  const max = Math.max(0, Math.min(Number(measureIndex) || 0, (state.measures || []).length - 1));
  for (let i = 0; i <= max; i += 1) {
    const structure = state?.measures?.[i]?.structure || {};
    const value = Number(staff) === 2 ? structure.clef2 : structure.clef1;
    if (value) clef = String(value).toUpperCase();
  }
  return clef;
}

function topLineNoteForClef(clef = 'G2', staff = 1) {
  const c = String(clef || '').toUpperCase();
  if (c === 'F4' || c.includes('BASS') || (Number(staff) === 2 && !c.startsWith('C'))) return { step: 'A', octave: 3 };
  if (c === 'C3' || c.includes('ALTO')) return { step: 'G', octave: 4 };
  if (c === 'C4' || c.includes('TENOR')) return { step: 'E', octave: 4 };
  if (c === 'C1' || c.includes('SOPRANO')) return { step: 'E', octave: 5 };
  if (c === 'G1') return { step: 'C', octave: 6 };
  return { step: 'F', octave: 5 };
}

export function pitchFromStaffY(localY = 0, staff = 1, clef = null, options = {}) {
  const lineGap = num(options.lineGap, 7.2);
  const topY = Number(staff) === 2 ? num(options.bassY, 130) : num(options.trebleY, 52);
  const topLine = topLineNoteForClef(clef || (Number(staff) === 2 ? 'F4' : 'G2'), staff);
  const halfSteps = Math.round((topY - num(localY, topY)) / Math.max(1, lineGap / 2));
  const note = noteFromDiatonicIndex(diatonicIndex(topLine) + halfSteps);
  let midi = naturalMidi(note);
  if (options.sharp) midi += 1;
  if (options.flat) midi -= 1;
  midi = clamp(Math.round(midi), num(options.minMidi, 21), num(options.maxMidi, 108));
  return {
    midi,
    label: midiToLabel(midi),
    step: note.step,
    octave: note.octave,
    clef: clef || (Number(staff) === 2 ? 'F4' : 'G2'),
    staff,
    snappedY: topY - (diatonicIndex(note) - diatonicIndex(topLine)) * (lineGap / 2),
    accidental: options.sharp ? 'sharp' : options.flat ? 'flat' : ''
  };
}

function staffBand(localY = 0, options = {}) {
  const y = num(localY, 0);
  const lineGap = num(options.lineGap, 7.2);
  const trebleTop = num(options.trebleY, 52);
  const bassTop = num(options.bassY, 130);
  const pad = Math.max(10, lineGap * 2.2);
  const trebleBand = { staff: 1, top: trebleTop - pad, bottom: trebleTop + lineGap * 4 + pad, center: trebleTop + lineGap * 2 };
  const bassBand = { staff: 2, top: bassTop - pad, bottom: bassTop + lineGap * 4 + pad, center: bassTop + lineGap * 2 };
  const inTreble = y >= trebleBand.top && y <= trebleBand.bottom;
  const inBass = y >= bassBand.top && y <= bassBand.bottom;
  if (inTreble && !inBass) return { ...trebleBand, ok: true, reason: 'treble-band' };
  if (inBass && !inTreble) return { ...bassBand, ok: true, reason: 'bass-band' };
  const chosen = Math.abs(y - trebleBand.center) <= Math.abs(y - bassBand.center) ? trebleBand : bassBand;
  return { ...chosen, ok: inTreble || inBass, reason: inTreble || inBass ? 'overlap-nearest' : 'outside-staff-band' };
}

function ticksForMeasure(state = {}, measureIndex = 0) {
  let ts = state?.timeSignature || '4/4';
  for (let i = 0; i <= Math.max(0, Number(measureIndex) || 0); i += 1) {
    const next = state?.measures?.[i]?.structure?.timeSignature;
    if (next) ts = next;
  }
  return getTimeSignature(ts).measureTicks;
}

function snapTickFromRatio(beatRatio = 0, durationId = 'quarter', capacityTicks = 3840) {
  const durationTicks = getDuration(durationId || 'quarter')?.ticks || getDuration('quarter').ticks;
  const raw = clamp(beatRatio, 0, 1) * capacityTicks;
  const snap = Math.round(raw / Math.max(1, durationTicks)) * durationTicks;
  return clamp(snap, 0, Math.max(0, capacityTicks - durationTicks));
}

function insertIndexFromTick(events = [], tick = 0) {
  const t = Math.max(0, Number(tick) || 0);
  if (!events.length) return 0;
  for (let i = 0; i < events.length; i += 1) {
    const evTick = Number.isFinite(events[i]?.tick) ? Number(events[i].tick) : events.slice(0, i).reduce((sum, ev) => sum + (getDuration(ev.durationId || 'quarter')?.ticks || ev.duration || ev.ticks || 0), 0);
    if (t <= evTick) return i;
  }
  return events.length;
}

function nearestEventIndexFromX(layoutItems = [], x = 0, tolerance = 18) {
  let best = { index: null, distance: Infinity, item: null };
  for (const it of layoutItems || []) {
    const cx = num(it?.x, num(it?.bbox?.cx, NaN));
    if (!Number.isFinite(cx)) continue;
    const d = Math.abs(num(x, 0) - cx);
    if (d < best.distance) best = { index: Number.isInteger(it.index) ? it.index : null, distance: d, item: it };
  }
  return best.distance <= tolerance ? best : { index: null, distance: best.distance, item: best.item };
}

export function resolveTrueStaffHitTarget(state = {}, system = [], point = {}, options = {}) {
  const x = num(point.x, 0);
  const y = num(point.y, 0);
  const measureTarget = resolveSystemMeasureAt(system, x, options);
  const measureIndex = Number.isInteger(measureTarget.item?.measureIndex) ? measureTarget.item.measureIndex : measureTarget.idx;
  const measureGeometry = measureGeometryFromItem(measureTarget.item || {}, { x0: measureTarget.x0, width: measureTarget.width });
  const band = staffBand(y, options);
  const staff = band.staff;
  const clef = activeClefForStaff(state, measureIndex, staff);
  const pitchInfo = pitchFromStaffY(y, staff, clef, { ...options, sharp: options.sharp, flat: options.flat });
  const inMeasure = measureTarget.idx >= 0 && Boolean(measureTarget.item);
  const inNotationX = x >= measureGeometry.notationX0 && x <= measureGeometry.notationX1;
  const inOpening = x < measureGeometry.notationX0;
  const inRightInset = x > measureGeometry.notationX1;
  const beatRatio = clamp((x - measureGeometry.notationX0) / Math.max(1, measureGeometry.notationWidth), 0, 1);
  const durationId = options.durationId || 'quarter';
  const capacityTicks = ticksForMeasure(state, measureIndex);
  const tick = snapTickFromRatio(beatRatio, durationId, capacityTicks);
  const measure = state?.measures?.[measureIndex] || measureTarget.item?.measure || null;
  const events = measure?.events?.[staff] || [];
  const insertIndex = insertIndexFromTick(events, tick);
  const layoutItems = measureTarget.item?.layout?.[staff] || [];
  const nearestEvent = nearestEventIndexFromX(layoutItems, x, num(options.eventHitTolerance, 18));
  const eventIndex = nearestEvent.index;
  const role = !inMeasure ? 'outside-system' : inOpening ? 'opening-non-notation' : inRightInset ? 'right-inset' : !band.ok ? 'outside-staff' : 'notation';
  const okForNotePlacement = inMeasure && inNotationX && band.ok;
  return {
    version: HYBRID_STAFF_HIT_TEST_VERSION,
    ok: okForNotePlacement,
    role,
    reason: okForNotePlacement ? 'notation-staff-hit' : role,
    measureIndex,
    staff,
    clef,
    pitch: pitchInfo.midi,
    pitchInfo,
    eventIndex,
    insertIndex,
    tick,
    capacityTicks,
    beatRatio,
    localX: x,
    localY: y,
    measureX: measureGeometry.notationX0,
    measureWidth: measureGeometry.notationWidth,
    measureFrameX: measureGeometry.x0,
    measureFrameWidth: measureGeometry.width,
    notationX0: measureGeometry.notationX0,
    notationWidth: measureGeometry.notationWidth,
    notationX1: measureGeometry.notationX1,
    snappedX: measureGeometry.notationX0 + (tick / Math.max(1, capacityTicks)) * measureGeometry.notationWidth,
    snappedY: pitchInfo.snappedY,
    nearestEvent,
    staffBand: band,
    measure: measureTarget.item?.measure || measure,
    item: measureTarget.item || null
  };
}

export function describeTrueStaffHitTarget(target = {}) {
  if (!target?.ok) return `Hit-test v188: ${target.reason || 'không đặt được'} · ô ${(target.measureIndex ?? 0) + 1}`;
  return `Hit-test v188: ${target.pitchInfo?.label || target.pitch} · ô ${target.measureIndex + 1} · staff ${target.staff} · beat ${Math.round((target.beatRatio || 0) * 100)}%`;
}

export function buildTrueStaffPreview(target = {}, tool = null) {
  if (!target || !target.ok) return null;
  const type = String(tool?.type || 'note');
  return {
    valid: true,
    version: HYBRID_STAFF_HIT_TEST_VERSION,
    kind: type === 'rest' ? 'ghost-rest' : type === 'note' || !tool ? 'ghost-note' : 'measure-target',
    x: target.snappedX,
    y: target.snappedY,
    staff: target.staff,
    measureIndex: target.measureIndex,
    measureX: target.measureX,
    measureWidth: target.measureWidth,
    pitch: target.pitch,
    pitchInfo: target.pitchInfo,
    beatRatio: target.beatRatio,
    tick: target.tick,
    tool
  };
}

export function targetToDropPayload(target = {}, tool = null, source = 'true-staff-hit-test-v188') {
  return {
    tool,
    measureIndex: target.measureIndex,
    staff: target.staff,
    eventIndex: target.eventIndex,
    insertIndex: target.insertIndex,
    tick: target.tick,
    beatRatio: target.beatRatio,
    pitch: target.pitch,
    pitchInfo: target.pitchInfo,
    measureX: target.measureX,
    measureWidth: target.measureWidth,
    localX: target.localX,
    localY: target.localY,
    source,
    hitTest: {
      version: HYBRID_STAFF_HIT_TEST_VERSION,
      role: target.role,
      ok: target.ok,
      clef: target.clef,
      snappedX: target.snappedX,
      snappedY: target.snappedY,
      notationX0: target.notationX0,
      notationWidth: target.notationWidth
    }
  };
}
