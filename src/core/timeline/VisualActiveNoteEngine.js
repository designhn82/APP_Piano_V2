// v40: One visual-state source of truth for keyboard/waterfall highlights.
// Do not mix playback notes, practice target notes and live input notes implicitly.

import { activeNotesAt } from "./onsetEvents.js";

export function uniqSortedNumbers(values = []) {
  return [...new Set((values || []).map(Number).filter((x) => Number.isFinite(x) && x > 0))].sort((a, b) => a - b);
}

export function getPlaybackActiveNotes(timeline, tick, options = {}) {
  return activeNotesAt(timeline?.onsetEvents || [], tick, {
    tolerance: options.tolerance ?? 8,
    releaseTicks: options.releaseTicks ?? 28,
    clipToNextOnset: true
  });
}

export function getVisualActiveNoteState({
  mode = "stopped",
  playing = false,
  practiceStepMode = false,
  playbackTimeline = null,
  currentTick = 0,
  practiceTargetEvent = null,
  liveInputPitches = [],
  wrongFlashPitches = []
} = {}) {
  const playbackNotes = playing
    ? getPlaybackActiveNotes(playbackTimeline, currentTick, { tolerance: 8, releaseTicks: 28 })
    : [];

  const playbackPitches = uniqSortedNumbers(playbackNotes.map((n) => n.pitch));
  const livePitches = uniqSortedNumbers(liveInputPitches);
  const wrongPitches = uniqSortedNumbers(wrongFlashPitches);
  const targetPitches = uniqSortedNumbers((practiceTargetEvent?.notes || []).map((n) => n.pitch));

  // Preview / normal playback: only the real playback timeline is green.
  // Never add practice target notes here; that was the source of “stuck” keys
  // when playing generated course lessons.
  if (mode === "lesson-preview" || (playing && !practiceStepMode)) {
    return {
      activeNotes: playbackNotes,
      activePitches: playbackPitches,
      previewPitches: [],
      targetPitches,
      source: "playback"
    };
  }

  // Wait mode: expected notes are preview/guide, not active green keys.
  // Green keys are the real user input plus short wrong-flash feedback.
  if (practiceStepMode) {
    return {
      activeNotes: [],
      activePitches: uniqSortedNumbers([...livePitches, ...wrongPitches]),
      previewPitches: targetPitches,
      targetPitches,
      source: "practice"
    };
  }

  return {
    activeNotes: [],
    activePitches: [],
    previewPitches: [],
    targetPitches: [],
    source: "stopped"
  };
}
