// src/composer/engraving/SmuflGlyphMap.js
// Deterministic SMUFL-like glyph map. These paths are original approximations.
// They are not copied from MuseScore. One source of truth for score/palette/preview.

import { ENGRAVING_METRICS_V160 } from "./EngravingMetrics.js";

export const INTERNAL_SMUFL_GLYPH_MAP_VERSION = "v161-deterministic-smufl-glyph-map-pro";

export const NOTEHEAD_PATHS_V160 = Object.freeze({
  filled: {
    outer: "M -3.55 0.06 C -3.10 -1.30 -1.02 -2.42 1.02 -2.22 C 3.12 -2.02 3.86 -0.52 2.68 0.86 C 1.38 2.38 -1.24 2.58 -2.86 1.16 C -3.38 0.70 -3.72 0.24 -3.55 0.06 Z"
  },
  hollow: {
    outer: "M -3.84 0.04 C -3.28 -1.56 -0.94 -2.70 1.18 -2.28 C 3.36 -1.86 4.05 -0.18 2.62 1.12 C 1.12 2.50 -1.50 2.58 -3.18 0.98 C -3.70 0.48 -3.98 0.12 -3.84 0.04 Z",
    inner: "M -1.54 0.14 C -1.02 -0.58 0.26 -1.04 1.16 -0.68 C 2.00 -0.34 1.98 0.36 1.02 0.72 C 0.00 1.10 -1.14 0.96 -1.54 0.14 Z"
  },
  whole: {
    outer: "M -4.16 0.02 C -3.50 -1.55 -1.06 -2.64 1.16 -2.24 C 3.58 -1.82 4.22 -0.06 2.54 1.16 C 0.90 2.36 -1.84 2.54 -3.42 0.88 C -3.96 0.32 -4.30 0.06 -4.16 0.02 Z",
    inner: "M -1.70 0.12 C -1.18 -0.64 0.28 -1.08 1.28 -0.70 C 2.10 -0.40 2.14 0.28 1.14 0.70 C 0.06 1.16 -1.20 1.00 -1.70 0.12 Z"
  }
});

// Distinct rest silhouettes. Vertical placement is handled by the renderer, not by reusing one path.
export const REST_PATHS_V160 = Object.freeze({
  breve: "M -4.40 -2.58 H 4.40 V -1.20 H -4.40 Z M -4.40 1.20 H 4.40 V 2.58 H -4.40 Z",
  whole: "M -4.22 -4.66 H 4.22 V -2.70 H -4.22 Z",
  half: "M -4.22 1.02 H 4.22 V 2.98 H -4.22 Z",
  quarter: "M 0.12 -8.45 C 2.92 -6.72 2.22 -4.40 0.20 -2.78 C -1.24 -1.62 1.64 0.24 1.42 2.42 C 1.20 4.34 -0.96 5.18 -2.46 7.70 C -1.16 7.24 0.56 6.06 0.26 4.32 C -0.06 2.54 -2.70 1.24 -1.24 -0.72 C -0.16 -2.14 1.76 -3.36 -0.14 -5.92 Z",
  eighth: "M 0.06 -7.28 C 3.12 -6.48 3.06 -3.80 0.58 -2.04 C 2.42 -2.36 3.10 -4.12 1.42 -6.18 M 0.06 -7.28 C -0.46 -2.86 -0.92 3.24 -1.90 7.36 C -0.96 7.86 0.70 7.64 1.62 6.74 C 1.10 2.94 1.34 -1.44 1.78 -5.86",
  sixteenth: "M 0.06 -9.34 C 3.46 -8.48 3.36 -5.74 0.60 -4.04 C 2.74 -4.34 3.42 -6.18 1.48 -8.18 M 0.24 -5.04 C 3.42 -4.22 3.34 -1.62 0.60 0.12 C 2.70 -0.18 3.36 -2.00 1.48 -4.00 M 0.06 -9.34 C -0.50 -3.78 -0.98 3.94 -2.02 9.20 C -0.96 9.78 0.86 9.54 1.88 8.50 C 1.34 3.32 1.58 -2.30 2.00 -7.88",
  thirtysecond: "M 0.06 -10.48 C 3.52 -9.66 3.38 -6.94 0.62 -5.26 C 2.78 -5.56 3.42 -7.42 1.50 -9.42 M 0.24 -6.46 C 3.48 -5.66 3.36 -3.04 0.62 -1.36 C 2.74 -1.66 3.38 -3.48 1.50 -5.44 M 0.26 -2.44 C 3.44 -1.64 3.32 0.88 0.62 2.56 C 2.66 2.30 3.30 0.58 1.48 -1.40 M 0.06 -10.48 C -0.52 -4.12 -1.00 4.74 -2.08 10.28 C -1.00 10.88 0.92 10.62 1.98 9.58 C 1.44 4.02 1.66 -2.96 2.08 -8.98",
  sixtyfourth: "M 0.06 -11.28 C 3.56 -10.50 3.40 -7.86 0.64 -6.24 C 2.80 -6.52 3.44 -8.36 1.50 -10.28 M 0.24 -7.56 C 3.52 -6.76 3.40 -4.16 0.64 -2.54 C 2.76 -2.82 3.40 -4.62 1.50 -6.52 M 0.26 -3.84 C 3.48 -3.04 3.36 -0.52 0.64 1.12 C 2.72 0.84 3.34 -0.84 1.50 -2.80 M 0.26 -0.12 C 3.44 0.66 3.30 3.08 0.64 4.78 C 2.62 4.44 3.26 2.88 1.48 0.94 M 0.06 -11.28 C -0.54 -4.48 -1.04 5.28 -2.14 11.20 C -1.00 11.82 0.96 11.54 2.02 10.42 C 1.48 4.62 1.70 -3.54 2.12 -9.92"
});

