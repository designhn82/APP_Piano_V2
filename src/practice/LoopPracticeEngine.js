// src/practice/LoopPracticeEngine.js
// Loop-measure helpers for Wait Mode / Practice Engine.
// Pure functions only so the loop logic can be regression-tested without React.

function safeArray(x) {
  return Array.isArray(x) ? x : [];
}

function hasPlayableNotes(ev) {
  return safeArray(ev?.notes).some((n) => !n?.rest && Number(n?.pitch) > 0);
}

function eventMeasureNumber(timeline, ev) {
  const fromNote = safeArray(ev?.notes).find((n) => n?.measureNumber != null)?.measureNumber;
  if (fromNote != null) return String(fromNote);
  const tick = Number(ev?.tick || 0);
  const pm = safeArray(timeline?.playbackMeasures).find((m) => tick >= Number(m.start || 0) && tick < Number(m.end || 0));
  return pm?.measureNumber != null ? String(pm.measureNumber) : "?";
}

export function getMeasureOptions(timeline = {}) {
  const seen = new Set();
  const out = [];
  for (const m of safeArray(timeline.playbackMeasures)) {
    const label = String(m.measureNumber ?? m.displayMeasureIndex ?? out.length + 1);
    if (seen.has(label)) continue;
    seen.add(label);
    out.push({
      value: label,
      label,
      start: Number(m.start || 0),
      end: Number(m.end || 0),
      displayMeasureIndex: m.displayMeasureIndex ?? out.length
    });
  }

  if (!out.length) {
    const events = safeArray(timeline.onsetEvents);
    const byMeasure = new Map();
    for (const ev of events) {
      const label = eventMeasureNumber(timeline, ev);
      if (!byMeasure.has(label)) byMeasure.set(label, { value: label, label, start: Number(ev.tick || 0), end: Number(ev.maxEnd || ev.tick || 0) });
      else byMeasure.get(label).end = Math.max(byMeasure.get(label).end, Number(ev.maxEnd || ev.tick || 0));
    }
    return [...byMeasure.values()].sort((a, b) => a.start - b.start);
  }
  return out.sort((a, b) => a.start - b.start);
}

export function resolveLoopRange(timeline = {}, { enabled = false, startMeasure = "", endMeasure = "" } = {}) {
  const measures = getMeasureOptions(timeline);
  const events = safeArray(timeline.onsetEvents);
  const maxEventIndex = Math.max(0, events.length - 1);
  if (!enabled || !measures.length || !events.length) {
    return {
      enabled: false,
      measures,
      startMeasure: measures[0]?.value || "",
      endMeasure: measures[measures.length - 1]?.value || "",
      startTick: 0,
      endTick: Number(timeline.totalTicks || events[maxEventIndex]?.maxEnd || 0),
      startIndex: 0,
      endIndex: maxEventIndex,
      playableStepCount: events.filter(hasPlayableNotes).length
    };
  }

  const startIdxRaw = Math.max(0, measures.findIndex((m) => m.value === String(startMeasure)));
  const endIdxRaw = Math.max(0, measures.findIndex((m) => m.value === String(endMeasure)));
  const lo = Math.min(startIdxRaw, endIdxRaw < 0 ? startIdxRaw : endIdxRaw);
  const hi = Math.max(startIdxRaw, endIdxRaw < 0 ? startIdxRaw : endIdxRaw);
  const start = measures[lo] || measures[0];
  const end = measures[hi] || start;
  const startTick = Number(start.start || 0);
  const endTick = Number(end.end || timeline.totalTicks || startTick);

  let startIndex = events.findIndex((ev) => Number(ev.tick || 0) >= startTick && hasPlayableNotes(ev));
  if (startIndex < 0) startIndex = events.findIndex(hasPlayableNotes);
  let endIndex = -1;
  for (let i = events.length - 1; i >= 0; i -= 1) {
    const tick = Number(events[i]?.tick || 0);
    if (tick < endTick && hasPlayableNotes(events[i])) { endIndex = i; break; }
  }
  if (endIndex < 0) endIndex = startIndex >= 0 ? startIndex : maxEventIndex;
  if (startIndex > endIndex) startIndex = endIndex;

  const playableStepCount = events.slice(startIndex, endIndex + 1).filter(hasPlayableNotes).length;
  return {
    enabled: true,
    measures,
    startMeasure: start.value,
    endMeasure: end.value,
    startTick,
    endTick,
    startIndex: Math.max(0, startIndex),
    endIndex: Math.max(0, endIndex),
    playableStepCount
  };
}

