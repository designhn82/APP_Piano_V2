// src/composer/ComposerSmuflRenderer.jsx
// v140 — SMuFL-like Engraving Renderer Upgrade
// A single React/SVG symbol renderer for editor notation.
// This is not a licensed Bravura font clone; it is a clean SVG/text abstraction that uses
// consistent metrics, lanes and class names so the editor stops drawing every symbol differently.

import React from "react";
import {
  articulationSymbol,
  noteheadGeometry,
  noteheadStyleClass,
  ornamentSymbol,
  restSvgPath
} from "./ComposerSymbolSystem.js";

export {
  COMPOSER_SMUFL_RENDERER_VERSION,
  SMUFL_METRICS,
  accidentalDisplay,
  describeSmuflSymbol,
  renderableNoteheadStyle,
  smuflScaleForNotation
} from "./ComposerSmuflRendererCore.js";

import {
  accidentalDisplay,
  renderableNoteheadStyle,
  smuflScaleForNotation
} from "./ComposerSmuflRendererCore.js";

export function SmuflNotehead({ x, y, durationId = "quarter", notation = {} }) {
  const style = renderableNoteheadStyle(notation);
  const g = noteheadGeometry(durationId);
  const scale = smuflScaleForNotation(notation);
  const ghost = Boolean(notation.ghost || notation.parentheses);
  const cls = `smufl-notehead-v140 ${g.hollow ? "hollow" : "filled"} ${noteheadStyleClass(style)} ${ghost ? "ghost" : ""}`;

  if (style === "cross" || style === "x-circle") {
    return (
      <g className={cls} transform={`translate(${x} ${y}) scale(${scale})`}>
        {style === "x-circle" ? <circle cx="0" cy="0" r="7.2" /> : null}
        <line x1="-6.8" y1="-6.8" x2="6.8" y2="6.8" />
        <line x1="-6.8" y1="6.8" x2="6.8" y2="-6.8" />
      </g>
    );
  }

  if (style === "diamond") {
    return <path className={cls} d={`M ${x} ${y - 7 * scale} L ${x + 8.4 * scale} ${y} L ${x} ${y + 7 * scale} L ${x - 8.4 * scale} ${y} Z`} />;
  }

  if (style === "triangle") {
    return <path className={cls} d={`M ${x} ${y - 8.3 * scale} L ${x + 8.1 * scale} ${y + 6.4 * scale} L ${x - 8.1 * scale} ${y + 6.4 * scale} Z`} />;
  }

  if (style === "slash") {
    return <path className={cls} d={`M ${x - 7.2 * scale} ${y + 7.4 * scale} L ${x + 5.8 * scale} ${y - 8.6 * scale} L ${x + 9.4 * scale} ${y - 5.8 * scale} L ${x - 3.7 * scale} ${y + 10.2 * scale} Z`} />;
  }

  if (["do", "re", "mi", "fa", "sol", "la", "ti"].includes(style)) {
    return <text className={`${cls} solfege-notehead`} x={x} y={y + 4 * scale} textAnchor="middle">{style}</text>;
  }

  const rx = g.rx * scale;
  const ry = g.ry * scale;
  return (
    <g className={cls} transform={`rotate(${g.angle || -20} ${x} ${y})`}>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} />
      {g.hollow ? <ellipse className="inner-cut" cx={x} cy={y} rx={(g.innerRx || 4.4) * scale} ry={(g.innerRy || 2.2) * scale} /> : null}
      {ghost ? <ellipse className="ghost-ring" cx={x} cy={y} rx={rx + 4} ry={ry + 4} /> : null}
    </g>
  );
}

export function SmuflRest({ x, y, durationId = "quarter", notation = {} }) {
  const scale = smuflScaleForNotation(notation);
  return (
    <g className={`smufl-rest-v140 duration-${durationId} ${notation.hiddenRest ? "hidden-rest" : ""}`} transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d={restSvgPath(durationId)} />
      {notation.dots ? Array.from({ length: Number(notation.dots || 0) }).map((_, i) => <circle key={i} cx={18 + i * 6} cy={0} r="1.6" />) : null}
    </g>
  );
}

export function SmuflAccidental({ value, x, y, textAnchor = "middle" }) {
  const display = accidentalDisplay(value);
  if (!display) return null;
  const courtesy = String(value || "").includes("courtesy") || String(value || "").includes("bracket");
  return <text className={`smufl-accidental-v140 ${courtesy ? "courtesy" : ""}`} x={x} y={y + 4} textAnchor={textAnchor}>{display}</text>;
}

export function SmuflDot({ x, y }) {
  return <circle className="smufl-dot-v140" cx={x} cy={y - 0.5} r="1.65" />;
}

export function SmuflArticulation({ value, x, y, placement = "above" }) {
  const art = articulationSymbol(value);
  if (!art) return null;
  const dy = placement === "below" ? Math.abs(art.y || 16) + 18 : art.y || -16;
  return <text className={`smufl-articulation-v140 ${value}`} x={x} y={y + dy} textAnchor="middle">{art.glyph}</text>;
}

export function SmuflOrnament({ value, x, y }) {
  const orn = ornamentSymbol(value);
  if (!orn) return null;
  return <text className={`smufl-ornament-v140 ${value}`} x={x} y={y - 30} textAnchor="middle">{orn.glyph}</text>;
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

export function SmuflLedgerLine({ x, y, width = 30 }) {
  return <line className="smufl-ledger-v140" x1={x - width / 2} x2={x + width / 2} y1={y} y2={y} />;
}

export function SmuflSelectionBox({ bbox }) {
  if (!bbox) return null;
  return <rect className="smufl-selection-box-v140" x={bbox.x1 - 5} y={bbox.y1 - 5} width={bbox.width + 10} height={bbox.height + 10} rx="7" />;
}
