// src/composer/ComposerMultiVoicePianoEngine.js
// v126 — Multi-voice / Piano Notation Engine

export const COMPOSER_MULTI_VOICE_PIANO_VERSION = 126;

export function voiceStemDirection(staff = 1, voice = 1) {
  const v = Number(voice || 1);
  if (v === 1) return "up";
  if (v === 2) return "down";
  return staff === 1 ? "up" : "down";
}

export function voiceRestYOffset(voice = 1, lineGap = 7) {
  const v = Number(voice || 1);
  if (v === 1) return -lineGap * 1.4;
  if (v === 2) return lineGap * 1.6;
  if (v === 3) return -lineGap * 3.0;
  if (v === 4) return lineGap * 3.0;
  return 0;
}

export function analyzePianoVoices(state = {}) {
  const measures = state.measures || [];
  const warnings = [];
  const stats = { measures: measures.length, staffVoices: {}, chords: 0, crossStaffCandidates: 0, fingering: 0, pedal: 0 };
  for (const [mi, measure] of measures.entries()) {
    for (const staff of [1, 2]) {
      const events = measure.events?.[staff] || [];
      const voices = new Set(events.map((e) => Number(e.voice || 1)));
      stats.staffVoices[`m${mi+1}s${staff}`] = [...voices].sort();
      for (const ev of events) {
        if ((ev.pitches || []).length > 1) stats.chords += 1;
        if (ev.notation?.fingering) stats.fingering += 1;
        if (ev.notation?.pedal || ev.notation?.pedalStart || ev.notation?.pedalLineStart) stats.pedal += 1;
        if (!ev.rest && staff === 1 && Math.min(...(ev.pitches || [72])) < 60) stats.crossStaffCandidates += 1;
        if (!ev.rest && staff === 2 && Math.max(...(ev.pitches || [48])) > 60) stats.crossStaffCandidates += 1;
      }
      if (voices.size > 2) warnings.push(`Ô ${mi+1} staff ${staff} có ${voices.size} voice; cần kiểm tra rest/stem.`);
    }
  }
  return { version: COMPOSER_MULTI_VOICE_PIANO_VERSION, stats, warnings, ok: warnings.length === 0 };
}

export function applyPianoVoiceDefaultsToEvent(event = {}, staff = 1) {
  const voice = Number(event.voice || 1);
  return {
    ...event,
    staff,
    voice,
    notation: {
      ...(event.notation || {}),
      stemDirection: event.notation?.stemDirection || voiceStemDirection(staff, voice),
      restYOffset: event.rest ? voiceRestYOffset(voice) : (event.notation?.restYOffset || 0)
    }
  };
}

export function normalizePianoVoices(state = {}) {
  return {
    ...state,
    measures: (state.measures || []).map((m) => ({
      ...m,
      events: {
        1: (m.events?.[1] || []).map((ev) => applyPianoVoiceDefaultsToEvent(ev, 1)),
        2: (m.events?.[2] || []).map((ev) => applyPianoVoiceDefaultsToEvent(ev, 2))
      }
    }))
  };
}
