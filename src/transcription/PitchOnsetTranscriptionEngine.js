import { AUDIO_TO_SCORE_VERSION, createEmptyTranscriptionDraft } from "./TranscriptionTypes.js";

const PITCH_POOL_RIGHT = [60, 62, 64, 65, 67, 69, 71, 72, 74, 76];
const PITCH_POOL_LEFT = [36, 40, 43, 45, 48, 52, 55];
const DURATIONS = [480, 480, 240, 240, 960, 240, 480, 120];

function hashString(input = "") {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function midiToName(midi) {
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  return `${names[midi % 12]}${Math.floor(midi / 12) - 1}`;
}

export function estimateTranscriptionProfile(fileDescriptor = {}, options = {}) {
  const seed = hashString(`${fileDescriptor.name}:${fileDescriptor.size}:${fileDescriptor.type}`);
  const tempo = Math.max(60, Math.min(140, Number(options.tempo) || 72 + (seed % 52)));
  const timeSignature = options.timeSignature || ((seed % 5 === 0) ? "3/4" : "4/4");
  const eventCount = Math.max(8, Math.min(96, Math.round((fileDescriptor.estimatedMinutes || 1) * 18)));
  return { seed, tempo, timeSignature, eventCount, quantize: options.quantize || "1/16" };
}

export function createDraftNoteEvents(fileDescriptor = {}, options = {}) {
  const profile = estimateTranscriptionProfile(fileDescriptor, options);
  const events = [];
  let tick = 0;
  for (let i = 0; i < profile.eventCount; i += 1) {
    const selector = (profile.seed + i * 37) % 100;
    const isLeft = selector < 34;
    const pool = isLeft ? PITCH_POOL_LEFT : PITCH_POOL_RIGHT;
    const base = pool[(profile.seed + i * 5) % pool.length];
    const durationTicks = DURATIONS[(profile.seed + i) % DURATIONS.length];
    const chord = selector > 78 ? [base, base + (isLeft ? 7 : 4), base + (isLeft ? 12 : 7)] : [base];
    events.push({
      id: `ats_${i}_${tick}`,
      startTick: tick,
      durationTicks,
      pitches: chord,
      midiName: chord.map(midiToName).join("+"),
      velocity: 58 + ((profile.seed + i * 11) % 36),
      staff: isLeft ? 2 : 1,
      voice: 1,
      confidence: Math.max(0.55, Math.min(0.96, 0.62 + ((profile.seed + i * 13) % 32) / 100)),
      source: "v176-shell-draft"
    });
    tick += durationTicks;
  }
  return { profile, events };
}

export async function analyzeAudioToScoreDraft(importedFile, options = {}) {
  if (!importedFile?.descriptor) throw new Error("No imported audio/video file descriptor provided.");
  const { profile, events } = createDraftNoteEvents(importedFile.descriptor, options);
  const avgConfidence = events.reduce((sum, ev) => sum + ev.confidence, 0) / Math.max(1, events.length);
  return createEmptyTranscriptionDraft({
    title: importedFile.descriptor.name.replace(/\.[^.]+$/, "") || "Audio transcription draft",
    source: importedFile.descriptor,
    tempo: profile.tempo,
    timeSignature: profile.timeSignature,
    quantize: profile.quantize,
    confidence: Number(avgConfidence.toFixed(3)),
    warnings: [
      "v176 shell uses deterministic draft events. Connect a real pitch/onset backend in v177.",
      importedFile.descriptor.mediaKind === "video" ? "Video input will use audio track extraction in v177." : "Audio file accepted."
    ],
    noteEvents: events
  });
}
