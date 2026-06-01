/**
 * LatencyCalibrator.js
 * ------------------------------------------------------------
 * Utility for MIDI/audio latency calibration.
 */

const STORAGE_KEY = "piano.latency.calibration.v1";

export function loadLatencyCalibration() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { inputLatencyMs: 80, outputLatencyMs: 0 };
    return { inputLatencyMs: 80, outputLatencyMs: 0, ...JSON.parse(raw) };
  } catch {
    return { inputLatencyMs: 80, outputLatencyMs: 0 };
  }
}

export function saveLatencyCalibration(value) {
  const next = {
    inputLatencyMs: Number(value.inputLatencyMs || 0),
    outputLatencyMs: Number(value.outputLatencyMs || 0),
    updatedAt: new Date().toISOString()
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function applyLatencyToDelta(deltaMs, calibration = loadLatencyCalibration()) {
  return Number(deltaMs || 0) - Number(calibration.inputLatencyMs || 0) + Number(calibration.outputLatencyMs || 0);
}
