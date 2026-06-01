import { transcriptionDraftToMusicXml } from "./TranscriptionToMusicXml.js";

export function transcriptionDraftToScoreModel(draft = {}) {
  const measures = new Map();
  for (const ev of draft.noteEvents || []) {
    const measureIndex = Math.floor(Number(ev.startTick || 0) / 1920);
    if (!measures.has(measureIndex)) measures.set(measureIndex, { index: measureIndex, events: [] });
    measures.get(measureIndex).events.push({
      type: "note",
      tick: Number(ev.startTick || 0) % 1920,
      durationTicks: ev.durationTicks,
      pitches: ev.pitches,
      staff: ev.staff,
      voice: ev.voice || 1,
      velocity: ev.velocity,
      confidence: ev.confidence
    });
  }
  return {
    version: "v176-transcription-scoremodel-bridge",
    title: draft.title || "Audio transcription draft",
    tempo: draft.tempo || 90,
    timeSignature: draft.timeSignature || "4/4",
    measures: Array.from(measures.values()),
    source: draft.source,
    musicXml: transcriptionDraftToMusicXml(draft)
  };
}
