// src/midi/MidiImportDiagnostics.js
// Diagnostics for MIDI import quality. Pure JS, browser/node safe.

import { PPQ, DEFAULT_TEMPO } from "../core/constants.js";

function round(n, digits = 2) {
  const p = 10 ** digits;
  return Math.round((Number(n) || 0) * p) / p;
}

function safeArray(x) {
  return Array.isArray(x) ? x : [];
}

function countRegex(text = "", re) {
  const m = String(text || "").match(re);
  return m ? m.length : 0;
}

function extractDurationsFromXml(xml = "") {
  const out = [];
  const re = /<duration>\s*([0-9]+)\s*<\/duration>/g;
  let m;
  while ((m = re.exec(xml))) out.push(Number(m[1]));
  return out.filter((n) => Number.isFinite(n) && n > 0);
}

export function estimateMusicXmlDurationTicks(xml = "") {
  // Good enough for diagnostics: sum note durations by voice and keep the max.
  const measureRe = /<measure\b[^>]*>([\s\S]*?)<\/measure>/g;
  let total = 0;
  let match;

  while ((match = measureRe.exec(String(xml || "")))) {
    const body = match[1];
    const voiceDur = new Map();
    const noteRe = /<note\b[^>]*>([\s\S]*?)<\/note>/g;
    let n;
    while ((n = noteRe.exec(body))) {
      const noteBody = n[1];
      if (/<chord\s*\/>/.test(noteBody)) continue;
      const dur = Number((noteBody.match(/<duration>\s*([0-9]+)\s*<\/duration>/) || [])[1] || 0);
      const voice = Number((noteBody.match(/<voice>\s*([0-9]+)\s*<\/voice>/) || [])[1] || 1);
      if (dur > 0) voiceDur.set(voice, (voiceDur.get(voice) || 0) + dur);
    }
    let measureMax = 0;
    for (const v of voiceDur.values()) measureMax = Math.max(measureMax, v);
    // Fallback for very small XML fragments.
    if (!measureMax) {
      const ds = extractDurationsFromXml(body);
      measureMax = ds.reduce((a, b) => a + b, 0);
    }
    total += measureMax;
  }
  return total;
}

export function createMidiImportReport({ midiData, performanceTimeline, converted, xml } = {}) {
  const sourceXml = xml || converted?.xml || "";
  const notes = safeArray(midiData?.notes);
  const performanceNotes = safeArray(performanceTimeline?.playbackNotes || performanceTimeline?.notes);
  const tempos = safeArray(midiData?.tempos);
  const timeSigs = safeArray(midiData?.timeSignatures);
  const stats = converted?.stats || {};

  const midiTotalTicks = Math.max(0, Number(midiData?.totalTicks || 0));
  const xmlTotalTicks = estimateMusicXmlDurationTicks(sourceXml) || Number(stats.measureCount || 0) * Number(stats.measureTicks || PPQ * 4);
  const durationDriftPct = midiTotalTicks > 0 ? Math.abs(xmlTotalTicks - midiTotalTicks) / midiTotalTicks * 100 : 0;

  const rightNotes = notes.filter((n) => Number(n.pitch) >= 60).length;
  const leftNotes = notes.filter((n) => Number(n.pitch) < 60).length;
  const hiddenRests = countRegex(sourceXml, /print-object="no"/g);
  const chordTags = countRegex(sourceXml, /<chord\s*\/>/g);
  const voiceTags = Array.from(String(sourceXml).matchAll(/<voice>\s*([0-9]+)\s*<\/voice>/g)).map((m) => Number(m[1]));
  const maxVoice = voiceTags.length ? Math.max(...voiceTags) : 0;
  const tempoBpm = tempos[0]?.bpm || stats.tempoBpm || DEFAULT_TEMPO;

  const conversionProfile = stats.conversionProfile || "unknown";
  const profileReason = stats.profileReason || "";
  const autoFixPlan = Array.isArray(stats.autoFixPlan) ? stats.autoFixPlan : [];

  const warnings = [];
  if (durationDriftPct > 3) warnings.push(`Duration drift ${round(durationDriftPct)}% giữa MIDI và XML`);
  if (maxVoice > 2) warnings.push(`XML có voice phụ > 2: max voice ${maxVoice}`);
  if (hiddenRests > 0) warnings.push(`XML còn ${hiddenRests} hidden rest`);
  if (!sourceXml.includes("<staves>2</staves>")) warnings.push("XML không khai báo grand staff 2 khuông");
  if (!tempos.length) warnings.push("MIDI không có tempo rõ ràng, dùng mặc định");

  return {
    version: "midi-import-report-v1",
    createdAt: new Date().toISOString(),
    fileName: midiData?.name || converted?.title || "Imported MIDI",
    ppq: midiData?.ppq || PPQ,
    internalPpq: midiData?.internalPpq || PPQ,
    scale: midiData?.scale || 1,
    format: midiData?.format,
    trackCount: midiData?.trackCount || 0,
    tempoBpm: round(tempoBpm, 3),
    tempoChanges: tempos.length,
    timeSignature: timeSigs[0] ? `${timeSigs[0].numerator}/${timeSigs[0].denominator}` : `${stats.beats || 4}/${stats.beatType || 4}`,
    keyFifths: midiData?.keySignatures?.[0]?.fifths || 0,
    rawNoteCount: notes.length,
    notationNoteCount: stats.noteCount || countRegex(sourceXml, /<note\b/g),
    performanceNoteCount: performanceNotes.length,
    rightHandRaw: rightNotes,
    leftHandRaw: leftNotes,
    chordTags,
    hiddenRests,
    maxVoice,
    quantize: stats.quantize || "auto",
    conversionProfile,
    profileLabel: stats.profileLabel || conversionProfile,
    profileReason,
    autoFixPlan,
    conversionAnalysis: stats.conversionAnalysis || null,
    measureCount: stats.measureCount || 0,
    midiTotalTicks,
    xmlTotalTicks,
    durationDriftPct: round(durationDriftPct, 3),
    quality: warnings.length ? "warning" : "pass",
    warnings
  };
}

export function summarizeMidiImportReport(report) {
  if (!report) return "Chưa có MIDI report";
  const status = report.quality === "pass" ? "PASS" : "CẦN KIỂM TRA";
  return `${status}: profile ${report.profileLabel || report.conversionProfile || "auto"}, PPQ ${report.ppq}→${report.internalPpq}, tempo ${report.tempoBpm} BPM, ${report.rawNoteCount} note, quantize ${report.quantize}, lệch duration ${report.durationDriftPct}%`;
}

export default createMidiImportReport;
