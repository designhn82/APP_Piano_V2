// src/practice/PracticeInteractionController.js
// Phase 8: Controller thực chiến cho Practice Pro.
// Mục tiêu:
// - Nối handMode vào expected notes thật.
// - Chặn double-hit cùng nốt.
// - Tự advance khi đủ nốt/hợp âm.
// - Tự finish khi hết bài.
// - Dùng chung cho Course và XML Library.
// File này KHÔNG phụ thuộc React.

import {
  HAND_MODE,
  buildHandQueue,
  expectedPitchesForHandStep
} from "./HandIndependenceTrainer.js";

export { HAND_MODE };

import {
  createEmptyHeatmap,
  addHeatmapEvent,
  buildWeakPassageSuggestion,
  heatmapSummaryText,
  weakestMeasures
} from "./PracticeHeatmap.js";

export const PRACTICE_RUN_STATUS = Object.freeze({
  IDLE: "idle",
  RUNNING: "running",
  FINISHED: "finished"
});

export function createInteractionState(overrides = {}) {
  return {
    status: PRACTICE_RUN_STATUS.IDLE,
    source: "library",
    handMode: HAND_MODE.BOTH,
    stepIndex: 0,
    hitPitches: [],
    expectedPitches: [],
    correct: 0,
    wrong: 0,
    partial: 0,
    attempts: 0,
    score: 0,
    streak: 0,
    bestStreak: 0,
    startedAt: null,
    finishedAt: null,
    feedback: "Sẵn sàng luyện tập",
    heatmap: createEmptyHeatmap(),
    lastInputKey: "",
    lastInputAt: 0,
    doubleHitMs: 80,
    autoFinish: true,
    ...overrides
  };
}

export function getQueue(events = [], handMode = HAND_MODE.BOTH) {
  return buildHandQueue(events || [], handMode);
}

export function getCurrentStep(events = [], state) {
  const queue = getQueue(events, state?.handMode || HAND_MODE.BOTH);
  if (!queue.length) return null;
  const idx = Math.max(0, Math.min(Number(state?.stepIndex || 0), queue.length - 1));
  return queue[idx] || null;
}

export function getExpectedForState(events = [], state) {
  return expectedPitchesForHandStep(getCurrentStep(events, state));
}

export function currentMeasureForStep(step) {
  return (
    step?.measureNumber ??
    step?.measure ??
    step?.displayMeasureNumber ??
    step?.displayMeasureIndex ??
    "?"
  );
}

export function startInteraction(events = [], options = {}) {
  const handMode = options.handMode || HAND_MODE.BOTH;
  const queue = getQueue(events, handMode);
  const first = queue[0] || null;

  return createInteractionState({
    ...options,
    status: PRACTICE_RUN_STATUS.RUNNING,
    handMode,
    stepIndex: 0,
    hitPitches: [],
    expectedPitches: expectedPitchesForHandStep(first),
    startedAt: new Date().toISOString(),
    finishedAt: null,
    feedback: queue.length
      ? `Bắt đầu luyện ${handMode === HAND_MODE.RIGHT ? "tay phải" : handMode === HAND_MODE.LEFT ? "tay trái" : "hai tay"}`
      : "Không có nốt phù hợp để luyện"
  });
}

export function stopInteraction(state, feedback = "Đã dừng luyện tập") {
  return {
    ...state,
    status: PRACTICE_RUN_STATUS.IDLE,
    hitPitches: [],
    expectedPitches: [],
    feedback
  };
}

export function finishInteraction(state, feedback) {
  const attempts = Math.max(1, state?.attempts || 0);
  const score = Math.round(((state?.correct || 0) / attempts) * 100);
  const weak = buildWeakPassageSuggestion(state?.heatmap);

  return {
    ...state,
    status: PRACTICE_RUN_STATUS.FINISHED,
    finishedAt: new Date().toISOString(),
    hitPitches: [],
    expectedPitches: [],
    score,
    feedback: feedback || `Hoàn thành: ${score}%${weak?.hasSuggestion ? ` · ${weak.message}` : ""}`
  };
}

export function changeHandMode(events = [], state, handMode = HAND_MODE.BOTH) {
  const queue = getQueue(events, handMode);
  const first = queue[0] || null;
  return {
    ...state,
    handMode,
    stepIndex: 0,
    hitPitches: [],
    expectedPitches: expectedPitchesForHandStep(first),
    feedback:
      handMode === HAND_MODE.RIGHT ? "Chuyển sang luyện tay phải" :
      handMode === HAND_MODE.LEFT ? "Chuyển sang luyện tay trái" :
      "Chuyển sang luyện hai tay"
  };
}

export function isDuplicateInput(state, midi, now = performance.now?.() || Date.now()) {
  const key = `${state?.stepIndex || 0}:${midi}`;
  return state?.lastInputKey === key && now - (state?.lastInputAt || 0) < (state?.doubleHitMs || 80);
}

export function pitchName(midi) {
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const n = Number(midi);
  if (!Number.isFinite(n)) return String(midi);
  return `${names[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`;
}

export function describePitches(pitches = []) {
  return (pitches || []).map(pitchName).join(" + ");
}

