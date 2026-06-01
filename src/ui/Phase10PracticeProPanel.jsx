// src/ui/Phase10PracticeProPanel.jsx
// Hotfix v2: tránh setState parent trong render/update, chống React warning.
// Giữ nguyên API ref để PlaybackLab gửi input từ phím ảo/MIDI.

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useState
} from "react";

import {
  HAND_MODE,
  describePitches
} from "../practice/PracticeInteractionController.js";

import {
  INPUT_SOURCE,
  computerKeyToMidi,
  midiMessageToNote
} from "../practice/PracticeInputBridge.js";

import { usePracticeProSession } from "../practice/usePracticeProSession.js";
import { createMeasureLoop, disableLoop, loopCoachText } from "../practice/LoopSegmentTrainer.js";

function defer(fn) {
  if (typeof fn !== "function") return;
  setTimeout(fn, 0);
}

function handName(hand) {
  if (hand === HAND_MODE.RIGHT) return "Tay phải";
  if (hand === HAND_MODE.LEFT) return "Tay trái";
  return "Hai tay";
}

function statusText(status) {
  if (status === "running") return "Đang luyện";
  if (status === "finished") return "Hoàn thành";
  return "Sẵn sàng";
}

const Phase10PracticeProPanel = forwardRef(function Phase10PracticeProPanel(
  {
    source = "library",
    events = [],
    playbackMeasures = [],
    currentMeasure = null,
    onSeekTick = () => {},
    onStartWaitMode = () => {},
    onStopWaitMode = () => {},
    onPlayPracticeNote = () => {},
    onFinished = () => {},
    addLog = () => {},
    enableComputerKeyboard = true
  },
  ref
) {
  const session = usePracticeProSession(events, { source });
  const { practiceState, bridgeState, queue, report } = session;
  const [loop, setLoop] = useState({ enabled: false });

  const expected = practiceState.expectedPitches || [];
  const currentStep = queue[practiceState.stepIndex] || null;

  function seekStepByState(state = practiceState) {
    const step = queue[state.stepIndex] || currentStep;
    if (step?.tick !== undefined) defer(() => onSeekTick(step.tick));
  }

  function begin(startHand = practiceState.handMode) {
    const next = session.start({
      source,
      handMode: startHand,
      autoFinish: true
    });

    defer(() => {
      onStartWaitMode({
        source,
        handMode: next.handMode,
        expectedPitches: next.expectedPitches
      });

      const first = queue?.[0] || events?.[0];
      if (first?.tick !== undefined) onSeekTick(first.tick);
      addLog?.(`PRACTICE PRO START: ${next.handMode}`);
    });

    return next;
  }

  function stop() {
    session.stop();
    defer(() => {
      onStopWaitMode({ source });
      addLog?.("PRACTICE PRO STOP");
    });
  }

  function setHand(hand) {
    session.setHandMode(hand);
    defer(() => addLog?.(`PRACTICE PRO HAND: ${hand}`));
  }

  function processInput(midi, sourceType = INPUT_SOURCE.VIRTUAL, options = {}) {
    const shouldPlay = options.play !== false;
    if (shouldPlay) defer(() => onPlayPracticeNote?.(midi));

    const result = session.input(midi, sourceType, {
      onAdvanced: ({ state }) => {
        defer(() => {
          const step = queue[state.stepIndex];
          if (step?.tick !== undefined) onSeekTick(step.tick);
          addLog?.(`PRACTICE PRO ADVANCE: ${state.stepIndex + 1}/${queue.length}`);
        });
      },
      onFinished: (finalReport) => {
        defer(() => {
          onStopWaitMode({ source });
          onFinished(finalReport);
          addLog?.(`PRACTICE PRO FINISH: ${finalReport.accuracy}%`);
        });
      },
      onWrong: ({ midi: wrongMidi }) => {
        defer(() => addLog?.(`PRACTICE PRO WRONG: ${wrongMidi}`));
      }
    });

    return result;
  }

  useImperativeHandle(ref, () => ({
    isRunning: () => practiceState.status === "running",
    status: () => practiceState.status,
    handMode: () => practiceState.handMode,
    input: (midi, sourceType = INPUT_SOURCE.VIRTUAL, options = {}) =>
      processInput(midi, sourceType, { play: false, ...options }),
    start: (handMode) => begin(handMode),
    stop,
    report: () => report
  }), [practiceState, bridgeState, queue, report]);

  useEffect(() => {
    if (!enableComputerKeyboard) return;

    const onDown = (e) => {
      if (e.repeat) return;
      const midi = computerKeyToMidi(e.code);
      if (midi === null) return;
      if (practiceState.status !== "running") return;

      e.preventDefault();
      processInput(midi, INPUT_SOURCE.COMPUTER, { play: true });
    };

    window.addEventListener("keydown", onDown);
    return () => window.removeEventListener("keydown", onDown);
  }, [enableComputerKeyboard, practiceState.status, practiceState.stepIndex, practiceState.handMode, queue]);

  async function connectMidiToPracticePro() {
    if (!navigator.requestMIDIAccess) {
      alert("Trình duyệt chưa hỗ trợ Web MIDI. Hãy dùng Chrome/Edge desktop.");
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
            processInput(msg.note, INPUT_SOURCE.MIDI, { play: true });
          }
        };
      });

      alert(`Đã kết nối ${inputs.length} MIDI input cho Practice Pro.`);
      defer(() => addLog?.(`PRACTICE PRO MIDI CONNECTED: ${inputs.length}`));
    } catch (e) {
      alert(`MIDI lỗi: ${e.message || e}`);
      defer(() => addLog?.(`PRACTICE PRO MIDI ERROR: ${e.message || e}`));
    }
  }

  function loopCurrentMeasure() {
    const measure = currentMeasure?.measureNumber || currentMeasure?.number || currentMeasure || 1;
    const nextLoop = createMeasureLoop(playbackMeasures, measure, measure, {
      maxRepeats: 5,
      passAccuracy: 90
    });

    setLoop(nextLoop);
    if (nextLoop.enabled) defer(() => onSeekTick(nextLoop.startTick));
  }

  function stopLoop() {
    setLoop((x) => disableLoop(x));
  }

  const stepText = queue.length
    ? `${Math.min(practiceState.stepIndex + 1, queue.length)}/${queue.length}`
    : "0/0";

  return (
    <div className="phase10-practice-pro practice-pro-compact">
      <div className="mini-status">
        <b>Practice Pro:</b> {statusText(practiceState.status)} · {handName(practiceState.handMode)} · bước {stepText}
      </div>

      <div className="practice-button-row three">
        <button className={practiceState.handMode === HAND_MODE.RIGHT ? "active-btn" : ""} onClick={() => setHand(HAND_MODE.RIGHT)}>Tay phải</button>
        <button className={practiceState.handMode === HAND_MODE.LEFT ? "active-btn" : ""} onClick={() => setHand(HAND_MODE.LEFT)}>Tay trái</button>
        <button className={practiceState.handMode === HAND_MODE.BOTH ? "active-btn" : ""} onClick={() => setHand(HAND_MODE.BOTH)}>Hai tay</button>
      </div>

      <div className="practice-button-row two">
        <button className="big-practice-btn" onClick={() => begin()}>
          {practiceState.status === "running" ? "Đang luyện Practice Pro" : "Bắt đầu Practice Pro"}
        </button>
        <button onClick={stop}>Dừng</button>
      </div>

      <div className="practice-button-row three">
        <button onClick={() => { session.prev(); setTimeout(() => seekStepByState(), 0); }}>◀ Bước</button>
        <button onClick={() => { session.reset(); setTimeout(() => seekStepByState(), 0); }}>Reset</button>
        <button onClick={() => { session.next(); setTimeout(() => seekStepByState(), 0); }}>Bước ▶</button>
      </div>

      <div className="practice-button-row two">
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
        <div className="practice-button-row wrap">
          {expected.slice(0, 8).map((p) => (
            <button key={p} onClick={() => processInput(p, INPUT_SOURCE.VIRTUAL, { play: true })}>
              Test {p}
            </button>
          ))}
        </div>
      )}

      <div className="mini-status">
        Phím máy tính: A=C4, S=D4, D=E4, F=F4, G=G4, H=A4, J=B4, K=C5.
      </div>
    </div>
  );
});

export default Phase10PracticeProPanel;
