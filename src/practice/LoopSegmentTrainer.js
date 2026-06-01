// src/practice/LoopSegmentTrainer.js
// Phase 6: A-B Loop / Measure Loop Trainer
// Dùng cho: luyện lại ô nhịp khó, tự lặp đoạn yếu, tăng tốc dần.

export function createLoopState(overrides = {}) {
  return {
    enabled: false,
    startTick: 0,
    endTick: 0,
    startMeasure: null,
    endMeasure: null,
    repeatsDone: 0,
    maxRepeats: 5,
    tempoRatio: 0.65,
    minTempoRatio: 0.5,
    maxTempoRatio: 1,
    rampStep: 0.05,
    passAccuracy: 90,
    label: "Loop đoạn khó",
    ...overrides
  };
}

export function getPlaybackMeasureAtTick(playbackMeasures = [], tick = 0) {
  return playbackMeasures.find((m) => tick >= m.start && tick < m.end) || null;
}

export function findMeasureRange(playbackMeasures = [], startMeasure, endMeasure = startMeasure) {
  if (!playbackMeasures.length) return null;

  const start = playbackMeasures.find((m) => {
    const n = m.measureNumber ?? m.number ?? m.displayMeasureIndex;
    return String(n) === String(startMeasure);
  });

  const end = [...playbackMeasures].reverse().find((m) => {
    const n = m.measureNumber ?? m.number ?? m.displayMeasureIndex;
    return String(n) === String(endMeasure);
  });

  if (!start || !end) return null;

  return {
    startTick: start.start,
    endTick: end.end,
    startMeasure,
    endMeasure
  };
}

export function createMeasureLoop(playbackMeasures = [], startMeasure, endMeasure = startMeasure, options = {}) {
  const range = findMeasureRange(playbackMeasures, startMeasure, endMeasure);
  if (!range) {
    return createLoopState({
      enabled: false,
      label: `Không tìm thấy ô nhịp ${startMeasure}`
    });
  }

  return createLoopState({
    enabled: true,
    ...range,
    label: startMeasure === endMeasure
      ? `Loop ô nhịp ${startMeasure}`
      : `Loop ô nhịp ${startMeasure}–${endMeasure}`,
    ...options
  });
}

export function createTickLoop(startTick, endTick, options = {}) {
  return createLoopState({
    enabled: true,
    startTick: Math.max(0, Number(startTick) || 0),
    endTick: Math.max(Number(startTick) + 1, Number(endTick) || Number(startTick) + 1),
    label: "A-B Loop",
    ...options
  });
}

export function shouldLoopAtTick(loopState, tick) {
  if (!loopState?.enabled) return false;
  if (!Number.isFinite(loopState.endTick) || loopState.endTick <= loopState.startTick) return false;
  return tick >= loopState.endTick;
}

export function recordLoopAttempt(loopState, accuracy = 0) {
  if (!loopState?.enabled) return loopState;

  const passed = accuracy >= (loopState.passAccuracy || 90);
  let tempoRatio = loopState.tempoRatio || 0.65;

  if (passed) {
    tempoRatio = Math.min(loopState.maxTempoRatio || 1, tempoRatio + (loopState.rampStep || 0.05));
  } else {
    tempoRatio = Math.max(loopState.minTempoRatio || 0.5, tempoRatio - (loopState.rampStep || 0.05));
  }

  return {
    ...loopState,
    repeatsDone: (loopState.repeatsDone || 0) + 1,
    tempoRatio,
    lastAccuracy: accuracy,
    lastPassed: passed
  };
}

export function loopCompleted(loopState) {
  if (!loopState?.enabled) return true;
  return (loopState.repeatsDone || 0) >= (loopState.maxRepeats || 5);
}

export function resetLoopProgress(loopState) {
  if (!loopState) return createLoopState();
  return {
    ...loopState,
    repeatsDone: 0,
    lastAccuracy: undefined,
    lastPassed: undefined
  };
}

export function disableLoop(loopState) {
  return {
    ...(loopState || createLoopState()),
    enabled: false
  };
}

export function loopCoachText(loopState) {
  if (!loopState?.enabled) return "Loop đang tắt.";
  const percent = Math.round((loopState.tempoRatio || 1) * 100);
  const rep = loopState.repeatsDone || 0;
  const max = loopState.maxRepeats || 5;
  return `${loopState.label}: lần ${rep}/${max}, tốc độ ${percent}%, mục tiêu ${loopState.passAccuracy || 90}%`;
}
