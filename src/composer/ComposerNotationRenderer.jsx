import React from "react";
import {
  articulationSymbol,
  noteheadGeometry,
  noteheadStyleClass,
  ornamentSymbol,
  restSvgPath,
  scoreNoteheadPath,
  SCORE_GLYPH_SCALE,
  accidentalGlyph,
  normalizeAccidentalId
} from "./ComposerSymbolSystem.js";

// src/composer/ComposerNotationRenderer.jsx
// v147 — Core Runtime Consolidation: SMuFL core + JSX renderer
// v140 SMuFL-like renderer core helpers. No JSX here, so Node tests can import it.

export {
  COMPOSER_SMUFL_RENDERER_VERSION,
  SMUFL_METRICS,
  accidentalDisplay,
  describeSmuflSymbol,
  renderableNoteheadStyle,
  smuflScaleForNotation
} from "./ComposerNotationRendererCore.js";

import {
  accidentalDisplay,
  renderableNoteheadStyle,
  smuflScaleForNotation
} from "./ComposerNotationRendererCore.js";

export function SmuflNotehead({ x, y, durationId = "quarter", notation = {} }) {
  const style = renderableNoteheadStyle(notation);
  const g = noteheadGeometry(durationId);
  const scale = smuflScaleForNotation(notation);
  const ghost = Boolean(notation.ghost || notation.parentheses);
  const cls = `smufl-notehead-v140 ${g.hollow ? "hollow" : "filled"} ${noteheadStyleClass(style)} ${ghost ? "ghost" : ""}`;

  if (style === "cross" || style === "x-circle") {
    return (
      <g className={cls} transform={`translate(${x} ${y}) scale(${scale * SCORE_GLYPH_SCALE})`}>
        {style === "x-circle" ? <circle cx="0" cy="0" r="4.9" /> : null}
        <line x1="-4.8" y1="-4.8" x2="4.8" y2="4.8" />
        <line x1="-4.8" y1="4.8" x2="4.8" y2="-4.8" />
      </g>
    );
  }

  if (style === "diamond") {
    return <path className={cls} d={`M ${x} ${y - 4.9 * scale} L ${x + 4.0 * scale} ${y} L ${x} ${y + 4.9 * scale} L ${x - 5.8 * scale} ${y} Z`} />;
  }

  if (style === "triangle") {
    return <path className={cls} d={`M ${x} ${y - 4.0 * scale} L ${x + 5.9 * scale} ${y + 4.8 * scale} L ${x - 5.9 * scale} ${y + 4.8 * scale} Z`} />;
  }

  if (style === "slash") {
    return <path className={cls} d={`M ${x - 5.0 * scale} ${y + 5.0 * scale} L ${x + 4.0 * scale} ${y - 4.0 * scale} L ${x + 6.2 * scale} ${y - 4.0 * scale} L ${x - 2.6 * scale} ${y + 6.8 * scale} Z`} />;
  }

  if (["do", "re", "mi", "fa", "sol", "la", "ti"].includes(style)) {
    return <text className={`${cls} solfege-notehead`} x={x} y={y + 4 * scale} textAnchor="middle">{style}</text>;
  }

  const path = scoreNoteheadPath(durationId);
  const transform = `translate(${x} ${y}) scale(${scale * SCORE_GLYPH_SCALE}) rotate(${g.angle || -20})`;
  const head = path?.inner
    ? <path className="score-notehead-outline-v158i" d={`${path.outer} ${path.inner}`} fillRule="evenodd" />
    : <path className="score-notehead-fill-v158i" d={path.outer} />;
  return (
    <g className={`${cls} score-notehead-shape-v158i`} transform={transform}>
      {head}
      {g.sideBars ? (
        <>
          <line className="breve-side" x1="-7.4" x2="-7.4" y1="-4.1" y2="4.1" />
          <line className="breve-side" x1="7.4" x2="7.4" y1="-4.1" y2="4.1" />
        </>
      ) : null}
      {ghost ? <ellipse className="ghost-ring" cx="0" cy="0" rx="6.7" ry="4.8" /> : null}
    </g>
  );
}

