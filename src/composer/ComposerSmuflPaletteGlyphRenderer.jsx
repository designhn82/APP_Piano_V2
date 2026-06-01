// src/composer/ComposerSmuflPaletteGlyphRenderer.jsx
// v160 — music-font-ready SMuFL palette renderer with engraved SVG fallback.
// Backward marker: palette-music-polish-v158p
// This file does NOT bundle MuseScore font files. If a SMuFL font such as
// Leland/Bravura is available or copied into public/music-fonts, the palette
// uses the real font glyphs; otherwise it falls back to clean vector primitives.

import React, { useEffect, useState } from "react";
import { smuflGlyphForPaletteTool, COMPOSER_SMUFL_PALETTE_GLYPH_VERSION } from "./ComposerSmuflPaletteGlyphCore.js";
import { restSvgPath, scoreNoteheadPath } from "./ComposerSymbolSystem.js";

export { COMPOSER_SMUFL_PALETTE_GLYPH_VERSION } from "./ComposerSmuflPaletteGlyphCore.js";

// v158.10 — important: do not auto-switch to private-use SMuFL font glyphs.
// Browser font checks can report success even when a font cannot render SMuFL PUA glyphs,
// causing the palette to show tofu/X boxes. Until the user installs a known valid SMuFL
// font and explicitly enables it, the palette uses deterministic SVG engraving primitives.
const ENABLE_EXPERIMENTAL_MUSIC_FONT = false;

const MUSIC_FONT_CLASS = "pal-musicfont-v158h";
const MUSIC_FONT_TESTS = [
  "16px MuseScore-Leland-Local",
  "16px MuseScore-Bravura-Local",
  "16px Leland",
  "16px Bravura",
  "16px Petaluma",
  "16px Noto Music"
];

const ACCIDENTAL_GLYPHS = {
  sharp: "\uE262", flat: "\uE260", natural: "\uE261", "double-sharp": "\uE263", "double-flat": "\uE264",
  "courtesy-sharp": "\uE262", "courtesy-flat": "\uE260", "courtesy-natural": "\uE261",
  "bracket-sharp": "\uE262", "bracket-flat": "\uE260", "quarter-sharp": "\uE282", "quarter-flat": "\uE284",
  "three-quarter-sharp": "\uE283", "three-quarter-flat": "\uE285"
};

const FALLBACK_ACCIDENTALS = {
  sharp: "♯", flat: "♭", natural: "♮", "double-sharp": "𝄪", "double-flat": "𝄫",
  "courtesy-sharp": "♯", "courtesy-flat": "♭", "courtesy-natural": "♮",
  "bracket-sharp": "♯", "bracket-flat": "♭", "quarter-sharp": "𝄲", "quarter-flat": "𝄳",
  "three-quarter-sharp": "𝄰", "three-quarter-flat": "𝄱"
};

const NOTEHEAD_GLYPHS = { breve: "\uE0A0", whole: "\uE0A2", half: "\uE0A3", black: "\uE0A4" };
const REST_GLYPHS = { breve: "\uE4E2", whole: "\uE4E3", half: "\uE4E4", quarter: "\uE4E5", eighth: "\uE4E6", sixteenth: "\uE4E7", thirtysecond: "\uE4E8", sixtyfourth: "\uE4E9" };
const CLEF_GLYPHS = { G: "\uE050", F: "\uE062", C: "\uE05C", TAB: "TAB" };
const TIME_GLYPHS = { common: "\uE08A", cut: "\uE08B" };
const ARTICULATION_GLYPHS = {
  staccato: "\uE4A2", staccatissimo: "\uE4A8", tenuto: "\uE4A4", accent: "\uE4A0", marcato: "\uE4AC",
  fermata: "\uE4C0", breath: "\uE4CE", caesura: "\uE4D1", "up-bow": "\uE610", "down-bow": "\uE612"
};
const ORNAMENT_GLYPHS = { trill: "\uE566", mordent: "\uE56C", "inverted-mordent": "\uE56D", turn: "\uE567", "inverted-turn": "\uE568" };

function useMusicFontReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const check = () => {
      try {
        const ok = Boolean(document?.fonts) && MUSIC_FONT_TESTS.some((q) => document.fonts.check(q));
        if (!cancelled) setReady(ok);
      } catch {
        if (!cancelled) setReady(false);
      }
    };
    check();
    try { document.fonts?.ready?.then(check); } catch {}
    const timer = setTimeout(check, 900);
    return () => { cancelled = true; clearTimeout(timer); };
  }, []);
  return ready;
}

function SmuflText({ children, x = 23, y = 31, size = 27, cls = "", anchor = "middle" }) {
  return <text className={`${MUSIC_FONT_CLASS} ${cls}`} x={x} y={y} textAnchor={anchor} style={{ fontSize: size }}>{children}</text>;
}

function PathNotehead({ x = 18, y = 24, hollow = false, notehead = "normal", durationId = "quarter", scale = 1, ghost = false }) {
  if (notehead === "slash") return <path className="pal-notehead slash" d={`M ${x - 5.0 * scale} ${y + 4.6 * scale} L ${x + 4.5 * scale} ${y - 5.4 * scale} L ${x + 6.3 * scale} ${y - 4.15 * scale} L ${x - 3.0 * scale} ${y + 5.95 * scale} Z`} />;
  if (notehead === "diamond") return <path className="pal-notehead diamond" d={`M ${x} ${y - 5.1 * scale} C ${x + 3.5 * scale} ${y - 2.6 * scale}, ${x + 5.9 * scale} ${y - 0.75 * scale}, ${x + 6.1 * scale} ${y} C ${x + 5.25 * scale} ${y + 1.45 * scale}, ${x + 2.20 * scale} ${y + 3.85 * scale}, ${x} ${y + 5.1 * scale} C ${x - 2.20 * scale} ${y + 3.85 * scale}, ${x - 5.25 * scale} ${y + 1.45 * scale}, ${x - 6.1 * scale} ${y} C ${x - 5.9 * scale} ${y - 0.75 * scale}, ${x - 3.5 * scale} ${y - 2.6 * scale}, ${x} ${y - 5.1 * scale} Z`} />;
  if (notehead === "triangle") return <path className="pal-notehead triangle" d={`M ${x} ${y - 5.4 * scale} L ${x + 5.9 * scale} ${y + 4.5 * scale} L ${x - 5.9 * scale} ${y + 4.5 * scale} Z`} />;
  if (notehead === "cross" || notehead === "x-circle") return <g className="pal-notehead cross">{notehead === "x-circle" ? <ellipse cx={x} cy={y} rx={5.5 * scale} ry={3.8 * scale} transform={`rotate(-20 ${x} ${y})`} fill="none" /> : null}<line x1={x - 4.65 * scale} y1={y - 4.65 * scale} x2={x + 4.65 * scale} y2={y + 4.65 * scale} /><line x1={x - 4.65 * scale} y1={y + 4.65 * scale} x2={x + 4.65 * scale} y2={y - 4.65 * scale} /></g>;
  const path = scoreNoteheadPath(hollow ? (durationId === "whole" || durationId === "breve" ? "whole" : "half") : "quarter");
  const cls = `pal-notehead ${hollow ? "hollow" : "filled"} ${ghost ? "ghost" : ""}`;
  return <g className={cls} transform={`translate(${x} ${y}) scale(${scale}) rotate(-20)`}>
    {path?.inner ? <path className="pal-notehead-outline-path" d={`${path.outer} ${path.inner}`} fillRule="evenodd" /> : <path className="pal-notehead-filled-path" d={path.outer} />}
    {ghost ? <ellipse className="pal-notehead-ghost" cx="0" cy="0" rx="6.7" ry="4.5" /> : null}
  </g>;
}

