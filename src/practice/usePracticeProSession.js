// src/practice/usePracticeProSession.js
// Phase 9: Hook hoàn chỉnh để quản lý Practice Pro session.
// Dùng cho Phase9PracticeProPanel hoặc gắn trực tiếp vào PlaybackLab.

import { useCallback, useMemo, useState } from "react";
import {
  HAND_MODE,
  startInteraction,
  stopInteraction,
  changeHandMode,
  previousStep,
  jumpToStep,
  getQueue,
  buildInteractionReport,
  createInteractionState
} from "./PracticeInteractionController.js";

import {
  createInputBridgeState,
  routePracticeInput,
  INPUT_SOURCE
} from "./PracticeInputBridge.js";

export function usePracticeProSession(events = [], options = {}) {
  const [practiceState, setPracticeState] = useState(() => createInteractionState(options));
  const [bridgeState, setBridgeState] = useState(() => createInputBridgeState());

  const queue = useMemo(
    () => getQueue(events, practiceState.handMode),
    [events, practiceState.handMode]
  );

  const report = useMemo(
    () => buildInteractionReport(practiceState),
    [practiceState]
  );

  const start = useCallback((startOptions = {}) => {
    const next = startInteraction(events, {
      ...options,
      ...startOptions,
      handMode: startOptions.handMode || practiceState.handMode || HAND_MODE.BOTH
    });
    setPracticeState(next);
    setBridgeState(createInputBridgeState());
    return next;
  }, [events, options, practiceState.handMode]);

  const stop = useCallback(() => {
    setPracticeState((s) => stopInteraction(s));
  }, []);

  const setHandMode = useCallback((handMode) => {
    setPracticeState((s) => changeHandMode(events, s, handMode));
  }, [events]);

  const input = useCallback((midi, source = INPUT_SOURCE.VIRTUAL, callbacks = {}) => {
    let output = null;
    setPracticeState((currentPractice) => {
      const currentBridge = bridgeState;
      output = routePracticeInput({
        events,
        practiceState: currentPractice,
        setPracticeState: null,
        bridgeState: currentBridge,
        setBridgeState,
        midi,
        source,
        ...callbacks
      });
      return output?.practiceState || currentPractice;
    });
    return output;
  }, [events, bridgeState]);

  const prev = useCallback(() => {
    setPracticeState((s) => previousStep(events, s));
  }, [events]);

  const reset = useCallback(() => {
    setPracticeState((s) => jumpToStep(events, s, 0));
  }, [events]);

  const next = useCallback(() => {
    setPracticeState((s) => jumpToStep(events, s, Math.min((s.stepIndex || 0) + 1, Math.max(0, queue.length - 1))));
  }, [events, queue.length]);

  return {
    practiceState,
    setPracticeState,
    bridgeState,
    setBridgeState,
    queue,
    report,
    start,
    stop,
    setHandMode,
    input,
    prev,
    reset,
    next
  };
}
