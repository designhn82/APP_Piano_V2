// src/ui/Phase8PracticeProPanel.jsx
// Phase 8: Practice Pro panel có logic thực chiến.
// Component này tự xử lý hand mode, score, auto-finish.
// Để nối sâu với MIDI/phím ảo, gọi hàm `onRegisterHit` từ PlaybackLab ở phase sau.
// Hiện tại panel này không phá engine cũ, chỉ cung cấp UI/Controller ổn định.

import React, { useMemo, useState } from "react";
import {
  HAND_MODE,
  getQueue,
  startInteraction,
  stopInteraction,
  changeHandMode,
  applyMidiHit,
  previousStep,
  jumpToStep,
  buildInteractionReport,
  createInteractionState,
  describePitches
} from "../practice/PracticeInteractionController.js";

import {
  createMeasureLoop,
  disableLoop,
  loopCoachText
} from "../practice/LoopSegmentTrainer.js";

function handText(hand) {
  if (hand === HAND_MODE.RIGHT) return "Tay phải";
  if (hand === HAND_MODE.LEFT) return "Tay trái";
  return "Hai tay";
}

export default function Phase8PracticeProPanel({
  source = "library",
  events = [],
  playbackMeasures = [],
  currentMeasure = null,
  onStartWaitMode = () => {},
  onStopWaitMode = () => {},
  onSeekTick = () => {},
  onFinished = () => {},
  debugPlayNote = null
}) {
  const [state, setState] = useState(() => createInteractionState({ source }));
  const [loop, setLoop] = useState(() => ({ enabled: false }));

  const queue = useMemo(() => getQueue(events, state.handMode), [events, state.handMode]);
  const report = useMemo(() => buildInteractionReport(state), [state]);

  const expectedText = state.expectedPitches?.length ? describePitches(state.expectedPitches) : "—";
  const currentStepText = queue.length ? `${Math.min(state.stepIndex + 1, queue.length)}/${queue.length}` : "0/0";

  function start() {
    const next = startInteraction(events, {
      source,
      handMode: state.handMode,
      autoFinish: true
    });
    setState(next);
    onStartWaitMode({
      source,
      handMode: next.handMode,
      stepIndex: next.stepIndex,
      expectedPitches: next.expectedPitches
    });
    if (queue[0]?.tick !== undefined) onSeekTick(queue[0].tick);
  }

  function stop() {
    setState((s) => stopInteraction(s));
    onStopWaitMode({ source });
  }

  function setHand(hand) {
    setState((s) => changeHandMode(events, s, hand));
  }

  function testHit(midi) {
    if (typeof debugPlayNote === "function") debugPlayNote(midi);

    setState((s) => {
      const result = applyMidiHit(events, s, midi);
      const next = result.state;

      if (result.advanced && next.status !== "finished") {
        const step = getQueue(events, next.handMode)[next.stepIndex];
        if (step?.tick !== undefined) onSeekTick(step.tick);
      }

      if (result.finished) {
        onStopWaitMode({ source });
        onFinished(buildInteractionReport(next));
      }

      return next;
    });
  }

  function prev() {
    setState((s) => {
      const next = previousStep(events, s);
      const step = getQueue(events, next.handMode)[next.stepIndex];
      if (step?.tick !== undefined) onSeekTick(step.tick);
      return next;
    });
  }

  function resetToStart() {
    setState((s) => {
      const next = jumpToStep(events, s, 0);
      const step = getQueue(events, next.handMode)[0];
      if (step?.tick !== undefined) onSeekTick(step.tick);
      return next;
    });
  }

  function loopCurrent() {
    const m = currentMeasure?.measureNumber || currentMeasure?.number || currentMeasure || 1;
    const nextLoop = createMeasureLoop(playbackMeasures, m, m, { maxRepeats: 5, passAccuracy: 90 });
    setLoop(nextLoop);
    if (nextLoop.enabled) onSeekTick(nextLoop.startTick);
  }

  function stopLoop() {
    setLoop((l) => disableLoop(l));
  }

  return (
    <div className="phase8-practice-pro" style={{ display: "grid", gap: 8 }}>
      <div className="mini-status">
        <b>Practice Pro v2:</b> {state.status} · {handText(state.handMode)} · bước {currentStepText}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
        <button className={state.handMode === HAND_MODE.RIGHT ? "active-btn" : ""} onClick={() => setHand(HAND_MODE.RIGHT)}>Tay phải</button>
        <button className={state.handMode === HAND_MODE.LEFT ? "active-btn" : ""} onClick={() => setHand(HAND_MODE.LEFT)}>Tay trái</button>
        <button className={state.handMode === HAND_MODE.BOTH ? "active-btn" : ""} onClick={() => setHand(HAND_MODE.BOTH)}>Hai tay</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        <button className="big-practice-btn" onClick={start}>
          {state.status === "running" ? "Đang luyện" : "Bắt đầu Practice Pro"}
        </button>
        <button onClick={stop}>Dừng</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
        <button onClick={prev}>◀ Bước</button>
        <button onClick={resetToStart}>Reset</button>
        <button onClick={() => {
          const nextIndex = Math.min(state.stepIndex + 1, Math.max(0, queue.length - 1));
          setState((s) => jumpToStep(events, s, nextIndex));
        }}>Bước ▶</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        <button onClick={loopCurrent}>Loop ô nhịp hiện tại</button>
        <button onClick={stopLoop}>Tắt Loop</button>
      </div>

      <div className="mini-status">Cần đánh: {expectedText}</div>
      <div className="mini-status">Đã bấm: {state.hitPitches?.length ? describePitches(state.hitPitches) : "—"}</div>
      <div className="mini-status">Loop: {loopCoachText(loop)}</div>
      <div className="mini-status">Score: ✅ {state.correct} / ❌ {state.wrong} / 🎯 {report.accuracy}% / Streak {state.streak}</div>
      <div className="mini-status">{state.feedback}</div>

      {state.status === "finished" && (
        <div className="mini-status">
          🏁 Hoàn thành: {report.accuracy}% · {report.suggestion?.message || "Không có đoạn yếu rõ ràng."}
        </div>
      )}

      {/* Debug keyboard mini: chỉ hiện 5 nốt đầu để test controller nếu chưa nối MIDI */}
      {state.expectedPitches?.length > 0 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {state.expectedPitches.slice(0, 6).map((p) => (
            <button key={p} onClick={() => testHit(p)}>
              Test {p}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
