// src/composer/ComposerScoreStructureRendererCore.js
// v158.2 — pure helpers for score structure glyph rendering.

export const COMPOSER_SCORE_STRUCTURE_RENDERER_VERSION = "v158.2-v178-score-structure-grand-staff-opening";

export function clampFifths(value = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(-7, Math.min(7, Math.round(n)));
}

export function clefGlyphForId(id = "G2") {
  const raw = String(id || "G2").toUpperCase();
  if (raw.startsWith("F")) return "𝄢";
  if (raw.startsWith("C")) return "𝄡";
  if (raw.startsWith("TAB")) return "TAB";
  return "𝄞";
}

export function splitTimeSignature(value = "4/4") {
  const raw = String(value || "4/4");
  if (raw === "common") return { special: "𝄴" };
  if (raw === "cut") return { special: "𝄵" };
  const [beats = "4", beatType = "4"] = raw.split("/");
  return { beats: String(beats || "4"), beatType: String(beatType || "4") };
}

export const sharpOffsets = Object.freeze([0, 3.5, -3.5, 2, 5.5, -1.5, 4]);
export const flatOffsets = Object.freeze([0, -3.5, 3.5, -1, 2.5, -4.5, .5]);

export function measureStructureGlyphPlan(structure = {}, { x0 = 0, x1 = 0, trebleY = 0, bassY = 0, isFirstInSystem = false } = {}) {
  const hasClef1 = !!structure.clef1 && !isFirstInSystem;
  const hasClef2 = !!structure.clef2 && !isFirstInSystem;
  const hasKey = structure.keyFifths !== undefined;
  const hasTime = !!structure.timeSignature;
  const openingInset = isFirstInSystem ? 84 : 14;
  const left = x0 + openingInset;
  const clefX = left + 2;
  const keyX = left + (hasClef1 || hasClef2 ? 24 : 8);
  const timeX = keyX + (hasKey ? Math.max(18, Math.abs(clampFifths(structure.keyFifths)) * 8.2 + 12) : 8);
  return {
    hasClef1, hasClef2, hasKey, hasTime, clefX, keyX, timeX,
    trebleClefY: trebleY + 24, bassClefY: bassY + 24,
    trebleKeyY: trebleY + 23, bassKeyY: bassY + 23,
    trebleTimeY: trebleY + 3, bassTimeY: bassY + 3,
    rightBarlineX: x1
  };
}