export function applyMidiHit(events = [], state, midi, options = {}) {
  if (!state || state.status !== PRACTICE_RUN_STATUS.RUNNING) {
    return { state, advanced: false, finished: false, accepted: false };
  }

  const now = options.now || (performance.now?.() || Date.now());
  if (isDuplicateInput(state, midi, now)) {
    return {
      state: {
        ...state,
        feedback: `Bỏ qua double-hit ${pitchName(midi)}`
      },
      advanced: false,
      finished: false,
      accepted: false
    };
  }

  const step = getCurrentStep(events, state);
  const expected = expectedPitchesForHandStep(step);
  const measureNumber = currentMeasureForStep(step);
  const note = Number(midi);

  if (!expected.length) {
    const next = advanceStep(events, {
      ...state,
      lastInputKey: `${state.stepIndex}:${midi}`,
      lastInputAt: now
    });
    return { state: next, advanced: true, finished: next.status === PRACTICE_RUN_STATUS.FINISHED, accepted: false };
  }

  const hitSet = new Set((state.hitPitches || []).map(Number));
  const expectedSet = new Set(expected.map(Number));
  const inputKey = `${state.stepIndex}:${midi}`;

  if (!expectedSet.has(note)) {
    const ev = {
      type: "wrong",
      correct: false,
      midi: note,
      expected,
      extra: [note],
      missing: expected.filter((p) => !hitSet.has(p)),
      measureNumber,
      timing: options.timing || "onTime"
    };

    return {
      state: {
        ...state,
        wrong: (state.wrong || 0) + 1,
        attempts: (state.attempts || 0) + 1,
        streak: 0,
        heatmap: addHeatmapEvent(state.heatmap, ev),
        lastInputKey: inputKey,
        lastInputAt: now,
        feedback: `Sai ${pitchName(note)} · Cần ${describePitches(expected)}`
      },
      advanced: false,
      finished: false,
      accepted: true
    };
  }

  hitSet.add(note);
  const nextHit = Array.from(hitSet).sort((a, b) => a - b);
  const missing = expected.filter((p) => !hitSet.has(Number(p)));

  if (missing.length) {
    return {
      state: {
        ...state,
        partial: (state.partial || 0) + 1,
        hitPitches: nextHit,
        lastInputKey: inputKey,
        lastInputAt: now,
        feedback: `Đúng một phần · Thiếu ${describePitches(missing)}`
      },
      advanced: false,
      finished: false,
      accepted: true
    };
  }

  const ev = {
    type: "correct",
    correct: true,
    expected,
    missing: [],
    extra: [],
    measureNumber,
    timing: options.timing || "onTime"
  };

  const streak = (state.streak || 0) + 1;
  const updated = {
    ...state,
    correct: (state.correct || 0) + 1,
    attempts: (state.attempts || 0) + 1,
    streak,
    bestStreak: Math.max(state.bestStreak || 0, streak),
    hitPitches: [],
    heatmap: addHeatmapEvent(state.heatmap, ev),
    lastInputKey: inputKey,
    lastInputAt: now,
    feedback: `Đúng ${describePitches(expected)}`
  };

  const next = advanceStep(events, updated);
  return {
    state: next,
    advanced: true,
    finished: next.status === PRACTICE_RUN_STATUS.FINISHED,
    accepted: true
  };
}

export function advanceStep(events = [], state) {
  const queue = getQueue(events, state.handMode);
  if (!queue.length) return finishInteraction(state, "Không có dữ liệu bài luyện.");

  const current = Number(state.stepIndex || 0);
  if (current >= queue.length - 1) {
    return state.autoFinish ? finishInteraction(state) : state;
  }

  const nextIndex = current + 1;
  const nextStep = queue[nextIndex];

  return {
    ...state,
    stepIndex: nextIndex,
    expectedPitches: expectedPitchesForHandStep(nextStep),
    hitPitches: []
  };
}

export function previousStep(events = [], state) {
  const queue = getQueue(events, state.handMode);
  if (!queue.length) return state;
  const nextIndex = Math.max(0, Number(state.stepIndex || 0) - 1);
  return {
    ...state,
    status: PRACTICE_RUN_STATUS.RUNNING,
    stepIndex: nextIndex,
    expectedPitches: expectedPitchesForHandStep(queue[nextIndex]),
    hitPitches: [],
    feedback: `Quay lại bước ${nextIndex + 1}/${queue.length}`
  };
}

export function jumpToStep(events = [], state, stepIndex = 0) {
  const queue = getQueue(events, state.handMode);
  if (!queue.length) return state;
  const idx = Math.max(0, Math.min(Number(stepIndex) || 0, queue.length - 1));
  return {
    ...state,
    status: PRACTICE_RUN_STATUS.RUNNING,
    stepIndex: idx,
    expectedPitches: expectedPitchesForHandStep(queue[idx]),
    hitPitches: [],
    feedback: `Nhảy tới bước ${idx + 1}/${queue.length}`
  };
}

export function buildInteractionReport(state) {
  const attempts = Math.max(1, state?.attempts || 0);
  const accuracy = Math.round(((state?.correct || 0) / attempts) * 100);
  const weak = weakestMeasures(state?.heatmap, 5);
  const suggestion = buildWeakPassageSuggestion(state?.heatmap);

  return {
    score: state?.score || accuracy,
    accuracy,
    correct: state?.correct || 0,
    wrong: state?.wrong || 0,
    attempts: state?.attempts || 0,
    bestStreak: state?.bestStreak || 0,
    handMode: state?.handMode || HAND_MODE.BOTH,
    startedAt: state?.startedAt,
    finishedAt: state?.finishedAt,
    heatmapText: heatmapSummaryText(state?.heatmap),
    weakMeasures: weak,
    suggestion
  };
}