export const REST_VERTICAL_OFFSETS_V161 = Object.freeze({
  breve: 0,
  whole: 0,
  half: 0,
  quarter: 0,
  eighth: 0,
  sixteenth: 0,
  thirtysecond: 0,
  sixtyfourth: 0
});

export function durationFamily(durationId = "quarter") {
  const d = String(durationId || "quarter").toLowerCase().replace(/[\s_-]/g, "");
  if (d.includes("breve")) return "breve";
  if (d.includes("whole") || d.includes("tron")) return "whole";
  if (d.includes("half") || d.includes("trang")) return "half";
  if (d.includes("eighth") || d.includes("8")) return "eighth";
  if (d.includes("sixteenth") || d.includes("16")) return "sixteenth";
  if (d.includes("thirtysecond") || d.includes("32")) return "thirtysecond";
  if (d.includes("sixtyfourth") || d.includes("64")) return "sixtyfourth";
  return "quarter";
}

export function noteheadPathForDuration(durationId = "quarter") {
  const family = durationFamily(durationId);
  if (family === "whole" || family === "breve") return NOTEHEAD_PATHS_V160.whole;
  if (family === "half") return NOTEHEAD_PATHS_V160.hollow;
  return NOTEHEAD_PATHS_V160.filled;
}

export function restPathForDuration(durationId = "quarter") {
  return REST_PATHS_V160[durationFamily(durationId)] || REST_PATHS_V160.quarter;
}

export function restOffsetForDuration(durationId = "quarter") {
  return REST_VERTICAL_OFFSETS_V161[durationFamily(durationId)] || 0;
}

export function stemForHeads(heads = [], direction = "up") {
  const ys = heads.map((head) => Number(head.y)).filter(Number.isFinite);
  const xs = heads.map((head) => Number(head.noteX ?? head.x)).filter(Number.isFinite);
  const y = ys.length ? { top: Math.min(...ys), bottom: Math.max(...ys) } : { top: 0, bottom: 0 };
  const x = xs.length ? { left: Math.min(...xs), right: Math.max(...xs) } : { left: 0, right: 0 };
  const m = ENGRAVING_METRICS_V160;
  const stemX = direction === "up" ? x.right + m.stemOffsetX : x.left - m.stemOffsetX;
  return {
    stemX,
    y1: direction === "up" ? y.bottom + 0.04 : y.top - 0.04,
    y2: direction === "up" ? y.top - m.stemLength : y.bottom + m.stemLength,
    topY: y.top,
    bottomY: y.bottom
  };
}

export function flagPathV160({ stemX = 0, stemY = 0, direction = "up", level = 0 } = {}) {
  const gap = level * ENGRAVING_METRICS_V160.flagGap;
  if (direction === "up") {
    const y = stemY + gap;
    return `M ${stemX} ${y} C ${stemX + 3.75} ${y + 0.18}, ${stemX + 6.40} ${y + 1.90}, ${stemX + 2.46} ${y + 4.30} C ${stemX + 1.22} ${y + 3.55}, ${stemX + 0.62} ${y + 2.20}, ${stemX} ${y + 0.92} Z`;
  }
  const y = stemY - gap;
  return `M ${stemX} ${y} C ${stemX - 3.75} ${y - 0.18}, ${stemX - 6.40} ${y - 1.90}, ${stemX - 2.46} ${y - 4.30} C ${stemX - 1.22} ${y - 3.55}, ${stemX - 0.62} ${y - 2.20}, ${stemX} ${y - 0.92} Z`;
}

export function restSilhouetteCount() {
  return new Set(Object.values(REST_PATHS_V160)).size;
}