export function filterNotesByHand(notes = [], handMode = "both") {
  const mode = handMode || "both";
  return safeArray(notes).filter((n) => {
    if (n?.rest || !(Number(n?.pitch) > 0)) return false;
    if (mode === "right") return Number(n.staff || 1) === 1;
    if (mode === "left") return Number(n.staff || 1) === 2;
    return true;
  });
}

export function expectedPitchesForEvent(ev, handMode = "both") {
  return [...new Set(filterNotesByHand(ev?.notes || [], handMode).map((n) => Number(n.pitch)).filter(Number.isFinite))].sort((a, b) => a - b);
}

export function findNextLoopStepIndex(timeline = {}, currentIndex = 0, loopRange = {}, handMode = "both") {
  const events = safeArray(timeline.onsetEvents);
  if (!events.length) return 0;
  const start = loopRange?.enabled ? Math.max(0, loopRange.startIndex || 0) : 0;
  const end = loopRange?.enabled ? Math.min(events.length - 1, loopRange.endIndex ?? events.length - 1) : events.length - 1;
  const from = Math.max(start, Math.min(end, Number(currentIndex) || 0));
  for (let i = from; i <= end; i += 1) {
    if (expectedPitchesForEvent(events[i], handMode).length) return i;
  }
  return start;
}

export function findPreviousLoopStepIndex(timeline = {}, currentIndex = 0, loopRange = {}, handMode = "both") {
  const events = safeArray(timeline.onsetEvents);
  if (!events.length) return 0;
  const start = loopRange?.enabled ? Math.max(0, loopRange.startIndex || 0) : 0;
  const end = loopRange?.enabled ? Math.min(events.length - 1, loopRange.endIndex ?? events.length - 1) : events.length - 1;
  const from = Math.max(start, Math.min(end, Number(currentIndex) || 0));
  for (let i = from; i >= start; i -= 1) {
    if (expectedPitchesForEvent(events[i], handMode).length) return i;
  }
  return start;
}

export function nextStepOrLoopStart(timeline = {}, currentIndex = 0, loopRange = {}, handMode = "both") {
  const events = safeArray(timeline.onsetEvents);
  if (!events.length) return { index: 0, loopCompleted: true };
  const start = loopRange?.enabled ? Math.max(0, loopRange.startIndex || 0) : 0;
  const end = loopRange?.enabled ? Math.min(events.length - 1, loopRange.endIndex ?? events.length - 1) : events.length - 1;
  for (let i = Math.max(start, Number(currentIndex) + 1 || 0); i <= end; i += 1) {
    if (expectedPitchesForEvent(events[i], handMode).length) return { index: i, loopCompleted: false };
  }
  if (loopRange?.enabled) return { index: findNextLoopStepIndex(timeline, start, loopRange, handMode), loopCompleted: true };
  return { index: end, loopCompleted: true };
}

export function recommendLoopTempo({ currentSpeed = 1, correctRounds = 0, wrongInRound = 0, autoTempo = false } = {}) {
  if (!autoTempo) return { speed: currentSpeed, changed: false, reason: "auto tempo off" };
  let next = Number(currentSpeed) || 1;
  let reason = "giữ tempo";
  if (wrongInRound > 0) {
    next = Math.max(0.45, Math.round((next - 0.05) * 100) / 100);
    reason = "còn lỗi trong vòng loop → giảm 5%";
  } else if (correctRounds > 0 && correctRounds % 3 === 0) {
    next = Math.min(1.25, Math.round((next + 0.05) * 100) / 100);
    reason = "đúng 3 vòng liên tiếp → tăng 5%";
  }
  return { speed: next, changed: next !== currentSpeed, reason };
}

export function createLoopPracticeReport({ timeline = {}, loopRange = {}, handMode = "both", rounds = 0, correctRounds = 0, wrongInRound = 0 } = {}) {
  const measures = getMeasureOptions(timeline);
  const range = loopRange?.enabled ? loopRange : resolveLoopRange(timeline, { enabled: false });
  return {
    version: 21,
    createdAt: new Date().toISOString(),
    enabled: !!loopRange?.enabled,
    handMode,
    measureCount: measures.length,
    startMeasure: range.startMeasure,
    endMeasure: range.endMeasure,
    startIndex: range.startIndex,
    endIndex: range.endIndex,
    playableStepCount: range.playableStepCount,
    rounds,
    correctRounds,
    wrongInRound,
    quality: range.playableStepCount > 0 ? "pass" : "warning",
    warnings: range.playableStepCount > 0 ? [] : ["Loop không có note để luyện"]
  };
}
