// src/practice/HandIndependenceTrainer.js
// Phase 6: Hand Independence Trainer
// Pure functions only. Safe to import without changing existing UI state.
// Mục tiêu: luyện tay phải, tay trái, rồi ghép hai tay giống app học đàn chuyên nghiệp.

export const HAND_MODE = Object.freeze({
  RIGHT: "right",
  LEFT: "left",
  BOTH: "both"
});

export const DRILL_STAGE = Object.freeze({
  PREVIEW_RIGHT: "preview_right",
  PRACTICE_RIGHT: "practice_right",
  PREVIEW_LEFT: "preview_left",
  PRACTICE_LEFT: "practice_left",
  PRACTICE_BOTH_SLOW: "practice_both_slow",
  PRACTICE_BOTH_TARGET: "practice_both_target",
  CHECKPOINT: "checkpoint"
});

function isRestNote(note) {
  return Boolean(note?.rest) || !Number.isFinite(Number(note?.pitch)) || Number(note?.pitch) <= 0;
}

export function noteHand(note) {
  if (!note || isRestNote(note)) return null;

  const explicit = String(note.hand || note.voiceHand || "").toLowerCase();
  if (explicit === "right" || explicit === "rh") return HAND_MODE.RIGHT;
  if (explicit === "left" || explicit === "lh") return HAND_MODE.LEFT;

  const staff = Number(note.staff ?? note.staffIndex ?? 1);
  if (staff === 2) return HAND_MODE.LEFT;
  return HAND_MODE.RIGHT;
}

export function filterNotesByHand(notes = [], hand = HAND_MODE.BOTH) {
  const clean = (notes || []).filter((n) => !isRestNote(n));
  if (hand === HAND_MODE.BOTH) return clean;
  return clean.filter((n) => noteHand(n) === hand);
}

export function eventHasHand(event, hand) {
  return filterNotesByHand(event?.notes || [], hand).length > 0;
}

export function filterEventForHand(event, hand = HAND_MODE.BOTH) {
  const notes = filterNotesByHand(event?.notes || [], hand);
  if (!notes.length) return null;
  return {
    ...event,
    notes,
    drillHand: hand,
    expectedPitches: Array.from(new Set(notes.map((n) => Number(n.pitch)))).sort((a, b) => a - b)
  };
}

export function buildHandQueue(events = [], hand = HAND_MODE.BOTH) {
  return (events || [])
    .map((ev) => filterEventForHand(ev, hand))
    .filter(Boolean)
    .map((ev, index) => ({
      ...ev,
      drillIndex: index,
      drillHand: hand
    }));
}

export function countHandsInScore(events = []) {
  let right = 0;
  let left = 0;
  let both = 0;

  for (const ev of events || []) {
    const r = eventHasHand(ev, HAND_MODE.RIGHT);
    const l = eventHasHand(ev, HAND_MODE.LEFT);
    if (r) right += 1;
    if (l) left += 1;
    if (r && l) both += 1;
  }

  return { right, left, both };
}

export function createHandIndependencePlan(events = [], options = {}) {
  const {
    includePreview = true,
    targetAccuracy = 90,
    slowTempoRatio = 0.65,
    targetTempoRatio = 1
  } = options;

  const counts = countHandsInScore(events);
  const stages = [];

  if (includePreview && counts.right > 0) {
    stages.push({
      id: DRILL_STAGE.PREVIEW_RIGHT,
      title: "Nghe mẫu tay phải",
      hand: HAND_MODE.RIGHT,
      type: "preview",
      queue: buildHandQueue(events, HAND_MODE.RIGHT),
      targetAccuracy,
      tempoRatio: slowTempoRatio
    });
  }

  if (counts.right > 0) {
    stages.push({
      id: DRILL_STAGE.PRACTICE_RIGHT,
      title: "Luyện tay phải",
      hand: HAND_MODE.RIGHT,
      type: "wait",
      queue: buildHandQueue(events, HAND_MODE.RIGHT),
      targetAccuracy,
      tempoRatio: slowTempoRatio
    });
  }

  if (includePreview && counts.left > 0) {
    stages.push({
      id: DRILL_STAGE.PREVIEW_LEFT,
      title: "Nghe mẫu tay trái",
      hand: HAND_MODE.LEFT,
      type: "preview",
      queue: buildHandQueue(events, HAND_MODE.LEFT),
      targetAccuracy,
      tempoRatio: slowTempoRatio
    });
  }

  if (counts.left > 0) {
    stages.push({
      id: DRILL_STAGE.PRACTICE_LEFT,
      title: "Luyện tay trái",
      hand: HAND_MODE.LEFT,
      type: "wait",
      queue: buildHandQueue(events, HAND_MODE.LEFT),
      targetAccuracy,
      tempoRatio: slowTempoRatio
    });
  }

  stages.push({
    id: DRILL_STAGE.PRACTICE_BOTH_SLOW,
    title: "Ghép hai tay chậm",
    hand: HAND_MODE.BOTH,
    type: "wait",
    queue: buildHandQueue(events, HAND_MODE.BOTH),
    targetAccuracy,
    tempoRatio: slowTempoRatio
  });

  stages.push({
    id: DRILL_STAGE.PRACTICE_BOTH_TARGET,
    title: "Ghép hai tay tốc độ mục tiêu",
    hand: HAND_MODE.BOTH,
    type: "wait",
    queue: buildHandQueue(events, HAND_MODE.BOTH),
    targetAccuracy,
    tempoRatio: targetTempoRatio
  });

  stages.push({
    id: DRILL_STAGE.CHECKPOINT,
    title: "Checkpoint hoàn thành bài",
    hand: HAND_MODE.BOTH,
    type: "checkpoint",
    queue: buildHandQueue(events, HAND_MODE.BOTH),
    targetAccuracy,
    tempoRatio: targetTempoRatio
  });

  return {
    version: 1,
    counts,
    currentStageIndex: 0,
    stages
  };
}

export function currentHandStage(plan) {
  if (!plan?.stages?.length) return null;
  const index = Math.max(0, Math.min(plan.currentStageIndex || 0, plan.stages.length - 1));
  return plan.stages[index];
}

export function nextHandStage(plan, passed = false) {
  if (!plan?.stages?.length) return plan;
  const nextIndex = passed
    ? Math.min((plan.currentStageIndex || 0) + 1, plan.stages.length - 1)
    : plan.currentStageIndex || 0;
  return { ...plan, currentStageIndex: nextIndex };
}

export function expectedPitchesForHandStep(step) {
  if (!step) return [];
  if (Array.isArray(step.expectedPitches)) return step.expectedPitches;
  return Array.from(
    new Set((step.notes || []).filter((n) => !isRestNote(n)).map((n) => Number(n.pitch)))
  ).sort((a, b) => a - b);
}

export function describeHandStage(stage) {
  if (!stage) return "Chưa có bài luyện tay.";
  const handText =
    stage.hand === HAND_MODE.RIGHT ? "tay phải" :
    stage.hand === HAND_MODE.LEFT ? "tay trái" :
    "hai tay";
  return `${stage.title}: luyện ${handText}, mục tiêu ${stage.targetAccuracy || 90}%`;
}
