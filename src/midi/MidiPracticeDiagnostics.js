// src/midi/MidiPracticeDiagnostics.js
// Practice/Wait-Mode diagnostics for MIDI imports.
// The rule is intentional: Practice must follow the clean notation timeline, while
// MIDI-performance timing may be used only for normal playback/audio comparison.

function safeArray(x) {
  return Array.isArray(x) ? x : [];
}

function round(n, digits = 3) {
  const p = 10 ** digits;
  return Math.round((Number(n) || 0) * p) / p;
}

function uniquePitches(notes = []) {
  return [...new Set(safeArray(notes).map((n) => Number(n.pitch)).filter((p) => Number.isFinite(p) && p > 0))].sort((a, b) => a - b);
}

export function buildPracticeStepsFromTimeline(timeline = {}) {
  const events = safeArray(timeline.onsetEvents);
  return events
    .map((ev, index) => {
      const pitches = uniquePitches(ev.notes);
      return {
        index,
        tick: Number(ev.tick || 0),
        maxEnd: Number(ev.maxEnd || ev.tick || 0),
        pitches,
        chordSize: pitches.length,
        empty: pitches.length === 0
      };
    })
    .filter((step) => !step.empty);
}

export function findNextPracticeStepIndex(timeline = {}, fromIndex = 0) {
  const events = safeArray(timeline.onsetEvents);
  const start = Math.max(0, Number(fromIndex) || 0);
  for (let i = start; i < events.length; i += 1) {
    if (uniquePitches(events[i]?.notes).length) return i;
  }
  return Math.max(0, events.length - 1);
}

export function findPreviousPracticeStepIndex(timeline = {}, fromIndex = 0) {
  const events = safeArray(timeline.onsetEvents);
  const start = Math.min(events.length - 1, Math.max(0, Number(fromIndex) || 0));
  for (let i = start; i >= 0; i -= 1) {
    if (uniquePitches(events[i]?.notes).length) return i;
  }
  return 0;
}

function countDuplicatePitchSteps(steps) {
  let duplicates = 0;
  for (const step of steps) {
    const pitches = safeArray(step.pitches);
    if (pitches.length !== new Set(pitches).size) duplicates += 1;
  }
  return duplicates;
}

export function createMidiPracticeReport({ notationTimeline, performanceTimeline, importReport } = {}) {
  const notationSteps = buildPracticeStepsFromTimeline(notationTimeline || {});
  const performanceSteps = buildPracticeStepsFromTimeline(performanceTimeline || {});
  const notationTotalTicks = Number(notationTimeline?.totalTicks || 0);
  const performanceTotalTicks = Number(performanceTimeline?.totalTicks || 0);
  const totalBase = notationTotalTicks || performanceTotalTicks || 1;
  const performanceDriftPct = performanceTotalTicks
    ? Math.abs(performanceTotalTicks - notationTotalTicks) / totalBase * 100
    : 0;

  const maxChordSize = notationSteps.reduce((m, s) => Math.max(m, s.chordSize || 0), 0);
  const firstTick = notationSteps[0]?.tick ?? 0;
  const lastTick = notationSteps[notationSteps.length - 1]?.tick ?? 0;
  const emptyNotationEvents = safeArray(notationTimeline?.onsetEvents).length - notationSteps.length;
  const duplicatePitchSteps = countDuplicatePitchSteps(notationSteps);

  const warnings = [];
  if (!notationSteps.length) warnings.push('Không có practice step từ notation timeline');
  if (emptyNotationEvents > 0) warnings.push(`Có ${emptyNotationEvents} onset rỗng bị bỏ qua khi luyện tập`);
  if (duplicatePitchSteps > 0) warnings.push(`Có ${duplicatePitchSteps} step bị trùng pitch`);
  if (performanceTimeline && performanceDriftPct > 8) warnings.push(`Timing MIDI gốc lệch ${round(performanceDriftPct)}% so với XML sạch; Wait Mode nên khóa theo XML sạch`);
  if (importReport?.quality === 'warning') warnings.push(...safeArray(importReport.warnings));

  return {
    version: 'midi-practice-report-v1',
    createdAt: new Date().toISOString(),
    notationStepCount: notationSteps.length,
    performanceStepCount: performanceSteps.length,
    notationTotalTicks,
    performanceTotalTicks,
    performanceDriftPct: round(performanceDriftPct),
    firstTick,
    lastTick,
    maxChordSize,
    emptyNotationEvents,
    duplicatePitchSteps,
    recommendedPracticeTimeline: 'notation',
    recommendedPlaybackTimeline: performanceTimeline ? 'performance-or-notation' : 'notation',
    quality: warnings.length ? 'warning' : 'pass',
    warnings
  };
}

export default createMidiPracticeReport;