function NoteGlyphFont({ glyph }) {
  const d = glyph.durationId;
  const head = d === "breve" ? NOTEHEAD_GLYPHS.breve : d === "whole" ? NOTEHEAD_GLYPHS.whole : d === "half" ? NOTEHEAD_GLYPHS.half : NOTEHEAD_GLYPHS.black;
  const beams = Number(glyph.beams || 0);
  const x = glyph.grace || glyph.cue ? 18 : 18;
  const y = 29;
  const stemX = 25.3;
  const stemTop = glyph.grace || glyph.cue ? 11.5 : 7.8;
  return <svg className="palette-smufl-icon palette-smufl-note palette-musicfont-icon-v158h" viewBox="0 0 46 50" aria-hidden="true">
    <SmuflText x={x} y={y + 1} size={glyph.grace || glyph.cue ? 21 : 25}>{head}</SmuflText>
    {glyph.stem ? <path className="palette-smufl-stem" d={`M ${stemX} ${y - 1} V ${stemTop}`} /> : null}
    {beams ? Array.from({ length: beams }).map((_, i) => {
      const yy = stemTop + i * 3.65;
      return <path key={i} className="palette-smufl-flag" d={`M ${stemX} ${yy} C ${stemX + 6.8} ${yy + 0.4}, ${stemX + 10.2} ${yy + 4.6}, ${stemX + 5.0} ${yy + 8.2} C ${stemX + 7.4} ${yy + 4.5}, ${stemX + 6.2} ${yy + 2.2}, ${stemX} ${yy + 1.45} Z`} />;
    }) : null}
    {glyph.slash ? <line className="palette-smufl-slash" x1="11" y1="14" x2="24" y2="35" /> : null}
    {glyph.dots ? Array.from({ length: glyph.dots }).map((_, i) => <circle className="pal-dot" key={i} cx={31 + i * 4.2} cy="25" r="1.35" />) : null}
    {glyph.tuplet ? <text className="pal-tuplet" x="36" y="13" textAnchor="middle">3</text> : null}
  </svg>;
}

function NoteGlyphSvg({ glyph }) {
  const d = glyph.durationId;
  const hollow = d === "whole" || d === "half" || d === "breve";
  const scale = glyph.grace || glyph.cue ? 0.64 : 0.96;
  const x = glyph.grace || glyph.cue ? 17.8 : 19.2;
  const y = 25.0;
  const stemX = x + 3.85 * scale;
  const stemTop = y - 22.0 * scale;
  const beams = Number(glyph.beams || 0);
  return <svg className="palette-smufl-icon palette-smufl-note palette-svgfallback-icon-v158h palette-svg-pro-v158j" viewBox="0 0 46 50" aria-hidden="true">
    {d === "breve" ? <><line className="pal-breve-side" x1="10.4" x2="10.4" y1="19.4" y2="30.6" /><line className="pal-breve-side" x1="26.8" x2="26.8" y1="19.4" y2="30.6" /></> : null}
    <PathNotehead x={x} y={y} hollow={hollow} notehead={glyph.notehead || "normal"} durationId={d} scale={scale} ghost={glyph.ghost} />
    {glyph.stem ? <path className="palette-smufl-stem" d={`M ${stemX} ${y - 0.25 * scale} V ${stemTop}`} /> : null}
    {beams ? Array.from({ length: beams }).map((_, i) => {
      const yy = stemTop + i * 2.70;
      return <path key={i} className="palette-smufl-flag" d={`M ${stemX} ${yy} C ${stemX + 4.55} ${yy + 0.45}, ${stemX + 6.65} ${yy + 2.95}, ${stemX + 2.55} ${yy + 5.55} C ${stemX + 1.30} ${yy + 4.45}, ${stemX + 0.96} ${yy + 3.10}, ${stemX} ${yy + 1.20} Z`} />;
    }) : null}
    {glyph.slash ? <line className="palette-smufl-slash" x1="10" y1="14" x2="24" y2="35" /> : null}
    {glyph.dots ? Array.from({ length: glyph.dots }).map((_, i) => <circle className="pal-dot" key={i} cx={30.3 + i * 4.2} cy="24.6" r="1.05" />) : null}
    {glyph.tuplet ? <text className="pal-tuplet" x="35" y="13" textAnchor="middle">3</text> : null}
  </svg>;
}

function NoteGlyph({ glyph, fontReady }) { return fontReady ? <NoteGlyphFont glyph={glyph} /> : <NoteGlyphSvg glyph={glyph} />; }

