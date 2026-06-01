// src/practice/PracticeModeBridge.js
// Phase 7: Bridge nối Hand Mode + Loop + Heatmap vào UI mà không phá PlaybackLab.
// File này chỉ dùng pure state helpers, không phụ thuộc React.

import {
  HAND_MODE,
  buildHandQueue,
  filterEventForHand,
  expectedPitchesForHandStep
} from "./HandIndependenceTrainer.js";

import {
  createLoopState,
  createMeasureLoop,
  shouldLoopAtTick,
  recordLoopAttempt,
  resetLoopProgress,
  disableLoop,
  loopCoachText
} from "./LoopSegmentTrainer.js";

import {
  createEmptyHeatmap,
  addHeatmapEvent,
  buildWeakPassageSuggestion,
  heatmapSummaryText,
  weakestMeasures
} from "./PracticeHeatmap.js";

export const PRACTICE_SOURCE = Object.freeze({
  COURSE: "course",
  LIBRARY: "library"
});

export const PRACTICE_STATUS = Object.freeze({
  IDLE: "idle",
  RUNNING: "running",
  FINISHED: "finished"
});

export function createPracticeBridgeState(overrides = {}) {
  return {
    source: PRACTICE_SOURCE.LIBRARY,
    status: PRACTICE_STATUS.IDLE,
    handMode: HAND_MODE.BOTH,
    stepIndex: 0,
    hitPitches: [],
    expectedPitches: [],
    startedAt: null,
    finishedAt: null,
    score: 0,
    correct: 0,
    wrong: 0,
    attempts: 0,
    heatmap: createEmptyHeatmap(),
    loop: createLoopState(),
    lastFeedback: "Sẵn sàng luyện tập",
    autoWait: false,
    autoFinish: true,
    ...overrides
  };
}

export function startPracticeBridge(state, options = {}) {
  return {
    ...createPracticeBridgeState(state),
    ...options,
    status: PRACTICE_STATUS.RUNNING,
    startedAt: new Date().toISOString(),
    finishedAt: null,
    stepIndex: Number(options.stepIndex ?? state?.stepIndex ?? 0),
    hitPitches: [],
    lastFeedback: options.feedback || "Đang luyện tập"
  };
}

export function finishPracticeBridge(state, options = {}) {
  const attempts = Math.max(1, state?.attempts || 0);
  const score = Number.isFinite(options.score)
    ? options.score
    : Math.round(((state?.correct || 0) / attempts) * 100);

  return {
    ...state,
    status: PRACTICE_STATUS.FINISHED,
    finishedAt: new Date().toISOString(),
    score,
    hitPitches: [],
    expectedPitches: [],
    lastFeedback: options.feedback || `Hoàn thành bài luyện tập: ${score}%`
  };
}

export function stopPracticeBridge(state, feedback = "Đã dừng luyện tập") {
  return {
    ...state,
    status: PRACTICE_STATUS.IDLE,
    hitPitches: [],
    expectedPitches: [],
    lastFeedback: feedback
  };
}

export function setHandMode(state, handMode = HAND_MODE.BOTH) {
  return {
    ...state,
    handMode,
    stepIndex: 0,
    hitPitches: [],
    expectedPitches: [],
    lastFeedback:
      handMode === HAND_MODE.RIGHT ? "Chế độ: luyện tay phải" :
      handMode === HAND_MODE.LEFT ? "Chế độ: luyện tay trái" :
      "Chế độ: luyện hai tay"
  };
}

export function getPracticeQueue(events = [], handMode = HAND_MODE.BOTH) {
  return buildHandQueue(events, handMode);
}

export function getStepForMode(events = [], stepIndex = 0, handMode = HAND_MODE.BOTH) {
  const queue = getPracticeQueue(events, handMode);
  if (!queue.length) return null;
  return queue[Math.max(0, Math.min(stepIndex, queue.length - 1))];
}

export function getExpectedPitches(events = [], stepIndex = 0, handMode = HAND_MODE.BOTH) {
  return expectedPitchesForHandStep(getStepForMode(events, stepIndex, handMode));
}

