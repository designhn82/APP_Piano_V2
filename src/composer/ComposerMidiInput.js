// src/composer/ComposerMidiInput.js
// Composer MIDI Input v45: deterministic helpers for step input + simple live recording.

import { DURATION_OPTIONS, getDuration } from './ComposerEngine.js';

export const COMPOSER_MIDI_INPUT_VERSION = 45;

export const COMPOSER_INPUT_MODES = [
  { id: 'step', label: 'Step input', description: 'Bấm đàn MIDI để nhập nốt/hợp âm theo trường độ đang chọn.' },
  { id: 'record', label: 'Live record', description: 'Ghi nhanh theo thời gian, sau đó lượng tử hóa về trường độ gần nhất.' }
];

export function defaultComposerMidiSettings() {
  return {
    enabled: false,
    mode: 'step',
    chordWindowMs: 90,
    autoStaff: true,
    splitPoint: 60,
    quantize: true,
    echoSound: true,
    metronome: false
  };
}

export function staffForMidi(midi, { autoStaff = true, selectedStaff = 1, splitPoint = 60 } = {}) {
  if (!autoStaff) return Number(selectedStaff) === 2 ? 2 : 1;
  return Number(midi) < Number(splitPoint || 60) ? 2 : 1;
}

export function nearestDurationIdFromTicks(ticks) {
  const value = Math.max(1, Number(ticks || 0));
  let best = DURATION_OPTIONS[2];
  let bestDelta = Infinity;
  for (const d of DURATION_OPTIONS) {
    const delta = Math.abs(d.ticks - value);
    if (delta < bestDelta) { best = d; bestDelta = delta; }
  }
  return best.id;
}

export function nearestDurationIdFromMs(ms, tempo = 90) {
  const quarterMs = 60000 / Math.max(30, Number(tempo || 90));
  const ticks = Math.max(1, (Number(ms || quarterMs) / quarterMs) * getDuration('quarter').ticks);
  return nearestDurationIdFromTicks(ticks);
}

export function createPendingChordBuffer() {
  return {
    staff: null,
    pitches: [],
    firstAt: 0,
    timer: null
  };
}

export function addMidiToPendingChord(buffer, { midi, staff, now = Date.now(), chordWindowMs = 90 } = {}) {
  const note = Number(midi);
  const s = Number(staff) === 2 ? 2 : 1;
  if (!Number.isFinite(note)) return { ...buffer, ready: false };
  const fresh = !buffer.firstAt || buffer.staff !== s || now - buffer.firstAt > chordWindowMs;
  const next = fresh
    ? { staff: s, pitches: [note], firstAt: now, timer: buffer.timer || null }
    : { ...buffer, staff: s, pitches: Array.from(new Set([...(buffer.pitches || []), note])).sort((a, b) => a - b) };
  return { ...next, ready: false };
}

export function summarizeComposerMidiInput(settings = {}, connected = false) {
  const safe = { ...defaultComposerMidiSettings(), ...settings };
  return {
    version: COMPOSER_MIDI_INPUT_VERSION,
    connected: Boolean(connected),
    mode: safe.mode,
    autoStaff: Boolean(safe.autoStaff),
    splitPoint: Number(safe.splitPoint || 60),
    chordWindowMs: Number(safe.chordWindowMs || 90),
    quantize: Boolean(safe.quantize),
    status: connected ? 'Composer MIDI sẵn sàng' : 'Chưa kết nối MIDI cho Composer'
  };
}
