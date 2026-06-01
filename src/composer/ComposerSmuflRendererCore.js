import { accidentalGlyph } from "./ComposerSymbolSystem.js";

// src/composer/ComposerSmuflRendererCore.js
// v159 SMuFL-like renderer core helpers. No JSX here, so Node tests can import it.

export const COMPOSER_SMUFL_RENDERER_VERSION = "v140-smufl-like-engraving-renderer";

export const SMUFL_METRICS = Object.freeze({
  notehead: {
    normalScale: 1,
    smallScale: 0.72,
    cueScale: 0.68,
    graceScale: 0.62
  },
  accidental: {
    fontSize: 15,
    courtesyFontSize: 13,
    bracketPadding: 2
  },
  lanes: {
    ornamentAbove: -32,
    articulationAbove: -18,
    fingeringAbove: -28,
    dynamicBelow: 48,
    lyricBelow: 62,
    expressionBelow: 58
  }
});

export function smuflScaleForNotation(notation = {}) {
  if (notation.grace) return SMUFL_METRICS.notehead.graceScale;
  if (notation.cue) return SMUFL_METRICS.notehead.cueScale;
  if (notation.small) return SMUFL_METRICS.notehead.smallScale;
  return SMUFL_METRICS.notehead.normalScale;
}

export function accidentalDisplay(value = "") {
  return accidentalGlyph(value);
}

export function renderableNoteheadStyle(notation = {}) {
  if (notation.notehead) return notation.notehead;
  if (notation.slash) return "slash";
  if (notation.ghost) return "normal";
  return "normal";
}

export function describeSmuflSymbol(notation = {}) {
  const flags = [];
  if (notation.grace) flags.push("grace");
  if (notation.cue) flags.push("cue");
  if (notation.slash) flags.push("slash");
  if (notation.ghost) flags.push("ghost");
  if (notation.notehead) flags.push(`notehead:${notation.notehead}`);
  if (notation.articulation) flags.push(`art:${notation.articulation}`);
  if (notation.ornament) flags.push(`orn:${notation.ornament}`);
  return flags.join(" ") || "normal";
}
