// src/midi/MidiConversionProfiles.js
// Central profile/quality-control logic for MIDI -> MusicXML conversion.
// Pure JS, browser/node safe.

import { PPQ } from "../core/constants.js";

export const MIDI_CONVERSION_PROFILES = Object.freeze({
  auto: {
    id: "auto",
    label: "Tự động",
    description: "Tự phân tích MIDI rồi chọn cấu hình notation phù hợp.",
    gridName: null,
    grid: null,
    splitPoint: 60,
    chordWindowRatio: 0.38,
    minDurationRatio: 0.5,
    sustainCleanup: true,
    readableDurations: true,
    forceTwoVoicePiano: true
  },
  clean: {
    id: "clean",
    label: "Piano sạch",
    description: "Mặc định tốt nhất: sạch khuông, hợp âm gọn, phù hợp luyện tập.",
    gridName: "1/16",
    grid: PPQ / 4,
    splitPoint: 60,
    chordWindowRatio: 0.38,
    minDurationRatio: 0.5,
    sustainCleanup: true,
    readableDurations: true,
    forceTwoVoicePiano: true
  },
  musescore: {
    id: "musescore",
    label: "Gần MuseScore",
    description: "Ưu tiên bản nhạc đẹp: de-jitter mạnh, gom chord, cắt sustain/overlap.",
    gridName: "1/16",
    grid: PPQ / 4,
    splitPoint: 60,
    chordWindowRatio: 0.45,
    minDurationRatio: 0.5,
    sustainCleanup: true,
    readableDurations: true,
    forceTwoVoicePiano: true
  },
  simple: {
    id: "simple",
    label: "Đơn giản",
    description: "Ít can thiệp, dùng cho MIDI đã được xuất sạch từ phần mềm notation.",
    gridName: "1/16",
    grid: PPQ / 4,
    splitPoint: 60,
    chordWindowRatio: 0.25,
    minDurationRatio: 0.5,
    sustainCleanup: true,
    readableDurations: true,
    forceTwoVoicePiano: true
  },
  performance: {
    id: "performance",
    label: "Giữ performance",
    description: "Giữ timing chi tiết hơn cho MIDI biểu diễn; khuông có thể phức tạp hơn.",
    gridName: "1/32",
    grid: PPQ / 8,
    splitPoint: 60,
    chordWindowRatio: 0.25,
    minDurationRatio: 0.5,
    sustainCleanup: false,
    readableDurations: true,
    forceTwoVoicePiano: true
  }
});

export const MIDI_CONVERSION_PROFILE_ORDER = ["auto", "clean", "musescore", "simple", "performance"];

function safeArray(x) { return Array.isArray(x) ? x : []; }
function clamp(n, min, max) { return Math.max(min, Math.min(max, Number(n) || min)); }
function round(n, digits = 2) { const p = 10 ** digits; return Math.round((Number(n) || 0) * p) / p; }

function nearestGridError(tick, grid) {
  const g = Math.max(1, Number(grid) || PPQ / 4);
  const v = Math.max(0, Number(tick) || 0);
  return Math.abs(v - Math.round(v / g) * g);
}

function median(values, fallback = 0) {
  const xs = values.map(Number).filter(Number.isFinite).sort((a, b) => a - b);
  if (!xs.length) return fallback;
  const mid = Math.floor(xs.length / 2);
  return xs.length % 2 ? xs[mid] : (xs[mid - 1] + xs[mid]) / 2;
}

export function analyzeMidiForConversion(midiData = {}) {
  const notes = safeArray(midiData.notes)
    .filter((n) => Number.isFinite(Number(n.start)) && Number.isFinite(Number(n.end)) && Number(n.end) > Number(n.start))
    .sort((a, b) => a.start - b.start || a.pitch - b.pitch);
  const tempos = safeArray(midiData.tempos);
  const pedalEvents = safeArray(midiData.pedalEvents);
  const totalTicks = Number(midiData.totalTicks || 0) || Math.max(0, ...notes.map((n) => Number(n.end || 0)));

  const grids = [
    { name: "1/8", grid: PPQ / 2 },
    { name: "1/16", grid: PPQ / 4 },
    { name: "1/32", grid: PPQ / 8 }
  ];
  const sample = notes.slice(0, 1600);
  const gridScores = grids.map((g) => {
    let startErr = 0;
    let endErr = 0;
    for (const n of sample) {
      startErr += nearestGridError(n.start, g.grid);
      endErr += nearestGridError(n.end, g.grid);
    }
    const denom = Math.max(1, sample.length);
    return { ...g, avgStartError: round(startErr / denom), avgEndError: round(endErr / denom), avgError: round((startErr + endErr * 0.35) / denom) };
  });

  const durations = notes.map((n) => Math.max(1, Number(n.end) - Number(n.start)));
  let overlapCount = 0;
  let closeAttackCount = 0;
  let repeatedPitchOverlap = 0;
  for (let i = 1; i < notes.length; i += 1) {
    const prev = notes[i - 1];
    const cur = notes[i];
    if (Number(prev.end) > Number(cur.start)) overlapCount += 1;
    if (Math.abs(Number(cur.start) - Number(prev.start)) <= PPQ / 24) closeAttackCount += 1;
    if (prev.pitch === cur.pitch && Number(prev.end) > Number(cur.start)) repeatedPitchOverlap += 1;
  }

  const trackCount = Number(midiData.trackCount || 0);
  const channelCount = new Set(notes.map((n) => Number(n.channel || 0))).size;
  const rightCount = notes.filter((n) => Number(n.pitch) >= 60).length;
  const leftCount = notes.length - rightCount;
  const hasBothHands = rightCount > 0 && leftCount > 0;
  const avgDensityPerMeasure = totalTicks > 0 ? notes.length / Math.max(1, totalTicks / (PPQ * 4)) : notes.length;
  const bestGrid = gridScores.reduce((best, cur) => {
    const penalty = cur.name === "1/32" ? 6 : cur.name === "1/8" ? 2 : 0;
    const score = cur.avgError + penalty;
    const bestScore = best.avgError + (best.name === "1/32" ? 6 : best.name === "1/8" ? 2 : 0);
    return score < bestScore ? cur : best;
  }, gridScores[1]);

  const issueFlags = {
    noTempo: !tempos.length,
    heavyPedal: pedalEvents.length > 10,
    highJitter: bestGrid.avgStartError > PPQ / 28,
    densePerformance: avgDensityPerMeasure > 18,
    manyOverlaps: overlapCount > notes.length * 0.18,
    repeatedPitchOverlap: repeatedPitchOverlap > 0,
    oneHandOnly: notes.length > 12 && !hasBothHands
  };

  return {
    version: "midi-conversion-analysis-v1",
    noteCount: notes.length,
    totalTicks,
    ppq: midiData.ppq || PPQ,
    trackCount,
    channelCount,
    tempoChanges: tempos.length,
    pedalEvents: pedalEvents.length,
    rightCount,
    leftCount,
    hasBothHands,
    medianDuration: round(median(durations, PPQ)),
    overlapCount,
    closeAttackCount,
    repeatedPitchOverlap,
    avgDensityPerMeasure: round(avgDensityPerMeasure),
    gridScores,
    bestGridName: bestGrid.name,
    bestGrid: bestGrid.grid,
    issueFlags
  };
}

