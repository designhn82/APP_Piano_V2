// src/composer/ComposerScoreStructureRenderer.jsx
// v158.2 — engraved score structure glyphs for clef/key/time/barline apply.

import React from "react";
import {
  COMPOSER_SCORE_STRUCTURE_RENDERER_VERSION,
  clampFifths,
  clefGlyphForId,
  flatOffsets,
  measureStructureGlyphPlan,
  sharpOffsets,
  splitTimeSignature
} from "./ComposerScoreStructureRendererCore.js";

export {
  COMPOSER_SCORE_STRUCTURE_RENDERER_VERSION,
  clampFifths,
  clefGlyphForId,
  measureStructureGlyphPlan,
  splitTimeSignature
} from "./ComposerScoreStructureRendererCore.js";

export function StructureClefGlyph({ id = "G2", x = 0, y = 0, small = false, systemStart = false }) {
  const isTab = String(id || "").toUpperCase().startsWith("TAB");
  return (
    <text className={`score-structure-clef-v158r ${small ? "small" : ""} ${systemStart ? "system-start-v178" : ""} ${isTab ? "tab" : ""}`} x={x} y={y} textAnchor={isTab ? "middle" : "start"}>
      {clefGlyphForId(id)}
    </text>
  );
}

export function StructureGrandStaffOpening({ opening = {} }) {
  const top = Number(opening.top || 0);
  const bottom = Number(opening.bottom || top + 160);
  const braceX = Number(opening.braceX || 100);
  const bracketX = Number(opening.bracketX || 118);
  const labelX = Number(opening.labelX || 96);
  const midY = (top + bottom) / 2;
  const bracePath = `M ${braceX + 18} ${top} C ${braceX - 10} ${top + 22}, ${braceX - 10} ${midY - 22}, ${braceX + 8} ${midY} C ${braceX - 10} ${midY + 22}, ${braceX - 10} ${bottom - 22}, ${braceX + 18} ${bottom}`;
  return (
    <g className="grand-staff-opening-v178" data-grand-staff="piano">
      <text className="grand-staff-label-v178" x={labelX} y={midY + 5} textAnchor="end">{opening.label || "Pno."}</text>
      <path className="grand-staff-brace-v178" d={bracePath} />
      <path className="grand-staff-bracket-v178" d={`M ${bracketX} ${top} H ${bracketX + 13} M ${bracketX} ${top} V ${bottom} M ${bracketX} ${bottom} H ${bracketX + 13}`} />
      <StructureClefGlyph id={opening.clef1 || "G2"} x={opening.trebleClefX || 0} y={opening.trebleClefY || 0} systemStart />
      <StructureClefGlyph id={opening.clef2 || "F4"} x={opening.bassClefX || 0} y={opening.bassClefY || 0} systemStart />
    </g>
  );
}

export function StructureKeySignatureGlyph({ fifths = 0, x = 0, y = 0 }) {
  const n = clampFifths(fifths);
  if (n === 0) return null;
  const count = Math.abs(n);
  const symbol = n > 0 ? "♯" : "♭";
  const offsets = n > 0 ? sharpOffsets : flatOffsets;
  return <g className="score-structure-key-v158r">{Array.from({ length: count }).map((_, i) => <text key={i} x={x + i * 8.2} y={y + offsets[i]} textAnchor="middle">{symbol}</text>)}</g>;
}

export function StructureTimeSignatureGlyph({ value = "4/4", x = 0, y = 0 }) {
  const ts = splitTimeSignature(value);
  if (ts.special) return <text className="score-structure-time-v158r special" x={x} y={y + 12} textAnchor="middle">{ts.special}</text>;
  return <g className="score-structure-time-v158r"><text x={x} y={y + 2} textAnchor="middle">{ts.beats}</text><text x={x} y={y + 19} textAnchor="middle">{ts.beatType}</text></g>;
}

export function StructureBarlineGlyph({ style = "regular", x = 0, y1 = 0, y2 = 0, repeatStart = false, repeatEnd = false }) {
  const raw = String(style || "regular");
  const finalBar = raw === "final" || raw === "heavy" || raw === "light-heavy" || raw === "heavy-light";
  const doubleBar = finalBar || raw === "double" || raw === "light-light";
  const dashed = raw === "dashed";
  const none = raw === "none";
  if (none) return null;
  const thinX = x - (finalBar ? 4 : 0);
  const heavyX = x + (finalBar ? 2.5 : 6);
  return (
    <g className={`score-structure-barline-v158r ${dashed ? "dashed" : ""} ${finalBar ? "final" : ""}`}>
      <line x1={thinX} x2={thinX} y1={y1} y2={y2} />
      {doubleBar ? <line className="heavy" x1={heavyX} x2={heavyX} y1={y1} y2={y2} /> : null}
      {repeatStart ? <g className="repeat-dots start"><circle cx={x + 9} cy={y1 + 27} r="2" /><circle cx={x + 9} cy={y1 + 41} r="2" /></g> : null}
      {repeatEnd ? <g className="repeat-dots end"><circle cx={x - 9} cy={y1 + 27} r="2" /><circle cx={x - 9} cy={y1 + 41} r="2" /></g> : null}
    </g>
  );
}

export function ScoreStructureMeasureMarks({ measure, x0, x1, trebleY, bassY, isFirstInSystem = false }) {
  const structure = measure?.structure || {};
  const plan = measureStructureGlyphPlan(structure, { x0, x1, trebleY, bassY, isFirstInSystem });
  return (
    <g className="score-structure-layer-v158r" data-structure-renderer={COMPOSER_SCORE_STRUCTURE_RENDERER_VERSION}>
      {plan.hasClef1 ? <StructureClefGlyph id={structure.clef1} x={plan.clefX} y={plan.trebleClefY} small /> : null}
      {plan.hasClef2 ? <StructureClefGlyph id={structure.clef2} x={plan.clefX} y={plan.bassClefY} small /> : null}
      {plan.hasKey ? <StructureKeySignatureGlyph fifths={structure.keyFifths} x={plan.keyX} y={plan.trebleKeyY} /> : null}
      {plan.hasKey ? <StructureKeySignatureGlyph fifths={structure.keyFifths} x={plan.keyX} y={plan.bassKeyY} /> : null}
      {plan.hasTime ? <StructureTimeSignatureGlyph value={structure.timeSignature} x={plan.timeX} y={plan.trebleTimeY} /> : null}
      {plan.hasTime ? <StructureTimeSignatureGlyph value={structure.timeSignature} x={plan.timeX} y={plan.bassTimeY} /> : null}
      {(structure.barStyle || structure.repeatEnd) ? <StructureBarlineGlyph style={structure.barStyle || (structure.repeatEnd ? "final" : "regular")} x={x1 - 2} y1={trebleY - 8} y2={bassY + 36} repeatEnd={!!structure.repeatEnd} /> : null}
      {structure.repeatStart ? <StructureBarlineGlyph style="heavy-light" x={x0 + 8} y1={trebleY - 8} y2={bassY + 36} repeatStart /> : null}
    </g>
  );
}