function RestGlyph({ glyph, fontReady }) {
  if (fontReady && !glyph.multimeasure) {
    return <svg className={`palette-smufl-icon palette-smufl-rest palette-musicfont-icon-v158h ${glyph.hidden ? "hidden" : ""}`} viewBox="0 0 46 50" aria-hidden="true">
      <SmuflText x={23} y={32} size={28}>{REST_GLYPHS[glyph.durationId] || REST_GLYPHS.quarter}</SmuflText>
      {glyph.dots ? Array.from({ length: glyph.dots }).map((_, i) => <circle className="pal-dot" key={i} cx={33 + i * 4.2} cy="25" r="1.35" />) : null}
    </svg>;
  }
  const path = restSvgPath(glyph.durationId || "quarter");
  const scale = glyph.durationId === "quarter" ? 1.05 : glyph.durationId === "sixtyfourth" ? 0.86 : glyph.durationId === "thirtysecond" ? 0.92 : 0.98;
  return <svg className={`palette-smufl-icon palette-smufl-rest palette-svgfallback-icon-v158h palette-rest-v158k ${glyph.hidden ? "hidden" : ""}`} viewBox="0 0 46 50" aria-hidden="true">
    {glyph.multimeasure ? <g className="pal-multirest"><line x1="10" y1="25" x2="36" y2="25" /><rect x="18" y="17" width="10" height="16" rx="1" /></g> : <path d={path} transform={`translate(23 25) scale(${scale})`} />}
    {glyph.dots ? Array.from({ length: glyph.dots }).map((_, i) => <circle className="pal-dot" key={i} cx={33 + i * 4.6} cy="24" r="1.35" />) : null}
  </svg>;
}

function NoteheadGlyph({ glyph, fontReady }) {
  const code = glyph.notehead === "normal" || glyph.notehead === "small" || glyph.notehead === "cue" ? NOTEHEAD_GLYPHS.black : null;
  if (fontReady && code) return <svg className="palette-smufl-icon palette-smufl-notehead palette-musicfont-icon-v158h" viewBox="0 0 46 50" aria-hidden="true"><SmuflText x={23} y={31} size={glyph.notehead === "small" || glyph.notehead === "cue" ? 23 : 29}>{code}</SmuflText></svg>;
  return <svg className="palette-smufl-icon palette-smufl-notehead palette-svgfallback-icon-v158h" viewBox="0 0 46 50" aria-hidden="true"><PathNotehead x={23} y={25} hollow={false} notehead={glyph.notehead} durationId="quarter" scale={glyph.notehead === "small" || glyph.notehead === "cue" ? 0.78 : 1.05} /></svg>;
}

function ClefGlyph({ glyph, fontReady }) {
  const v = String(glyph.value || "G2");
  const key = v.startsWith("F") ? "F" : v.startsWith("C") ? "C" : v.startsWith("TAB") || v.toUpperCase().startsWith("PERC") ? "TAB" : "G";
  const text = key === "F" ? "𝄢" : key === "C" ? "𝄡" : key === "TAB" ? (v.toUpperCase().startsWith("PERC") ? "𝄥" : "TAB") : "𝄞";
  return <svg className="palette-smufl-icon palette-smufl-clef palette-svgfallback-icon-v158h palette-clef-v158k" viewBox="0 0 46 50" aria-hidden="true"><text className={`pal-clef-text ${key}`} x="23" y={key === "TAB" ? 30 : 36} textAnchor="middle">{text}</text>{/8v|8va|8vb/i.test(glyph.label || "") ? <text className="pal-sub" x="35" y="14">8</text> : null}</svg>;
}

function KeyGlyph({ glyph, fontReady }) {
  const fifths = Math.max(-7, Math.min(7, Number(glyph.fifths || 0)));
  const raw = fifths > 0 ? "sharp" : fifths < 0 ? "flat" : "natural";
  const sym = fontReady ? ACCIDENTAL_GLYPHS[raw] : FALLBACK_ACCIDENTALS[raw];
  const count = Math.max(1, Math.abs(fifths));
  return <svg className="palette-smufl-icon palette-smufl-key palette-musicfont-icon-v158h" viewBox="0 0 46 50" aria-hidden="true">
    {Array.from({ length: count }).map((_, i) => <SmuflText key={i} x={fifths === 0 ? 23 : 12.5 + i * 4.3} y={fifths > 0 ? 22 + (i % 3) * 4.1 : 29 - (i % 3) * 4.1} size={fontReady ? 19 : 18}>{sym}</SmuflText>)}
  </svg>;
}

