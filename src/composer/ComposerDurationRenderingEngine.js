// src/composer/ComposerDurationRenderingEngine.js
import { flagPathV160 } from "./engraving/SmuflGlyphMap.js";
// v144 — Composer Core Cleanup + True Note Duration Rendering
// Centralized duration/flag/beam helpers so short notes no longer look like generic black notes.

export const COMPOSER_DURATION_RENDERING_VERSION = "v161-professional-duration-stem-flag-beam";

export const TICKS_PER_QUARTER = 960;

export const DURATION_TICKS = Object.freeze({
  breve: 7680,
  whole: 3840,
  half: 1920,
  quarter: 960,
  eighth: 480,
  sixteenth: 240,
  thirtysecond: 120,
  "thirty-second": 120,
  sixtyfourth: 60,
  "sixty-fourth": 60,
  "64th": 60
});

export const DURATION_ORDER = Object.freeze([
  "breve",
  "whole",
  "half",
  "quarter",
  "eighth",
  "sixteenth",
  "thirtysecond",
  "sixtyfourth"
]);

export function normalizeDurationId(id = "quarter") {
  const s = String(id || "quarter").toLowerCase().replace(/[_\s]/g, "-");
  if (s.includes("breve")) return "breve";
  if (s.includes("whole") || s.includes("tròn")) return "whole";
  if (s.includes("half") || s.includes("trắng")) return "half";
  if (s.includes("quarter") || s.includes("đen")) return "quarter";
  if (s.includes("eighth") || s.includes("8th") || s.includes("móc-đơn") || s.includes("moc-don")) return "eighth";
  if (s.includes("sixteenth") || s.includes("16th") || s.includes("móc-kép") || s.includes("moc-kep")) return "sixteenth";
  if (s.includes("thirtysecond") || s.includes("thirty-second") || s.includes("32")) return "thirtysecond";
  if (s.includes("sixtyfourth") || s.includes("sixty-fourth") || s.includes("64")) return "sixtyfourth";
  return "quarter";
}

export function durationTicksFor(id = "quarter") {
  return DURATION_TICKS[normalizeDurationId(id)] || TICKS_PER_QUARTER;
}

export function flagCountForDuration(id = "quarter") {
  const d = normalizeDurationId(id);
  if (d === "eighth") return 1;
  if (d === "sixteenth") return 2;
  if (d === "thirtysecond") return 3;
  if (d === "sixtyfourth") return 4;
  return 0;
}

export function shouldRenderStemForDuration(id = "quarter") {
  const d = normalizeDurationId(id);
  return !["breve", "whole"].includes(d);
}

export function isBeamableDuration(id = "quarter") {
  return flagCountForDuration(id) > 0;
}

export function durationDisplayLabel(id = "quarter") {
  const d = normalizeDurationId(id);
  return {
    breve: "Breve",
    whole: "Nốt tròn",
    half: "Nốt trắng",
    quarter: "Nốt đen",
    eighth: "Móc đơn",
    sixteenth: "Móc kép",
    thirtysecond: "Nốt 32",
    sixtyfourth: "Nốt 64"
  }[d] || d;
}

export function durationDebugSymbol(id = "quarter") {
  const d = normalizeDurationId(id);
  return {
    breve: "𝅜",
    whole: "𝅝",
    half: "𝅗𝅥",
    quarter: "♩",
    eighth: "♪",
    sixteenth: "♬",
    thirtysecond: "𝅘𝅥𝅯",
    sixtyfourth: "𝅘𝅥𝅰"
  }[d] || "♩";
}

export function composerDurationIdFor(id = "quarter") {
  const d = normalizeDurationId(id);
  if (d === "thirtysecond") return "thirty-second";
  if (d === "sixtyfourth") return "sixty-fourth";
  return d;
}

export function flagPathForStem(stem = {}, flagIndex = 0, direction = "up") {
  if (!stem) return "";
  const sx = Number(stem.stemX || stem.x || 0);
  const top = Number(stem.y2 ?? stem.y1 ?? 0);
  return flagPathV160({ stemX: sx, stemY: top, direction, level: flagIndex });
}

export function buildFlagPaths(item = {}) {
  const count = Number(item.beamCount || flagCountForDuration(item.ev?.durationId || item.durationId || "quarter"));
  if (!item.stem || item.beamed || count <= 0) return [];
  return Array.from({ length: count }).map((_, i) => ({
    d: flagPathForStem(item.stem, i, item.direction === "down" ? "down" : "up"),
    index: i,
    direction: item.direction === "down" ? "down" : "up"
  }));
}

export function measureCapacityStatus(events = [], measureTicks = 3840) {
  const safeTicks = Math.max(1, Number(measureTicks) || 3840);
  let cursor = 0;
  let firstOverflowIndex = null;
  const timeline = events.map((ev, index) => {
    const duration = Math.max(1, Number(ev?.duration || durationTicksFor(ev?.durationId || "quarter")));
    const start = Number.isFinite(ev?.tick) ? Number(ev.tick) : cursor;
    const end = start + duration;
    cursor = Math.max(cursor, end);
    if (firstOverflowIndex == null && end > safeTicks) firstOverflowIndex = index;
    return { index, start, end, duration, overflow: end > safeTicks };
  });
  return {
    measureTicks: safeTicks,
    usedTicks: Math.max(0, cursor),
    remainingTicks: Math.max(0, safeTicks - cursor),
    overflowTicks: Math.max(0, cursor - safeTicks),
    overflow: cursor > safeTicks,
    firstOverflowIndex,
    timeline
  };
}

export function fitDurationToRemaining(preferredDurationId = "quarter", remainingTicks = 960) {
  const remaining = Math.max(0, Number(remainingTicks || 0));
  const preferred = normalizeDurationId(preferredDurationId);
  if (DURATION_TICKS[preferred] <= remaining) return preferred;
  const fallback = DURATION_ORDER.find((id) => DURATION_TICKS[id] <= remaining);
  return fallback || null;
}

export function nextMeasureIndexForOverflow(measures = [], currentIndex = 0) {
  for (let i = Number(currentIndex || 0) + 1; i < measures.length; i += 1) return i;
  return Number(currentIndex || 0);
}
