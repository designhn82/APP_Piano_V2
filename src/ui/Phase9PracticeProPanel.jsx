// src/ui/Phase9PracticeProPanel.jsx
// Phase 9: Practice Pro panel nối được input thật.
// Có thể đặt trong sidebar luyện tập XML hoặc khóa học.
// Không xóa cụm Practice Engine v2 cũ.

import React, { useEffect, useMemo, useState } from "react";
import { HAND_MODE, describePitches } from "../practice/PracticeInteractionController.js";
import { INPUT_SOURCE, computerKeyToMidi, midiMessageToNote } from "../practice/PracticeInputBridge.js";
import { usePracticeProSession } from "../practice/usePracticeProSession.js";
import { createMeasureLoop, disableLoop, loopCoachText } from "../practice/LoopSegmentTrainer.js";

function handName(hand) {
  if (hand === HAND_MODE.RIGHT) return "Tay phải";
  if (hand === HAND_MODE.LEFT) return "Tay trái";
  return "Hai tay";
}

export default function Phase9PracticeProPanel({
  source = "library",
  events = [],
  playbackMeasures = [],
  currentMeasure = null,
  onSeekTick = () => {},
  onStartWaitMode = () => {},
  onStopWaitMode = () => {},
  onPlayPracticeNote = () => {},
  onFinished = () => {},
  enableComputerKeyboard = true
}) {
  const session = usePracticeProSession(events, { source });
  const { practiceState, bridgeState, queue, report } = session;
  const [loop, setLoop] = useState({ enabled: false });

  const currentStep = queue[practiceState.stepIndex] || null;
  const expected = practiceState.expectedPitches || [];

  function seekCurrentStep(state = practiceState) {
    const q = queue.length ? queue : [];
    const step = q[state.stepIndex] || currentStep;
    if (step?.tick !== undefined) onSeekTick(step.tick);
  }

  function start() {
    const next = session.start({ source, autoFinish: true });
    onStartWaitMode({
      source,
      handMode: next.handMode,
      expectedPitches: next.expectedPitches
    });

    const first = queue[0] || events[0];
    if (first?.tick !== undefined) onSeekTick(first.tick);
  }

  function stop() {
    session.stop();
    onStopWaitMode({ source });
  }

  function setHand(hand) {
    session.setHandMode(hand);
  }

  function handleInput(midi, sourceType) {
    onPlayPracticeNote?.(midi);

    session.input(midi, sourceType, {
      onAdvanced: ({ state }) => {
        const nextStep = queue[state.stepIndex];
        if (nextStep?.tick !== undefined) onSeekTick(nextStep.tick);
      },
      onFinished: (finalReport) => {
        onStopWaitMode({ source });
        onFinished(finalReport);
      }
    });
  }

  function loopCurrentMeasure() {
    const measure = currentMeasure?.measureNumber || currentMeasure?.number || currentMeasure || 1;
    const nextLoop = createMeasureLoop(playbackMeasures, measure, measure, {
      maxRepeats: 5,
      passAccuracy: 90
    });
    setLoop(nextLoop);
    if (nextLoop.enabled) onSeekTick(nextLoop.startTick);
  }

  function stopLoop() {
    setLoop((x) => disableLoop(x));
  }

  useEffect(() => {
    if (!enableComputerKeyboard) return;

    const onDown = (e) => {
      if (e.repeat) return;
      const midi = computerKeyToMidi(e.code);
      if (midi === null) return;
      e.preventDefault();
      handleInput(midi, INPUT_SOURCE.COMPUTER);
    };

    window.addEventListener("keydown", onDown);
    return () => window.removeEventListener("keydown", onDown);
  }, [enableComputerKeyboard, queue, practiceState, bridgeState]);

  const canUseMidi = typeof navigator !== "undefined" && Boolean(navigator.requestMIDIAccess);

  async function connectMidiToPracticePro() {
    if (!canUseMidi) {
      alert("Trình duyệt chưa hỗ trợ Web MIDI. Dùng Chrome/Edge desktop.");
      return;
    }

    try {
      const access = await navigator.requestMIDIAccess({ sysex: false });
      const inputs = Array.from(access.inputs.values());

      if (!inputs.length) {
        alert("Không thấy MIDI input. Hãy kết nối đàn rồi thử lại.");
        return;
      }

      inputs.forEach((input) => {
        input.onmidimessage = (event) => {
          const msg = midiMessageToNote(event);
          if (msg.type === "noteon") {
            handleInput(msg.note, INPUT_SOURCE.MIDI);
          }
        };
      });

      alert(`Đã kết nối ${inputs.length} MIDI input cho Practice Pro.`);
    } catch (e) {
      alert(`MIDI lỗi: ${e.message || e}`);
    }
  }

  return (
    <div className="phase9-practice-pro" style={{ display: "grid", gap: 8 }}>
      <div className="mini-status">
        <b>Practice Pro v3:</b> {practiceState.status} · {handName(practiceState.handMode)} · bước {queue.length ? `${practiceState.stepIndex + 1}/${queue.length}` : "0/0"}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
        <button className={practiceState.handMode === HAND_MODE.RIGHT ? "active-btn" : ""} onClick={() => setHand(HAND_MODE.RIGHT)}>Tay phải</button>
        <button className={practiceState.handMode === HAND_MODE.LEFT ? "active-btn" : ""} onClick={() => setHand(HAND_MODE.LEFT)}>Tay trái</button>
        <button className={practiceState.handMode === HAND_MODE.BOTH ? "active-btn" : ""} onClick={() => setHand(HAND_MODE.BOTH)}>Hai tay</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        <button className="big-practice-btn" onClick={start}>
          {practiceState.status === "running" ? "Đang luyện Practice Pro" : "Bắt đầu Practice Pro"}
        </button>
        <button onClick={stop}>Dừng Practice Pro</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
        <button onClick={() => { session.prev(); setTimeout(() => seekCurrentStep(), 0); }}>◀ Bước</button>
        <button onClick={() => { session.reset(); setTimeout(() => seekCurrentStep(), 0); }}>Reset</button>
        <button onClick={() => { session.next(); setTimeout(() => seekCurrentStep(), 0); }}>Bước ▶</button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
        <button onClick={loopCurrentMeasure}>Loop ô nhịp hiện tại</button>
        <button onClick={stopLoop}>Tắt Loop</button>
      </div>

      <button onClick={connectMidiToPracticePro}>Kết nối MIDI cho Practice Pro</button>

      <div className="mini-status">Cần đánh: {expected.length ? describePitches(expected) : "—"}</div>
      <div className="mini-status">Đã bấm: {practiceState.hitPitches?.length ? describePitches(practiceState.hitPitches) : "—"}</div>
      <div className="mini-status">Loop: {loopCoachText(loop)}</div>
      <div className="mini-status">Score: ✅ {practiceState.correct} / ❌ {practiceState.wrong} / 🎯 {report.accuracy}% / Streak {practiceState.streak}</div>
      <div className="mini-status">Input: accepted {bridgeState.accepted} · ignored {bridgeState.ignored}</div>
      <div className="mini-status">{practiceState.feedback}</div>

      {practiceState.status === "finished" && (
        <div className="mini-status">
          🏁 Hoàn thành: {report.accuracy}% · {report.suggestion?.message || "Không có đoạn yếu rõ ràng."}
        </div>
      )}

      {expected.length > 0 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {expected.slice(0, 8).map((p) => (
            <button key={p} onClick={() => handleInput(p, INPUT_SOURCE.VIRTUAL)}>
              Test {p}
            </button>
          ))}
        </div>
      )}

      <div className="mini-status">
        Phím máy tính test: A=C4, S=D4, D=E4, F=F4, G=G4, H=A4, J=B4, K=C5.
      </div>
    </div>
  );
}