function TimeGlyph({ glyph, fontReady }) {
  const v = String(glyph.value || "4/4");
  if (fontReady && TIME_GLYPHS[v]) return <svg className="palette-smufl-icon palette-smufl-time palette-musicfont-icon-v158h" viewBox="0 0 46 50"><SmuflText x="23" y="33" size={32}>{TIME_GLYPHS[v]}</SmuflText></svg>;
  if (v === "common") return <svg className="palette-smufl-icon palette-smufl-time palette-musicfont-icon-v158h" viewBox="0 0 46 50"><text x="23" y="33" textAnchor="middle">𝄴</text></svg>;
  if (v === "cut") return <svg className="palette-smufl-icon palette-smufl-time palette-musicfont-icon-v158h" viewBox="0 0 46 50"><text x="23" y="33" textAnchor="middle">𝄵</text></svg>;
  const [top = "4", bottom = "4"] = v.split("/");
  return <svg className="palette-smufl-icon palette-smufl-time palette-musicfont-icon-v158h" viewBox="0 0 46 50" aria-hidden="true"><text className="pal-time-number" x="23" y="22" textAnchor="middle">{top}</text><text className="pal-time-number" x="23" y="36" textAnchor="middle">{bottom}</text></svg>;
}

function AccidentalGlyph({ glyph, fontReady }) {
  const raw = String(glyph.value || "sharp");
  const text = fontReady ? (ACCIDENTAL_GLYPHS[raw] || ACCIDENTAL_GLYPHS.sharp) : (FALLBACK_ACCIDENTALS[raw] || raw.slice(0, 2));
  const courtesy = /courtesy|bracket/.test(raw);
  return <svg className="palette-smufl-icon palette-smufl-accidental palette-musicfont-icon-v158h" viewBox="0 0 46 50" aria-hidden="true">{courtesy ? <rect x="8" y="7" width="30" height="36" rx="6" fill="none" /> : null}<SmuflText x="23" y="31" size={fontReady ? 30 : 27}>{text}</SmuflText></svg>;
}

function BarlineGlyph({ glyph }) {
  const v = String(glyph.value || glyph.symbol || "regular");
  const repeat = /repeat/.test(v) || /:\|/.test(glyph.symbol || "") || /\|:/.test(glyph.symbol || "");
  const final = /heavy|final/.test(v);
  return <svg className="palette-smufl-icon palette-smufl-barline palette-svgfallback-icon-v158h" viewBox="0 0 46 50" aria-hidden="true">
    <line x1="18" y1="9" x2="18" y2="41" />
    {final || v.includes("double") || v.includes("light") || repeat ? <line className="pal-bar-heavy" x1="25" y1="9" x2="25" y2="41" /> : null}
    {repeat ? <><circle cx="32" cy="20" r="1.8" /><circle cx="32" cy="30" r="1.8" /></> : null}
    {v === "none" ? <text x="23" y="30" textAnchor="middle">∅</text> : null}
  </svg>;
}

