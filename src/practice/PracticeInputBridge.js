// src/practice/PracticeInputBridge.js
// Phase 9: Bridge nối MIDI / phím ảo / keyboard vào Practice Pro Controller.
// Mục tiêu:
// - Một đường input duy nhất cho tất cả nguồn: virtual, MIDI, computer keyboard.
// - Chặn double trigger.
// - Gọi PracticeInteractionController để kiểm tra đúng/sai.
// - Không phá Practice Engine v2 cũ.
// - Có thể dùng song song với startPracticeStepMode() hiện tại.

import {
  applyMidiHit,
  buildInteractionReport,
  PRACTICE_RUN_STATUS
} from "./PracticeInteractionController.js";

export const INPUT_SOURCE = Object.freeze({
  VIRTUAL: "virtual",
  MIDI: "midi",
  COMPUTER: "computer",
  MICROPHONE: "microphone"
});

export function createInputBridgeState(overrides = {}) {
  return {
    enabled: true,
    lastMidi: null,
    lastSource: null,
    lastAt: 0,
    duplicateWindowMs: 70,
    accepted: 0,
    ignored: 0,
    wrong: 0,
    correct: 0,
    finished: false,
    ...overrides
  };
}

export function shouldIgnoreDuplicateInput(bridgeState, midi, source, now = performance.now?.() || Date.now()) {
  if (!bridgeState?.enabled) return true;
  return (
    Number(bridgeState.lastMidi) === Number(midi) &&
    bridgeState.lastSource === source &&
    now - (bridgeState.lastAt || 0) < (bridgeState.duplicateWindowMs || 70)
  );
}

export function normalizeMidiNumber(midi) {
  const n = Number(midi);
  if (!Number.isFinite(n)) return null;
  if (n < 0 || n > 127) return null;
  return Math.round(n);
}

export function routePracticeInput({
  events = [],
  practiceState,
  setPracticeState,
  bridgeState,
  setBridgeState,
  midi,
  source = INPUT_SOURCE.VIRTUAL,
  timing = "onTime",
  onAdvanced = () => {},
  onFinished = () => {},
  onWrong = () => {},
  onAccepted = () => {}
}) {
  const note = normalizeMidiNumber(midi);
  const now = performance.now?.() || Date.now();

  if (note === null) {
    setBridgeState?.({
      ...(bridgeState || createInputBridgeState()),
      ignored: (bridgeState?.ignored || 0) + 1
    });
    return { ok: false, reason: "invalid-midi" };
  }

  if (!practiceState || practiceState.status !== PRACTICE_RUN_STATUS.RUNNING) {
    return { ok: false, reason: "practice-not-running" };
  }

  if (shouldIgnoreDuplicateInput(bridgeState, note, source, now)) {
    setBridgeState?.({
      ...(bridgeState || createInputBridgeState()),
      ignored: (bridgeState?.ignored || 0) + 1,
      lastMidi: note,
      lastSource: source,
      lastAt: now
    });
    return { ok: false, reason: "duplicate" };
  }

  const result = applyMidiHit(events, practiceState, note, { now, timing, source });
  const nextPracticeState = result.state;

  setPracticeState?.(nextPracticeState);

  const nextBridge = {
    ...(bridgeState || createInputBridgeState()),
    lastMidi: note,
    lastSource: source,
    lastAt: now,
    accepted: (bridgeState?.accepted || 0) + (result.accepted ? 1 : 0),
    ignored: bridgeState?.ignored || 0,
    wrong: (bridgeState?.wrong || 0) + (result.accepted && !result.advanced ? 1 : 0),
    correct: (bridgeState?.correct || 0) + (result.advanced ? 1 : 0),
    finished: result.finished
  };

  setBridgeState?.(nextBridge);

  if (result.accepted) onAccepted({ midi: note, source, result, state: nextPracticeState });
  if (result.accepted && !result.advanced) onWrong({ midi: note, source, result, state: nextPracticeState });
  if (result.advanced && !result.finished) onAdvanced({ midi: note, source, result, state: nextPracticeState });
  if (result.finished) onFinished(buildInteractionReport(nextPracticeState));

  return {
    ok: true,
    result,
    practiceState: nextPracticeState,
    bridgeState: nextBridge
  };
}

export function midiMessageToNote(event) {
  const data = event?.data || [];
  const status = data[0];
  const note = data[1];
  const velocity = data[2] ?? 0;
  const command = status & 0xf0;

  if (command === 0x90 && velocity > 0) {
    return { type: "noteon", note, velocity };
  }

  if (command === 0x80 || (command === 0x90 && velocity === 0)) {
    return { type: "noteoff", note, velocity: 0 };
  }

  if (command === 0xb0 && note === 64) {
    return { type: "pedal", value: velocity, on: velocity >= 64 };
  }

  return { type: "other", data };
}

export function computerKeyToMidi(code) {
  // Layout đơn giản để test khi chưa có MIDI.
  // Hàng A-S-D-F-G-H-J tương ứng C-D-E-F-G-A-B quanh C4.
  const map = {
    KeyA: 60,
    KeyS: 62,
    KeyD: 64,
    KeyF: 65,
    KeyG: 67,
    KeyH: 69,
    KeyJ: 71,
    KeyK: 72,
    KeyW: 61,
    KeyE: 63,
    KeyT: 66,
    KeyY: 68,
    KeyU: 70
  };
  return map[code] ?? null;
}