export function recommendMidiConversionProfile(midiData = {}, requestedProfile = "auto") {
  const analysis = analyzeMidiForConversion(midiData);
  const requested = String(requestedProfile || "auto").toLowerCase();
  if (requested && requested !== "auto" && MIDI_CONVERSION_PROFILES[requested]) {
    return { requestedProfile: requested, selectedProfile: requested, analysis, autoReason: "Người dùng chọn thủ công" };
  }

  const f = analysis.issueFlags || {};
  let selectedProfile = "clean";
  const reasons = [];
  if (f.heavyPedal || f.manyOverlaps || f.highJitter || f.densePerformance) {
    selectedProfile = "musescore";
    if (f.heavyPedal) reasons.push("MIDI có nhiều pedal/sustain");
    if (f.manyOverlaps) reasons.push("nhiều nốt overlap");
    if (f.highJitter) reasons.push("attack lệch lưới nhiều");
    if (f.densePerformance) reasons.push("mật độ nốt cao");
  } else if (analysis.bestGridName === "1/32") {
    selectedProfile = "performance";
    reasons.push("MIDI có chi tiết nhỏ phù hợp lưới 1/32");
  } else if (!f.highJitter && !f.manyOverlaps && analysis.bestGridName === "1/16") {
    selectedProfile = "clean";
    reasons.push("MIDI sạch, dùng piano clean");
  }

  return {
    requestedProfile: "auto",
    selectedProfile,
    analysis,
    autoReason: reasons.join(" · ") || "Chọn piano clean mặc định"
  };
}

export function resolveMidiConversionOptions(midiData = {}, options = {}) {
  const profileRequest = options.profile || options.conversionProfile || "auto";
  const rec = recommendMidiConversionProfile(midiData, profileRequest);
  const profile = MIDI_CONVERSION_PROFILES[rec.selectedProfile] || MIDI_CONVERSION_PROFILES.clean;
  const grid = Number(options.grid || profile.grid || rec.analysis.bestGrid || PPQ / 4);
  const chordWindow = clamp(options.chordWindow || grid * (profile.chordWindowRatio || 0.38), 8, grid * 0.75);
  const minDuration = Math.max(PPQ / 16, Math.round(grid * (profile.minDurationRatio || 0.5)));
  return {
    ...options,
    profile: profile.id,
    requestedProfile: rec.requestedProfile,
    selectedProfile: profile.id,
    profileLabel: profile.label,
    profileDescription: profile.description,
    autoReason: rec.autoReason,
    conversionAnalysis: rec.analysis,
    grid,
    gridName: profile.gridName || rec.analysis.bestGridName || "auto",
    chordWindow,
    minDuration,
    splitPoint: Number(options.splitPoint || profile.splitPoint || 60),
    sustainCleanup: options.sustainCleanup ?? profile.sustainCleanup,
    readableDurations: options.readableDurations ?? profile.readableDurations,
    forceTwoVoicePiano: options.forceTwoVoicePiano ?? profile.forceTwoVoicePiano
  };
}

export function buildMidiAutoFixPlan(analysis = {}, selectedProfile = "clean") {
  const flags = analysis.issueFlags || {};
  const plan = [];
  if (flags.noTempo) plan.push("Không có tempo: dùng 120 BPM mặc định và ghi rõ trong report.");
  if (flags.highJitter) plan.push("De-jitter attack: snap start/end về lưới notation đã chọn.");
  if (flags.heavyPedal || flags.manyOverlaps) plan.push("Cắt sustain/overlap để khuông nhạc sạch, giữ MIDI gốc cho chế độ phát biểu diễn.");
  if (analysis.closeAttackCount > 0) plan.push("Gom các attack rất gần nhau thành hợp âm thật.");
  if (flags.oneHandOnly) plan.push("MIDI thiếu metadata tay trái/phải: tách tay bằng split point C4.");
  if (selectedProfile === "performance") plan.push("Giữ lưới mịn hơn để phát/waterfall gần MIDI gốc.");
  if (!plan.length) plan.push("MIDI đủ sạch: chỉ normalize PPQ, tách 2 tay và xuất MusicXML.");
  return plan;
}

export default MIDI_CONVERSION_PROFILES;
