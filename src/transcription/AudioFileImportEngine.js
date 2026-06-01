import { AUDIO_TO_SCORE_VERSION, isSupportedAudioToScoreFile } from "./TranscriptionTypes.js";

export function describeAudioToScoreFile(file = {}) {
  const name = String(file.name || "untitled-audio");
  const type = String(file.type || "application/octet-stream");
  const size = Number(file.size || 0);
  const ext = name.includes(".") ? name.split(".").pop().toLowerCase() : "";
  const mediaKind = type.startsWith("video/") || ["mp4", "mov", "webm", "mkv"].includes(ext) ? "video" : "audio";
  return {
    version: AUDIO_TO_SCORE_VERSION,
    name,
    type,
    size,
    ext,
    mediaKind,
    supported: isSupportedAudioToScoreFile(file),
    estimatedMinutes: Math.max(0.25, Math.min(12, size / 1024 / 1024 / 1.6)),
    importedAt: new Date().toISOString()
  };
}

export async function readAudioToScoreFile(file) {
  const descriptor = describeAudioToScoreFile(file);
  if (!descriptor.supported) {
    throw new Error(`Unsupported audio/video file: ${descriptor.name}`);
  }
  // Keep this shell light: do not decode heavy audio in the UI thread yet.
  // v177 can replace this with WebAudio/ffmpeg worker decode.
  return {
    descriptor,
    objectUrl: typeof URL !== "undefined" && URL.createObjectURL ? URL.createObjectURL(file) : "",
    file
  };
}
