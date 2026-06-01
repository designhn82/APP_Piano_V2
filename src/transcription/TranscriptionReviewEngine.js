import { quantizeTranscriptionEvents } from "./RhythmQuantizer.js";
import { splitHandsByMidi, summarizeHandSplit } from "./HandSplitEngine.js";

export function refineTranscriptionDraft(draft = {}, options = {}) {
  const quantize = options.quantize || draft.quantize || "1/16";
  const splitMidi = Number(options.handSplitMidi || draft.handSplitMidi || 60);
  const quantized = quantizeTranscriptionEvents(draft.noteEvents || [], quantize, Number(options.quantizeStrength ?? 1));
  const split = splitHandsByMidi(quantized, splitMidi);
  return {
    ...draft,
    quantize,
    handSplitMidi: splitMidi,
    noteEvents: split,
    handSplitSummary: summarizeHandSplit(split),
    reviewedAt: new Date().toISOString()
  };
}

export function buildTranscriptionReviewSummary(draft = {}) {
  const events = draft.noteEvents || [];
  const avg = events.reduce((sum, ev) => sum + Number(ev.confidence || 0), 0) / Math.max(1, events.length);
  const lowConfidence = events.filter((ev) => Number(ev.confidence || 0) < 0.68).length;
  const chords = events.filter((ev) => (ev.pitches || []).length > 1).length;
  return {
    events: events.length,
    chords,
    lowConfidence,
    averageConfidence: Number(avg.toFixed(3)),
    treble: events.filter((ev) => Number(ev.staff) === 1).length,
    bass: events.filter((ev) => Number(ev.staff) === 2).length,
    readyForScoreStudio: events.length > 0
  };
}