export function isCorrectPitchSet(hitPitches = [], expectedPitches = []) {
  const hit = new Set((hitPitches || []).map(Number));
  return (expectedPitches || []).every((p) => hit.has(Number(p)));
}

export function applyPracticeHit(state, midi, context = {}) {
  const expected = (context.expectedPitches || state.expectedPitches || []).map(Number);
  const currentHit = new Set((state.hitPitches || []).map(Number));
  const note = Number(midi);

  if (!Number.isFinite(note) || !expected.length) {
    return {
      ...state,
      lastFeedback: "Không có nốt mục tiêu ở bước hiện tại"
    };
  }

  // Chặn double-hit cùng nốt ở cùng step.
  if (currentHit.has(note)) {
    return {
      ...state,
      lastFeedback: `Đã nhận nốt ${note}, chờ nốt còn thiếu`
    };
  }

  const correctNote = expected.includes(note);
  if (!correctNote) {
    const ev = {
      type: "wrong",
      correct: false,
      midi: note,
      expected,
      extra: [note],
      measureNumber: context.measureNumber,
      timing: context.timing || "onTime"
    };

    return {
      ...state,
      wrong: (state.wrong || 0) + 1,
      attempts: (state.attempts || 0) + 1,
      heatmap: addHeatmapEvent(state.heatmap, ev),
      lastFeedback: `Sai nốt ${note}. Cần: ${expected.join(" + ")}`
    };
  }

  currentHit.add(note);
  const nextHit = Array.from(currentHit).sort((a, b) => a - b);
  const complete = isCorrectPitchSet(nextHit, expected);

  if (!complete) {
    const missing = expected.filter((p) => !currentHit.has(p));
    return {
      ...state,
      hitPitches: nextHit,
      lastFeedback: `Đúng một phần. Thiếu: ${missing.join(" + ")}`
    };
  }

  const ev = {
    type: "correct",
    correct: true,
    expected,
    missing: [],
    extra: [],
    measureNumber: context.measureNumber,
    timing: context.timing || "onTime"
  };

  return {
    ...state,
    correct: (state.correct || 0) + 1,
    attempts: (state.attempts || 0) + 1,
    hitPitches: [],
    heatmap: addHeatmapEvent(state.heatmap, ev),
    lastFeedback: `Đúng: ${expected.join(" + ")}`
  };
}

export function nextPracticeStep(state, events = []) {
  const queue = getPracticeQueue(events, state.handMode);
  const nextIndex = Math.min((state.stepIndex || 0) + 1, Math.max(0, queue.length - 1));
  const finished = queue.length > 0 && nextIndex === state.stepIndex;

  if (finished && state.autoFinish) {
    return finishPracticeBridge(state);
  }

  const nextStep = queue[nextIndex];
  return {
    ...state,
    stepIndex: nextIndex,
    expectedPitches: expectedPitchesForHandStep(nextStep),
    hitPitches: []
  };
}

export function enableCurrentMeasureLoop(state, playbackMeasures = [], currentMeasure, options = {}) {
  const loop = createMeasureLoop(playbackMeasures, currentMeasure, currentMeasure, options);
  return {
    ...state,
    loop,
    lastFeedback: loop.enabled ? loopCoachText(loop) : loop.label
  };
}

export function disablePracticeLoop(state) {
  return {
    ...state,
    loop: disableLoop(state.loop),
    lastFeedback: "Đã tắt Loop"
  };
}

export function handleLoopEndIfNeeded(state, currentTick, seekToTick, accuracy = 100) {
  if (!shouldLoopAtTick(state.loop, currentTick)) return { state, didLoop: false };

  const nextLoop = recordLoopAttempt(state.loop, accuracy);
  if (typeof seekToTick === "function") {
    seekToTick(nextLoop.startTick);
  }

  return {
    didLoop: true,
    state: {
      ...state,
      loop: nextLoop,
      lastFeedback: loopCoachText(nextLoop)
    }
  };
}

export function practiceCoachSummary(state) {
  const weak = buildWeakPassageSuggestion(state?.heatmap);
  return {
    heatmap: heatmapSummaryText(state?.heatmap),
    suggestion: weak.message,
    weakest: weakestMeasures(state?.heatmap, 3)
  };
}

export { HAND_MODE, loopCoachText };
