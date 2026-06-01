// src/midi/MidiQuantizer.js
import { PPQ } from "../core/constants.js";

export const QUANTIZE_GRIDS = Object.freeze({
  "1/4": PPQ,
  "1/8": PPQ / 2,
  "1/12": PPQ / 3,
  "1/16": PPQ / 4,
  "1/24": PPQ / 6,
  "1/32": PPQ / 8,
  "1/64": PPQ / 16
});

export function quantizeTick(tick, grid = QUANTIZE_GRIDS["1/16"]) {
  const g = Math.max(1, Number(grid) || QUANTIZE_GRIDS["1/16"]);
  return Math.max(0, Math.round(Number(tick || 0) / g) * g);
}

export function quantizeDuration(duration, grid = QUANTIZE_GRIDS["1/16"], minDuration = PPQ / 8) {
  const d = Math.max(1, Number(duration || 0));
  const g = Math.max(1, Number(grid) || QUANTIZE_GRIDS["1/16"]);
  return Math.max(minDuration, Math.round(d / g) * g);
}

export function quantizeMidiNotes(notes = [], options = {}) {
  const grid = Number(options.grid || QUANTIZE_GRIDS[options.gridName || "1/16"] || QUANTIZE_GRIDS["1/16"]);
  const minDuration = Number(options.minDuration || PPQ / 8);
  const maxShift = Number(options.maxShift || grid * 0.75);

  return (notes || [])
    .map((n, index) => {
      const rawStart = Number(n.start || 0);
      const rawEnd = Number(n.end || rawStart + minDuration);
      const qs = quantizeTick(rawStart, grid);
      const safeStart = Math.abs(qs - rawStart) > maxShift ? Math.round(rawStart) : qs;
      let duration = quantizeDuration(rawEnd - rawStart, grid, minDuration);
      let qe = safeStart + duration;

      // When the raw end is already very close to a grid line, use that end.
      // This avoids converting a clean quarter note into a dotted/shortened value.
      const qeByEnd = quantizeTick(rawEnd, grid);
      if (qeByEnd > safeStart && Math.abs(qeByEnd - rawEnd) <= maxShift) {
        qe = Math.max(safeStart + minDuration, qeByEnd);
        duration = qe - safeStart;
      }

      return {
        ...n,
        id: n.id || `midi_q_${index}`,
        start: safeStart,
        end: qe,
        duration,
        quantized: true,
        rawStart: n.start,
        rawEnd: n.end
      };
    })
    .filter((n) => n.end > n.start)
    .sort((a, b) => a.start - b.start || a.pitch - b.pitch || a.end - b.end);
}

export function chooseBestQuantizeGrid(notes = []) {
  if (!notes.length) return { name: "1/16", grid: QUANTIZE_GRIDS["1/16"] };

  // Professional notation import should prefer readable power-of-two grids.
  // Triplet grids without full tuplet markup look unprofessional in OSMD and
  // can make playback/cursor feel different from a MuseScore-exported XML.
  const candidates = ["1/8", "1/16", "1/32"];
  let best = { name: "1/16", grid: QUANTIZE_GRIDS["1/16"], score: Infinity };
  const sample = notes.slice(0, 1200);

  for (const name of candidates) {
    const grid = QUANTIZE_GRIDS[name];
    let score = 0;
    let tiny = 0;
    for (const n of sample) {
      const s = Number(n.start || 0);
      const e = Number(n.end || s + grid);
      const dur = Math.max(1, e - s);
      score += Math.abs(s - quantizeTick(s, grid));
      score += Math.abs(e - quantizeTick(e, grid)) * 0.35;
      if (dur < PPQ / 4) tiny += 1;
    }

    score /= Math.max(1, sample.length);
    // Readability penalty: only choose 1/32 if it is clearly better.
    if (name === "1/32") score += PPQ * 0.018 + tiny * 0.5;
    if (name === "1/8") score += PPQ * 0.006;
    if (score < best.score) best = { name, grid, score };
  }

  return best;
}
