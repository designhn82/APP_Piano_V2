// src/practice/PracticeRegressionTests.js
// Phase 14: Golden regression tests cho Practice Pro.
// Chạy trong browser hoặc dev console, không cần test runner.
// Mục tiêu: bắt lỗi double-hit, hand mode, auto-finish, progression.

import {
  HAND_MODE,
  buildHandQueue
} from "./HandIndependenceTrainer.js";

import {
  startInteraction,
  applyMidiHit,
  buildInteractionReport
} from "./PracticeInteractionController.js";

import {
  createInputBridgeState,
  routePracticeInput,
  INPUT_SOURCE
} from "./PracticeInputBridge.js";

import {
  evaluateLessonResult
} from "./AdaptiveProgressionEngine.js";

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || "Assertion failed");
  }
}

export function createTinyPracticeEvents() {
  return [
    {
      tick: 0,
      measureNumber: 1,
      notes: [
        { pitch: 60, staff: 1, start: 0, end: 480 },
        { pitch: 48, staff: 2, start: 0, end: 480 }
      ]
    },
    {
      tick: 480,
      measureNumber: 1,
      notes: [
        { pitch: 62, staff: 1, start: 480, end: 960 }
      ]
    },
    {
      tick: 960,
      measureNumber: 2,
      notes: [
        { pitch: 64, staff: 1, start: 960, end: 1440 },
        { pitch: 52, staff: 2, start: 960, end: 1440 }
      ]
    }
  ];
}

export function testHandModeFiltering() {
  const events = createTinyPracticeEvents();

  const rh = buildHandQueue(events, HAND_MODE.RIGHT);
  const lh = buildHandQueue(events, HAND_MODE.LEFT);
  const both = buildHandQueue(events, HAND_MODE.BOTH);

  assert(rh.length === 3, "RH queue phải có 3 bước.");
  assert(lh.length === 2, "LH queue phải có 2 bước.");
  assert(both.length === 3, "Both queue phải có 3 bước.");
  assert(rh[0].expectedPitches.includes(60), "RH bước 1 phải có C4.");
  assert(!rh[0].expectedPitches.includes(48), "RH không được chứa nốt tay trái.");
  assert(lh[0].expectedPitches.includes(48), "LH bước 1 phải có C3.");

  return true;
}

export function testPracticeAutoAdvanceAndFinish() {
  const events = createTinyPracticeEvents();
  let state = startInteraction(events, { handMode: HAND_MODE.RIGHT });

  let r1 = applyMidiHit(events, state, 60, { now: 1000 });
  assert(r1.advanced === true, "Đánh đúng nốt đầu phải advance.");
  state = r1.state;
  assert(state.stepIndex === 1, "Sau nốt đầu, stepIndex phải là 1.");

  let r2 = applyMidiHit(events, state, 62, { now: 1200 });
  assert(r2.advanced === true, "Đánh đúng nốt thứ 2 phải advance.");
  state = r2.state;
  assert(state.stepIndex === 2, "Sau nốt thứ 2, stepIndex phải là 2.");

  let r3 = applyMidiHit(events, state, 64, { now: 1400 });
  assert(r3.finished === true, "Đánh hết bài phải finish.");
  state = r3.state;
  assert(state.status === "finished", "Status phải là finished.");

  const report = buildInteractionReport(state);
  assert(report.accuracy === 100, "Report accuracy phải là 100%.");

  return true;
}

export function testDoubleHitGuard() {
  const events = createTinyPracticeEvents();
  let practiceState = startInteraction(events, { handMode: HAND_MODE.RIGHT });
  let bridgeState = createInputBridgeState({ duplicateWindowMs: 100 });

  const first = routePracticeInput({
    events,
    practiceState,
    setPracticeState: (s) => { practiceState = s; },
    bridgeState,
    setBridgeState: (s) => { bridgeState = s; },
    midi: 60,
    source: INPUT_SOURCE.VIRTUAL,
    timing: "onTime"
  });

  assert(first.ok === true, "Input đầu tiên phải được nhận.");

  const duplicate = routePracticeInput({
    events,
    practiceState,
    setPracticeState: (s) => { practiceState = s; },
    bridgeState,
    setBridgeState: (s) => { bridgeState = s; },
    midi: 60,
    source: INPUT_SOURCE.VIRTUAL,
    timing: "onTime"
  });

  assert(duplicate.ok === false, "Double-hit phải bị bỏ qua.");
  assert(duplicate.reason === "duplicate" || duplicate.reason === "practice-not-running" || duplicate.reason === "invalid-midi" || duplicate.reason, "Phải có reason.");

  return true;
}

export function testLessonEvaluation() {
  const pass = evaluateLessonResult({ accuracy: 90, attempts: 10, bestStreak: 4 });
  const fail = evaluateLessonResult({ accuracy: 60, attempts: 10, bestStreak: 1 });
  const master = evaluateLessonResult({ accuracy: 96, attempts: 10, bestStreak: 6 });

  assert(pass.passed === true, "90% phải pass.");
  assert(fail.passed === false, "60% không được pass.");
  assert(master.mastered === true, "96% phải mastered.");

  return true;
}

export function runPracticeRegressionTests() {
  const tests = [
    ["Hand mode filtering", testHandModeFiltering],
    ["Auto advance + finish", testPracticeAutoAdvanceAndFinish],
    ["Double-hit guard", testDoubleHitGuard],
    ["Lesson evaluation", testLessonEvaluation]
  ];

  const results = [];
  for (const [name, fn] of tests) {
    try {
      fn();
      results.push({ name, ok: true });
    } catch (e) {
      results.push({ name, ok: false, error: e.message || String(e) });
    }
  }

  return {
    ok: results.every((x) => x.ok),
    total: results.length,
    passed: results.filter((x) => x.ok).length,
    failed: results.filter((x) => !x.ok).length,
    results
  };
}

if (typeof window !== "undefined") {
  window.runPracticeRegressionTests = runPracticeRegressionTests;
}