function DynamicGlyph({ glyph }) { return <svg className="palette-smufl-icon palette-smufl-dynamic palette-musicfont-icon-v158h" viewBox="0 0 46 50" aria-hidden="true"><text x="23" y="31" textAnchor="middle">{String(glyph.value || "mf")}</text></svg>; }
function ArticulationGlyph({ glyph, fontReady }) { const fallback = { staccato: "•", tenuto: "—", accent: ">", marcato: "^", staccatissimo: "▾", fermata: "𝄐", "short-fermata": "𝄐", "long-fermata": "𝄐", "very-long-fermata": "𝄐", breath: "’", caesura: "//", "up-bow": "∨", "down-bow": "Π", portato: "—•", "detached-legato": "•—", spiccato: "ˇ", "snap-pizzicato": "⊙", "open-string": "○", stopped: "+", harmonic: "◇" }; const text = fontReady ? (ARTICULATION_GLYPHS[glyph.value] || fallback[glyph.value] || String(glyph.value || "•").slice(0, 3)) : (fallback[glyph.value] || String(glyph.value || "•").slice(0, 3)); return <svg className="palette-smufl-icon palette-smufl-articulation palette-musicfont-icon-v158h" viewBox="0 0 46 50" aria-hidden="true"><SmuflText x="23" y="31" size={fontReady ? 28 : 25}>{text}</SmuflText></svg>; }
function OrnamentGlyph({ glyph, fontReady }) { const fallback = { trill: "tr", "trill-line": "tr~~~", mordent: "𝆝", "inverted-mordent": "𝆞", turn: "𝆗", "inverted-turn": "𝆙", "delayed-turn": "𝆗", "delayed-inverted-turn": "𝆙", "tremolo-1": "/", "tremolo-2": "//", "tremolo-3": "///", "arpeggio-up": "⌇↑", "arpeggio-down": "⌇↓", "arpeggio-bracket": "⌇", glissando: "gliss.", slide: "╱", shake: "𝆛", prall: "𝆝" }; const text = fontReady ? (ORNAMENT_GLYPHS[glyph.value] || fallback[glyph.value] || String(glyph.value || "tr").slice(0, 5)) : (fallback[glyph.value] || String(glyph.value || "tr").slice(0, 5)); return <svg className="palette-smufl-icon palette-smufl-ornament palette-musicfont-icon-v158h" viewBox="0 0 46 50" aria-hidden="true"><SmuflText x="23" y="31" size={fontReady ? 28 : 24}>{text}</SmuflText></svg>; }
function LineGlyph() { return <svg className="palette-smufl-icon palette-smufl-line palette-svgfallback-icon-v158h" viewBox="0 0 46 50" aria-hidden="true"><path d="M 8 30 C 17 14 31 14 39 30" fill="none" /><circle cx="8" cy="30" r="1.6" /><circle cx="39" cy="30" r="1.6" /></svg>; }
function SymbolGlyph({ glyph, tool }) { return <svg className="palette-smufl-icon palette-smufl-symbol palette-musicfont-icon-v158h" viewBox="0 0 46 50" aria-hidden="true"><text x="23" y="30" textAnchor="middle">{String(glyph.value || tool?.symbol || tool?.preview || tool?.label || "•").slice(0, 7)}</text></svg>; }

export function SmuflPaletteGlyph({ tool }) {
  const detectedFontReady = useMusicFontReady();
  const fontReady = ENABLE_EXPERIMENTAL_MUSIC_FONT && detectedFontReady;
  const glyph = tool?.smuflGlyph || smuflGlyphForPaletteTool(tool || {});
  if (glyph.kind === "note") return <NoteGlyph glyph={glyph} fontReady={fontReady} />;
  if (glyph.kind === "rest") return <RestGlyph glyph={glyph} fontReady={fontReady} />;
  if (glyph.kind === "notehead") return <NoteheadGlyph glyph={glyph} fontReady={fontReady} />;
  if (glyph.kind === "clef") return <ClefGlyph glyph={glyph} fontReady={fontReady} />;
  if (glyph.kind === "key") return <KeyGlyph glyph={glyph} fontReady={fontReady} />;
  if (glyph.kind === "time") return <TimeGlyph glyph={glyph} fontReady={fontReady} />;
  if (glyph.kind === "accidental") return <AccidentalGlyph glyph={glyph} fontReady={fontReady} />;
  if (glyph.kind === "barline") return <BarlineGlyph glyph={glyph} />;
  if (glyph.kind === "dynamic") return <DynamicGlyph glyph={glyph} />;
  if (glyph.kind === "articulation") return <ArticulationGlyph glyph={glyph} fontReady={fontReady} />;
  if (glyph.kind === "ornament") return <OrnamentGlyph glyph={glyph} fontReady={fontReady} />;
  if (glyph.kind === "line") return <LineGlyph />;
  return <SymbolGlyph glyph={glyph} tool={tool} />;
}
