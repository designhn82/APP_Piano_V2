// v176 — Audio To Score module types and constants.
// This module is intentionally isolated from Composer core. It produces reviewable
// transcription drafts and only exports MusicXML/ScoreModel payloads on demand.

export const AUDIO_TO_SCORE_VERSION = "v176-audio-to-score-module-shell";

export const SUPPORTED_AUDIO_TO_SCORE_EXTENSIONS = Object.freeze([
  "mp3", "wav", "m4a", "aac", "ogg", "flac", "mp4", "mov", "webm", "mkv"
]);

export const TRANSCRIPTION_STAGE = Object.freeze({
  IDLE: "idle",
  FILE_READY: "file-ready",
  ANALYZING: "analyzing",
  DRAFT_READY: "draft-ready",
  EXPORTED: "exported",
  ERROR: "error"
});

export function isSupportedAudioToScoreFile(file = {}) {
  const name = String(file.name || "").toLowerCase();
  const ext = name.split(".").pop();
  const type = String(file.type || "").toLowerCase();
  return SUPPORTED_AUDIO_TO_SCORE_EXTENSIONS.includes(ext) || type.startsWith("audio/") || type.startsWith("video/");
}

export function createEmptyTranscriptionDraft(overrides = {}) {
  return {
    version: AUDIO_TO_SCORE_VERSION,
    title: "Audio transcription draft",
    source: null,
    tempo: 90,
    timeSignature: "4/4",
    quantize: "1/16",
    handSplitMidi: 60,
    confidence: 0,
    warnings: [],
    noteEvents: [],
    createdAt: new Date().toISOString(),
    ...overrides
  };
}
