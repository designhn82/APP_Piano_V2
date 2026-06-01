// src/composer/hybrid/HybridPlaybackFromEditedScore.js
// v185 — Playback From Edited Score
// Deterministic playback event queue built from the current edited Composer state.

import { COMPOSER_DIVISIONS, getTimeSignature, midiToLabel } from '../ComposerEngine.js';

export const HYBRID_PLAYBACK_FROM_EDITED_SCORE_VERSION = 'v185-playback-from-edited-score';

function measureCapacityTicks(state = {}, measureIndex = 0) {
  const measure = state.measures?.[measureIndex];
  const tsId = measure?.structure?.timeSignature || state.timeSignature || '4/4';
  const ts = getTimeSignature(tsId) || getTimeSignature('4/4');
  return Number(ts.ticks || COMPOSER_DIVISIONS * 4);
}

function eventTicks(ev = {}) {
  return Number(ev.duration || ev.ticks || 0);
}

function eventVelocity(ev = {}) {
  const dynamic = ev.notation?.dynamic || '';
  const map = { ppp: 28, pp: 38, p: 50, mp: 64, mf: 78, f: 92, ff: 108, fff: 122, sfz: 127 };
  return Math.max(1, Math.min(127, Number(ev.velocity || map[dynamic] || 88)));
}

export function buildHybridPlaybackTimelineFromEditedScore(state = {}, options = {}) {
  const tempo = Number(options.tempo || state.tempo || 90);
  const quarterMs = 60000 / Math.max(20, tempo);
  const tickMs = quarterMs / COMPOSER_DIVISIONS;
  const audioEvents = [];
  const cursorEvents = [];
  const waterfallEvents = [];
  const measures = Array.isArray(state.measures) ? state.measures : [];
  let absoluteTick = 0;

  measures.forEach((measure, measureIndex) => {
    const measureStartTick = absoluteTick;
    [1, 2].forEach((staff) => {
      let localTick = 0;
      const events = measure?.events?.[staff] || [];
      events.forEach((ev, eventIndex) => {
        const ticks = Math.max(1, eventTicks(ev));
        const startTick = measureStartTick + localTick;
        const endTick = startTick + ticks;
        const occurrenceId = `m${measureIndex + 1}-s${staff}-e${eventIndex}`;
        cursorEvents.push({
          id: `${occurrenceId}-cursor`,
          occurrenceId,
          measureIndex,
          staff,
          eventIndex,
          startTick,
          endTick,
          startMs: Math.round(startTick * tickMs),
          endMs: Math.round(endTick * tickMs),
          rest: Boolean(ev.rest)
        });
        if (!ev.rest) {
          const pitches = Array.isArray(ev.pitches) ? ev.pitches.map(Number) : [];
          pitches.forEach((midi, pitchIndex) => {
            const noteId = `${occurrenceId}-p${pitchIndex}-${midi}`;
            audioEvents.push({
              id: `${noteId}-on`,
              type: 'noteOn',
              occurrenceId,
              measureIndex,
              staff,
              eventIndex,
              pitchIndex,
              midi,
              label: midiToLabel(midi),
              velocity: eventVelocity(ev),
              tick: startTick,
              ms: Math.round(startTick * tickMs),
              durationTicks: ticks,
              durationMs: Math.round(ticks * tickMs)
            });
            audioEvents.push({
              id: `${noteId}-off`,
              type: 'noteOff',
              occurrenceId,
              measureIndex,
              staff,
              eventIndex,
              pitchIndex,
              midi,
              label: midiToLabel(midi),
              tick: endTick,
              ms: Math.round(endTick * tickMs)
            });
            waterfallEvents.push({
              id: noteId,
              occurrenceId,
              measureIndex,
              staff,
              eventIndex,
              midi,
              label: midiToLabel(midi),
              startTick,
              endTick,
              startMs: Math.round(startTick * tickMs),
              durationMs: Math.round(ticks * tickMs),
              notation: { ...(ev.notation || {}) }
            });
          });
        }
        localTick += ticks;
      });
    });
    absoluteTick += measureCapacityTicks(state, measureIndex);
  });

  audioEvents.sort((a, b) => a.tick - b.tick || (a.type === 'noteOff' ? 1 : -1));
  cursorEvents.sort((a, b) => a.startTick - b.startTick || a.staff - b.staff || a.eventIndex - b.eventIndex);
  waterfallEvents.sort((a, b) => a.startTick - b.startTick || a.midi - b.midi);

  return {
    version: HYBRID_PLAYBACK_FROM_EDITED_SCORE_VERSION,
    source: 'edited-hybrid-composer-state',
    tempo,
    tickMs,
    durationTicks: absoluteTick,
    durationMs: Math.round(absoluteTick * tickMs),
    audioEvents,
    cursorEvents,
    waterfallEvents,
    noteOnCount: audioEvents.filter((e) => e.type === 'noteOn').length,
    noteOffCount: audioEvents.filter((e) => e.type === 'noteOff').length,
    summary: `Playback v185: ${audioEvents.filter((e) => e.type === 'noteOn').length} noteOn từ score đang sửa`
  };
}

export function verifyHybridPlaybackMatchesEditedScore(state = {}) {
  const timeline = buildHybridPlaybackTimelineFromEditedScore(state);
  const expectedPitches = [];
  for (const measure of state.measures || []) {
    [1, 2].forEach((staff) => {
      for (const ev of measure?.events?.[staff] || []) {
        if (!ev.rest) expectedPitches.push(...(ev.pitches || []).map(Number));
      }
    });
  }
  const actualPitches = timeline.audioEvents.filter((e) => e.type === 'noteOn').map((e) => e.midi);
  const issues = [];
  if (JSON.stringify([...expectedPitches].sort((a, b) => a - b)) !== JSON.stringify([...actualPitches].sort((a, b) => a - b))) {
    issues.push({ severity: 'error', code: 'PLAYBACK_PITCH_MISMATCH', expected: expectedPitches, actual: actualPitches, message: 'Playback không phát đúng các pitch vừa soạn' });
  }
  if (timeline.noteOnCount !== timeline.noteOffCount) {
    issues.push({ severity: 'error', code: 'NOTE_ON_OFF_MISMATCH', expected: timeline.noteOnCount, actual: timeline.noteOffCount, message: 'Số noteOn/noteOff không cân bằng' });
  }
  return {
    version: HYBRID_PLAYBACK_FROM_EDITED_SCORE_VERSION,
    ok: issues.length === 0,
    timeline,
    issues,
    summary: issues.length ? `Playback v185 còn ${issues.length} lỗi` : timeline.summary
  };
}
