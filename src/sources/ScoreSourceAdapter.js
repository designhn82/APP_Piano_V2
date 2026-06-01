// src/sources/ScoreSourceAdapter.js
// Load XML/MXL/MIDI through one safe adapter. MIDI is converted to MusicXML so existing code remains unchanged.

import { readXmlFile } from "../core/reader.js";
import { parseMidiFile } from "../midi/MidiFileReader.js";
import { midiDataToTimeline } from "../midi/MidiTimelineAdapter.js";
import { midiToMusicXml } from "../midi/MidiToMusicXml.js";
import { createMidiImportReport } from "../midi/MidiImportDiagnostics.js";
import { createMidiPracticeReport } from "../midi/MidiPracticeDiagnostics.js";
import { resolveMidiConversionOptions } from "../midi/MidiConversionProfiles.js";

export function isMidiFileName(name = "") {
  return /\.(mid|midi)$/i.test(String(name));
}

export function isXmlScoreFileName(name = "") {
  return /\.(xml|musicxml|mxl)$/i.test(String(name));
}

export async function loadScoreSource(file, options = {}) {
  if (!file) throw new Error("Chưa chọn file");
  const name = file.name || "Untitled";

  if (isMidiFileName(name)) {
    const midiData = await parseMidiFile(file);
    // Tách 2 dòng dữ liệu:
    // - performanceTimeline: giữ timing biểu diễn gốc của MIDI, dùng cho audio/waterfall khi người dùng chọn "MIDI gốc".
    // - notationXml: bản MusicXML đã làm sạch/quantize, dùng cho OSMD/cursor/practice.
    const resolvedOptions = resolveMidiConversionOptions(midiData, options);
    const performanceTimeline = midiDataToTimeline(midiData, { ...resolvedOptions, quantize: false });
    const converted = midiToMusicXml(midiData, { title: name.replace(/\.(mid|midi)$/i, ""), ...resolvedOptions });
    const notationTimeline = midiDataToTimeline(midiData, resolvedOptions);
    const importReport = createMidiImportReport({ midiData, performanceTimeline, converted });
    const practiceReport = createMidiPracticeReport({ notationTimeline, performanceTimeline, importReport });
    return {
      type: "midi",
      title: converted.title,
      originalName: name,
      xml: converted.xml,
      timeline: notationTimeline,
      performanceTimeline,
      notationXml: converted.xml,
      midiData,
      warnings: [...(midiData.warnings || []), ...(performanceTimeline.warnings || []), ...(notationTimeline.warnings || []), ...(converted.warnings || [])],
      stats: converted.stats,
      conversionOptions: resolvedOptions,
      importReport,
      practiceReport,
      source: "midi-converted"
    };
  }

  if (isXmlScoreFileName(name)) {
    const xml = await readXmlFile(file);
    return {
      type: "musicxml",
      title: name,
      originalName: name,
      xml,
      timeline: null,
      warnings: [],
      source: "musicxml"
    };
  }

  throw new Error(`Định dạng chưa hỗ trợ: ${name}`);
}

export default loadScoreSource;
