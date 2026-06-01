// src/ui/Phase7PracticePanel.jsx
// Component UI nhỏ để gắn vào sidebar mà không phá layout cũ.
// Dùng cho cả Khóa học và XML Library.

import React, { useMemo, useState } from "react";
import {
  HAND_MODE,
  createPracticeBridgeState,
  startPracticeBridge,
  stopPracticeBridge,
  setHandMode,
  getPracticeQueue,
  getExpectedPitches,
  enableCurrentMeasureLoop,
  disablePracticeLoop,
  loopCoachText,
  practiceCoachSummary
} from "../practice/PracticeModeBridge.js";

function handLabel(mode) {
  if (mode === HAND_MODE.RIGHT) return "Tay phải";
  if (mode === HAND_MODE.LEFT) return "Tay trái";
  return "Hai tay";
}

export default function Phase7PracticePanel({
  source = "library",
  events = [],
  playbackMeasures = [],
  currentMeasure = null,
  onStartWaitMode = () => {},
  onStopWaitMode = () => {},
  onSeekTick = () => {},
  onHandModeChange = () => {},
  externalState = null,
  onStateChange = null
}) {
  const [internalState, setInternalState] = useState(() => createPracticeBridgeState({ source }));
  const state = externalState || internalState;

  const setStateSafe = (updater) => {
    const next = typeof updater === "function" ? updater(state) : updater;
    if (onStateChange) onStateChange(next);
    else setInternalState(next);
  };

  const queue = useMemo(() => getPracticeQueue(events, state.handMode), [events, state.handMode]);
  const expected = useMemo(
    () => getExpectedPitches(events, state.stepIndex || 0, state.handMode),
    [events, state.stepIndex, state.handMode]
  );

  const coach = useMemo(() => practiceCoachSummary(state), [state]);

  function begin() {
    const next = startPracticeBridge(state, {
      source,
      autoWait: true,
      expectedPitches: expected,
      feedback: `${source === "course" ? "Khóa học" : "XML"}: bắt đầu luyện ${handLabel(state.handMode)}`
    });
    setStateSafe(next);
    onStartWaitMode({
      source,
      handMode: state.handMode,
      expectedPitches: expected,
      queue
    });
  }

  function stop() {
    const next = stopPracticeBridge(state);
    setStateSafe(next);
    onStopWaitMode({ source });
  }

  function changeHand(mode) {
    const next = setHandMode(state, mode);
    setStateSafe({
      ...next,
      expectedPitches: getExpectedPitches(events, 0, mode)
    });
    onHandModeChange(mode);
  }

  function loopCurrentMeasure() {
    const measure = currentMeasure?.measureNumber || currentMeasure?.number || currentMeasure || 1;
    const next = enableCurrentMeasureLoop(state, playbackMeasures, measure, {
      maxRepeats: 5,
      passAccuracy: 90
    });
    setStateSafe(next);
    if (next.loop?.enabled) onSeekTick(next.loop.startTick);
  }

  function stopLoop() {
    setStateSafe(disablePracticeLoop(state));
  }

  return (
    <div className="phase7-practice-panel" style={{ display: "grid", gap: 8 }}>
      <div className="mini-status">
        <b>Practice Pro:</b> {state.status} · {handLabel(state.handMode)} · {queue.length} bước
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
        <button
          className={state.handMode === HAND_MODE.RIGHT ? "active-btn" : ""}
          onClick={() => changeHand(HAND_MODE.RIGHT)}
        >
          Tay phải
        </button>
        <button
          className={state.handMode === HAND_MODE.LEFT ? "active-btn" : ""}
          onClick={() => changeHand(HAND_MODE.LEFT)}
        >
          Tay trái
        </button>
        <button
          className={state.handMode === HAND_MODE.BOTH ? "active-btn" : ""}
          onClick={() => changeHand(HAND_MODE.BOTH)}
        >
          Hai tay
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        <button className="big-practice-btn" onClick={begin}>
          {state.status === "running" ? "Đang luyện" : "Bắt đầu Practice Pro"}
        </button>
        <button onClick={stop}>Dừng Practice Pro</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        <button onClick={loopCurrentMeasure}>Loop ô nhịp hiện tại</button>
        <button onClick={stopLoop}>Tắt Loop</button>
      </div>

      <div className="mini-status">
        Cần đánh: {expected.length ? expected.join(" + ") : "—"}
      </div>

      <div className="mini-status">
        Loop: {loopCoachText(state.loop)}
      </div>

      <div className="mini-status">
        Score: ✅ {state.correct || 0} / ❌ {state.wrong || 0} / Attempts {state.attempts || 0}
      </div>

      <div className="mini-status">
        {state.lastFeedback || "Sẵn sàng"}
      </div>

      <div className="mini-status">
        {coach.heatmap}
      </div>

      {coach.suggestion && (
        <div className="mini-status">
          Gợi ý: {coach.suggestion}
        </div>
      )}
    </div>
  );
}
