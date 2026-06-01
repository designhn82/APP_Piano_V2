// src/composer/ComposerDirectStaffEntry.js
// Score Studio Pro v53: direct staff note entry helpers.
// Converts staff click position into a diatonic piano pitch and inserts it into Composer State.

import {
  createEventId,
  ensureMeasure,
  getDuration,
  measureRemainingTicks,
  midiToLabel,
  normalizeComposerState
} from "./ComposerEngine.js";

export const COMPOSER_DIRECT_STAFF_ENTRY_VERSION = 53;

const NOTE_TO_MIDI = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11
};
const DIATONIC = ["C", "D", "E", "F", "G", "A", "B"];

function noteToMidi({ step = "C", octave = 4 } = {}) {
  return (Number(octave) + 1) * 12 + (NOTE_TO_MIDI[step] ?? 0);
}

function moveDiatonic(note, delta = 0) {
  let stepIndex = DIATONIC.indexOf(note.step || "C");
  if (stepIndex < 0) stepIndex = 0;
  let octave = Number(note.octave ?? 4);
  let raw = stepIndex + Number(delta || 0);
  while (raw < 0) { raw += 7; octave -= 1; }
  while (raw >= 7) { raw -= 7; octave += 1; }
  return { step: DIATONIC[raw], octave };
}

export function pitchFromStaffPointer({ staff = 1, clientY = 0, staffRect = null, sharp = false, flat = false } = {}) {
  const rect = staffRect || { top: 0, height: 56 };
  // Matches .composer-v47-lines CSS: top: 9px, line spacing roughly 9px.
  const topLineY = rect.top + 10;
  const halfStepY = 4.5;
  const position = Math.round((Number(clientY || 0) - topLineY) / halfStepY);
  // Treble top staff line = F5. Bass top staff line = A3.
  const anchor = Number(staff) === 2 ? { step: "A", octave: 3 } : { step: "F", octave: 5 };
  const natural = moveDiatonic(anchor, -position);
  let midi = noteToMidi(natural);
  if (sharp) midi += 1;
  if (flat) midi -= 1;
  midi = Math.max(21, Math.min(108, midi));
  return {
    midi,
    label: midiToLabel(midi),
    staff: Number(staff) === 2 ? 2 : 1,
    staffPosition: position,
    accidental: sharp ? "sharp" : flat ? "flat" : "natural"
  };
}

export function eventIndexFromStaffPointer({ clientX = 0, staffRect = null, eventCount = 0 } = {}) {
  const rect = staffRect || { left: 0, width: 1 };
  const contentLeft = rect.left + 48;
  const contentWidth = Math.max(1, rect.width - 58);
  const ratio = Math.max(0, Math.min(1, (Number(clientX || 0) - contentLeft) / contentWidth));
  return Math.max(0, Math.min(Number(eventCount || 0), Math.round(ratio * Number(eventCount || 0))));
}

function cleanNotation(raw = {}) {
  const out = { ...(raw || {}) };
  Object.keys(out).forEach((k) => {
    if (out[k] === "" || out[k] === false || out[k] == null) delete out[k];
  });
  return out;
}

export function insertDirectStaffNote(state, {
  measureIndex = 0,
  staff = 1,
  eventIndex = null,
  pitch = 60,
  durationId = "quarter",
  notation = {},
  velocity = 88
} = {}) {
  let next = ensureMeasure(state, Math.max(0, Number(measureIndex || 0)));
  const s = Number(staff) === 2 ? 2 : 1;
  const mi = Math.max(0, Number(measureIndex || 0));
  const dur = getDuration(durationId);
  let remaining = measureRemainingTicks(next, mi, s);
  if (remaining <= 0) {
    next.measures.push({ number: next.measures.length + 1, structure: {}, events: { 1: [], 2: [] } });
    return insertDirectStaffNote(next, { measureIndex: next.measures.length - 1, staff: s, eventIndex: null, pitch, durationId, notation, velocity });
  }
  const ev = {
    id: createEventId("direct"),
    rest: false,
    pitches: [Math.max(21, Math.min(108, Number(pitch || 60)))],
    duration: Math.min(dur.ticks, Math.max(1, remaining)),
    durationId,
    velocity: Number(velocity || 88),
    notation: cleanNotation(notation)
  };
  const list = next.measures[mi].events[s] || [];
  const idx = Number.isInteger(eventIndex) ? Math.max(0, Math.min(eventIndex, list.length)) : list.length;
  next.measures[mi].events[s] = [...list.slice(0, idx), ev, ...list.slice(idx)];
  return normalizeComposerState(next);
}
