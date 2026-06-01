// src/midi/MidiTimelineAdapter.js
import { PPQ, DEFAULT_TEMPO } from "../core/constants.js";
import { buildOnsetEvents } from "../core/timeline/onsetEvents.js";
import { quantizeMidiNotes, chooseBestQuantizeGrid } from "./MidiQuantizer.js";
import { splitMidiHands } from "./MidiHandSplitter.js";

export function midiDataToTimeline(midiData, options = {}) {
  const bestGrid = options.quantize === false ? null : chooseBestQuantizeGrid(midiData.notes || []);
  const quantized = options.quantize === false
    ? (midiData.notes || [])
    : quantizeMidiNotes(midiData.notes || [], { grid: options.grid || bestGrid.grid });
  const notes = splitMidiHands(quantized, midiData, options).map((n, index) => ({
    ...n,
    playbackId: n.playbackId || `midi_pb_${index}`,
    displayStart: n.start,
    displayEnd: n.end,
    measureIndex: Math.floor((n.start || 0) / (PPQ * 4)),
    measureNumber: Math.floor((n.start || 0) / (PPQ * 4)) + 1,
    symbols: n.symbols || { midiImport: true }
  }));

  const totalTicks = Math.max(PPQ * 4, midiData.totalTicks || 0, ...notes.map((n) => n.end || 0));
  const measureTicks = PPQ * 4;
  const measureCount = Math.max(1, Math.ceil(totalTicks / measureTicks));
  const playbackMeasures = Array.from({ length: measureCount }, (_, i) => ({
    index: i,
    measureNumber: i + 1,
    displayMeasureIndex: i,
    start: i * measureTicks,
    end: (i + 1) * measureTicks,
    duration: measureTicks,
    repeatPass: 1
  }));

  return {
    sourceType: "midi",
    title: midiData.name || "Imported MIDI",
    tempos: midiData.tempos?.length ? midiData.tempos : [{ tick: 0, bpm: DEFAULT_TEMPO }],
    notes,
    onsetEvents: buildOnsetEvents(notes),
    playbackNotes: notes,
    playbackMeasures,
    playOrder: playbackMeasures.map((m) => ({ measureNumber: m.measureNumber, repeatPass: 1 })),
    score: {
      partCount: 1,
      measures: playbackMeasures,
      displayNotes: notes
    },
    totalTicks,
    warnings: [...(midiData.warnings || []), bestGrid ? `Quantize tự động: ${bestGrid.name}` : "Không quantize"]
  };
}

export default midiDataToTimeline;