export function SmuflRest({ x, y, durationId = "quarter", notation = {} }) {
  const scale = smuflScaleForNotation(notation);
  return (
    <g className={`smufl-rest-v140 duration-${durationId} ${notation.hiddenRest ? "hidden-rest" : ""}`} transform={`translate(${x} ${y}) scale(${scale * SCORE_GLYPH_SCALE})`}>
      <path d={restSvgPath(durationId)} />
      {notation.dots ? Array.from({ length: Number(notation.dots || 0) }).map((_, i) => <circle key={i} cx={10.2 + i * 3.9} cy={0} r="0.82" />) : null}
    </g>
  );
}

export function SmuflAccidental({ value, x, y, textAnchor = "middle" }) {
  const display = accidentalGlyph(value) || accidentalDisplay(value);
  if (!display) return null;
  const id = normalizeAccidentalId(value);
  const courtesy = id.includes("courtesy") || id.includes("bracket");
  return <text className={`smufl-accidental-v140 score-accidental-v159 ${courtesy ? "courtesy" : ""} ${id}`} x={x} y={y + 4} textAnchor={textAnchor}>{display}</text>;
}

export function SmuflDot({ x, y }) {
  return <circle className="smufl-dot-v140" cx={x} cy={y - 0.5} r="0.82" />;
}

export function SmuflArticulation({ value, x, y, placement = "above", anchored = false }) {
  const art = articulationSymbol(value);
  if (!art) return null;
  const dy = anchored ? 0 : (placement === "below" ? Math.abs(art.y || 16) + 18 : art.y || -16);
  return <text className={`smufl-articulation-v140 ${value} ${anchored ? "anchored-v164" : ""}`} x={x} y={y + dy} textAnchor="middle">{art.glyph}</text>;
}

export function SmuflOrnament({ value, x, y, anchored = false }) {
  const orn = ornamentSymbol(value);
  if (!orn) return null;
  return <text className={`smufl-ornament-v140 ${value} ${anchored ? "anchored-v164" : ""}`} x={x} y={anchored ? y : y - 30} textAnchor="middle">{orn.glyph}</text>;
}

export function SmuflTextMark({ type = "text", value = "", x, y, textAnchor = "middle" }) {
  if (!value) return null;
  const cls = `smufl-textmark-v140 smufl-textmark-v142 ${type}`;
  return <text className={cls} x={x} y={y} textAnchor={textAnchor}>{value}</text>;
}

export function SmuflTremolo({ value = "tremolo-1", x, y }) {
  const count = value.endsWith("-3") ? 3 : value.endsWith("-2") ? 2 : 1;
  return (
    <g className="smufl-tremolo-v140">
      {Array.from({ length: count }).map((_, i) => (
        <line key={i} x1={x + 8} y1={y - 11 + i * 4} x2={x + 18} y2={y - 16 + i * 4} />
      ))}
    </g>
  );
}

export function SmuflArpeggio({ value = "arpeggio-up", x, y1, y2 }) {
  const steps = Math.max(3, Math.ceil(Math.abs(y2 - y1) / 8));
  const top = Math.min(y1, y2);
  return (
    <g className={`smufl-arpeggio-v140 ${value}`}>
      {Array.from({ length: steps }).map((_, i) => <text key={i} x={x} y={top + i * 8} textAnchor="middle">⌇</text>)}
      <text x={x} y={top - 4} textAnchor="middle">{value.includes("down") ? "↓" : "↑"}</text>
    </g>
  );
}

export function SmuflLedgerLine({ x, y, width = 13.5 }) {
  return <line className="smufl-ledger-v140" x1={x - width / 2} x2={x + width / 2} y1={y} y2={y} />;
}

export function SmuflSelectionBox({ bbox }) {
  if (!bbox) return null;
  return <rect className="smufl-selection-box-v140" x={bbox.x1 - 5} y={bbox.y1 - 5} width={bbox.width + 10} height={bbox.height + 10} rx="7" />;
}
