// src/practice/usePracticeInteraction.js
// Hook optional cho phase sau nếu muốn nối MIDI/phím ảo vào PracticeInteractionController.

import { useCallback, useMemo, useState } from "react";
import {
  HAND_MODE,
  startInteraction,
  stopInteraction,
  changeHandMode,
  applyMidiHit,
  getQueue,
  buildInteractionReport,
  createInteractionState
} from "./PracticeInteractionController.js";

export function usePracticeInteraction(events = [], options = {}) {
  const [state, setState] = useState(() => createInteractionState(options));

  const queue = useMemo(() => getQueue(events, state.handMode), [events, state.handMode]);

  const start = useCallback((override = {}) => {
    setState(startInteraction(events, {
      ...options,
      ...override,
      handMode: override.handMode || state.handMode || HAND_MODE.BOTH
    }));
  }, [events, options, state.handMode]);

  const stop = useCallback(() => {
    setState((s) => stopInteraction(s));
  }, []);

  const setHandMode = useCallback((handMode) => {
    setState((s) => changeHandMode(events, s, handMode));
  }, [events]);

  const hit = useCallback((midi, hitOptions = {}) => {
    let resultRef = null;
    setState((s) => {
      const result = applyMidiHit(events, s, midi, hitOptions);
      resultRef = result;
      return result.state;
    });
    return resultRef;
  }, [events]);

  const report = useMemo(() => buildInteractionReport(state), [state]);

  return {
    state,
    setState,
    queue,
    report,
    start,
    stop,
    setHandMode,
    hit
  };
}
