// src/composer/ComposerVisualEditor.jsx
// v107: MuseScore-like multi-measure score editor.
// - Multiple measures per system line.
// - Staff/measure divisions visible like notation software.
// - Robust palette drag/drop directly onto measure/staff.
// - Click-to-input is disabled while dragging, so DnD is not swallowed.

import React, { useMemo, useRef, useState } from "react";
import {
  DURATION_OPTIONS,
  midiToLabel
} from "./ComposerEngine.js";
import {
  articulationSymbol,
  barlineSymbol,
  beamCount,
  clefSymbol,
  durationSymbol,
  flagPath,
  noteheadClass,
  noteheadGeometry,
  noteheadStyleClass,
  ornamentSymbol,
  restGlyph,
  restSvgPath,
  shouldStem,
  stemGeometry
} from "./ComposerSymbolSystem.js";
import {
  COMPOSER_SMUFL_RENDERER_VERSION,
  SmuflAccidental,
  SmuflArpeggio,
  SmuflArticulation,
  SmuflDot,
  SmuflLedgerLine,
  SmuflNotehead,
  SmuflOrnament,
  SmuflRest,
  SmuflSelectionBox,
  SmuflTextMark,
  SmuflTremolo
} from "./ComposerNotationRenderer.jsx";
import { SmuflPaletteGlyph } from "./ComposerSmuflPaletteGlyphRenderer.jsx";
import {
  COMPOSER_ENGRAVING_ENGINE_VERSION,
  ENGRAVING_DEFAULTS,
  buildScoreLayout,
  eventIndexFromLocalX,
  ledgerLinesFor,
  midiToDiatonic,
  nearestMidiFromStaffY,
  noteDirection,
  pitchY,
  detectClefChanges,
  buildAccidentalContext
} from "./ComposerEngravingEngine.js";
import {
  COMPOSER_DIRECT_STAFF_ENTRY_VERSION
} from "./ComposerDirectStaffEntry.js";
import {
  COMPOSER_MODULE_VERSION,
  composerModuleShortLabel
} from "./ComposerRuntimeSupport.js";
import { SCORE_STUDIO_LABEL } from "./ComposerProjectVersion.js";
import {
  COMPOSER_STAFF_INTERACTION_GEOMETRY_VERSION,
  buildStaffPointerGeometry
} from "./ComposerStaffInteractionGeometry.js";
import {
  COMPOSER_MUSESCORE_PAGE_STAFF_LAYOUT_VERSION,
  buildMuseScoreSystemOpening
} from "./ComposerMuseScorePageStaffLayout.js";
import {
  CLEAN_STAFF_POLICY,
  COMPOSER_VISUAL_CLEANUP_VERSION,
  cleanMeasureHealthGlyph,
  cleanStaffRuntimeLabel,
  measureOverlayClass,
  shouldShowBeatGuides,
  shouldShowEmptyHint
} from "./ComposerVisualCleanup.js";
import {
  COMPOSER_NOTE_INPUT_WORKFLOW_VERSION,
  NOTE_INPUT_KEY_DURATION_MAP,
  cursorFromStaffPointer,
  describeNoteInputIntent,
  resolveNoteInputIntent
} from "./ComposerNoteInputWorkflow.js";
import {
  COMPOSER_PALETTE_STAFF_INTERACTION_VERSION,
  buildPaletteStaffInteraction
} from "./ComposerPaletteStaffInteraction.js";
import {
  COMPOSER_PALETTE_PREVIEW_ENGINE_VERSION,
  buildPalettePreview,
  previewCssClass,
  previewSummary
} from "./ComposerPalettePreviewEngine.js";
import {
  COMPOSER_PALETTE_PLACEMENT_ENGINE_VERSION,
  buildPalettePointerTarget,
  describePalettePlacementTarget
} from "./ComposerPalettePlacementEngine.js";
import {
  COMPOSER_MUSESCORE_INTERACTION_VERSION,
  resolveMuseScorePaletteInteraction,
  resolveMuseScoreDirectEntry
} from "./ComposerMuseScoreInteractionEngine.js";
import {
  COMPOSER_SELECTION_INSPECTOR_VERSION,
  buildSelectionFromNotationEvent
} from "./ComposerSelectionInspectorEngine.js";
import {
  COMPOSER_DURATION_RENDERING_VERSION
} from "./ComposerDurationRenderingEngine.js";
import {
  COMPOSER_COMMAND_HISTORY_VERSION,
  COMMAND_HISTORY_ACTIONS,
  buildCommandPaletteModel,
  buildKeyboardCommand,
  commandHistoryStatus,
  executeComposerCommand,
  normalizeCommandHistory,
  redoComposerCommand,
  undoComposerCommand
} from "./ComposerCommandHistoryEngine.js";

import {
  COMPOSER_MULTI_SELECTION_VERSION,
  applyMultiSelectionEdit,
  buildMarqueeSelection,
  multiSelectionSummary,
  normalizeMarqueeRect,
  normalizeMultiSelection,
  selectionContainsEvent,
  toggleMultiSelectionItem
} from "./ComposerMultiSelectionEngine.js";
import {
  COMPOSER_TRUE_NOTE_INPUT_CARET_VERSION,
  buildTrueNoteInputCaret,
  caretXInMeasure
} from "./ComposerTrueNoteInputCaretEngine.js";
import {
  TRUE_NOTE_INPUT_WORKFLOW_PRO_VERSION,
  deleteSelectionToRest
} from "./ComposerTrueNoteInputWorkflowPro.js";
import {
  TRUE_NOTE_ENTRY_KEYBOARD_WORKFLOW_VERSION,
  applyKeyboardNoteEntryAction,
  classifyKeyboardNoteEntryEvent,
  createKeyboardCaretSession
} from "./ComposerTrueNoteEntryKeyboardWorkflow.js";
import {
  HYBRID_STAFF_HIT_TEST_VERSION,
  buildTrueStaffPreview,
  describeTrueStaffHitTarget,
  resolveTrueStaffHitTarget,
  targetToDropPayload
} from "./hybrid/HybridStaffHitTest.js";
import ComposerInteractionDebugOverlay, {
  INTERACTION_DEBUG_OVERLAY_VERSION,
  buildInteractionDebugSnapshot
} from "./ComposerInteractionDebugOverlay.jsx";
import {
  EDIT_COMMANDS_V166,
  SELECTION_EDIT_COMMAND_VERSION,
  applySelectionEditCommand,
  selectionEditCommandSummary
} from "./ComposerSelectionEditCommandEngine.js";

import {
  COMPOSER_SCORE_STRUCTURE_RENDERER_VERSION,
  ScoreStructureMeasureMarks,
  StructureClefGlyph,
  StructureGrandStaffOpening
} from "./ComposerScoreStructureRenderer.jsx";
import {
  changeSelectedDuration,
  clearMeasure,
  copyMeasurePayload,
  deleteMeasureAt,
  deleteSelectedComposerEvent,
  describeSelection,
  duplicateMeasure,
  insertMeasureAt,
  moveSelectedComposerEvent,
  pasteMeasurePayload,
  selectedComposerEvent,
  setSelectedComposerEventPrimaryPitch,
  transposeSelectedComposerEvent
} from "./ComposerMeasureEditor.js";

const NATURAL_PC = new Set([0, 2, 4, 5, 7, 9, 11]);
const DIATONIC_STEPS = ["C", "D", "E", "F", "G", "A", "B"];
const STEP_FROM_PC = ["C", "C", "D", "D", "E", "F", "F", "G", "G", "A", "A", "B"];

const SVG_W = ENGRAVING_DEFAULTS.svgWidth;
const SVG_H = ENGRAVING_DEFAULTS.svgHeight;
const STAFF_LEFT = ENGRAVING_DEFAULTS.staffLeft;
const STAFF_RIGHT = ENGRAVING_DEFAULTS.staffRight;
const STAFF_W = STAFF_RIGHT - STAFF_LEFT;
const TREBLE_Y = ENGRAVING_DEFAULTS.trebleY;
const BASS_Y = ENGRAVING_DEFAULTS.bassY;
const LINE_GAP = ENGRAVING_DEFAULTS.lineGap;



function svgPointFromEvent(e, rect) {
  return {
    x: ((e.clientX - rect.left) / Math.max(1, rect.width)) * SVG_W,
    y: ((e.clientY - rect.top) / Math.max(1, rect.height)) * SVG_H
  };
}






function durationClass(ev = {}) {
  const id = String(ev.durationId || "quarter");
  const beams = beamCount(id);
  return beams ? `beam-${beams}` : "beam-0";
}

function flagCount(cls) {
  const m = String(cls || '').match(/beam-(\d+)/);
  return m ? Number(m[1] || 0) : beamCount(cls || 'quarter');
}






function relativeEventIndex(localX, measureX, measureW, measureEvents) {
  return eventIndexFromLocalX(localX, measureX, measureW, measureEvents?.length || 0);
}

const KEY_DURATION_MAP = {
  "1": "whole",
  "2": "half",
  "3": "quarter",
  "4": "eighth",
  "5": "sixteenth",
  "6": "thirtysecond",
  "7": "sixtyfourth"
};
const NOTE_KEY_TO_MIDI = { C: 60, D: 62, E: 64, F: 65, G: 67, A: 69, B: 71 };

function nearestStaffPitchForLetter(letter, staff = 1, currentMidi = null) {
  const pc = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[String(letter || "").toUpperCase()];
  if (pc == null) return Number(currentMidi || (staff === 2 ? 48 : 60));
  const center = Number(currentMidi || (staff === 2 ? 48 : 60));
  let best = pc;
  let bestDistance = 999;
  for (let midi = 21; midi <= 108; midi += 1) {
    if (midi % 12 !== pc) continue;
    const d = Math.abs(midi - center);
    if (d < bestDistance) {
      best = midi;
      bestDistance = d;
    }
  }
  return best;
}



function StaffLines({ y }) {
  return (
    <g className="composer-v107-lines">
      {[0, 1, 2, 3, 4].map((i) => <line key={i} x1={STAFF_LEFT} x2={STAFF_RIGHT} y1={y + i * LINE_GAP} y2={y + i * LINE_GAP} />)}
    </g>
  );
}
function NoteheadSvg({ x, y, durationId, notehead = "normal", small = false, ghost = false, notation = {} }) {
  return (
    <SmuflNotehead
      x={x}
      y={y}
      durationId={durationId}
      notation={{ ...notation, notehead, small, ghost }}
    />
  );
}


function RestSvg({ x, y, durationId, notation = {} }) {
  return <SmuflRest x={x} y={y} durationId={durationId} notation={notation} />;
}


function FlagStack({ item, stemX, stemY, direction, count }) {
  const paths = item?.flagPaths?.length ? item.flagPaths : [];
  if (paths.length) {
    return (
      <g className="professional-flags-v144 smufl-flags-v144">
        {paths.map((flag, i) => <path key={i} d={flag.d} />)}
      </g>
    );
  }
  if (!count) return null;
  return (
    <g className="professional-flags-v144 smufl-flags-v144 fallback">
      {Array.from({ length: count }).map((_, i) => (
        <path key={i} d={flagPath({ stemX, stemY, direction, level: i })} />
      ))}
    </g>
  );
}

function NotationEvent({ item, staff, selected, multiSelected, onSelect, onPitchDrag }) {
  const { ev, x, y, direction, beamCount: itemBeamCount } = item;
  const durationId = ev?.durationId || "quarter";
  const dir = direction || noteDirection(item.pitches?.[0] || (staff === 2 ? 48 : 60), staff);
  const heads = item.heads?.length ? item.heads : [];
  const chordTopY = heads.length ? Math.min(...heads.map((h) => Number(h.y ?? y))) : y;
  const chordBottomY = heads.length ? Math.max(...heads.map((h) => Number(h.y ?? y))) : y;
  const stem = item.stem || (!ev?.rest && shouldStem(durationId) ? stemGeometry({ x, y, direction: dir, chordTopY, chordBottomY }) : null);
  const flags = Number.isFinite(itemBeamCount) ? itemBeamCount : flagCount(item.durationClass);
  const bbox = item.bbox || { x1: x - 16, y1: chordTopY - 22, x2: x + 16, y2: chordBottomY + 22, width: 32, height: Math.max(44, chordBottomY - chordTopY + 44) };
  return (
    <g
      className={`composer-v107-note composer-note-v129 composer-note-v131 ${(selected || multiSelected) ? "selected" : ""} ${multiSelected ? "multi-selected-v157" : ""} ${ev?.rest ? "is-rest" : "is-note"} ${item.durationClass || ""}`}
      onClick={(e) => { e.stopPropagation(); onSelect?.(e); }}
      onPointerDown={(e) => {
        e.stopPropagation();
        onSelect?.(e);
        if (!ev?.rest) {
          e.currentTarget.setPointerCapture?.(e.pointerId);
          onPitchDrag?.("start", e, item);
        }
      }}
      onPointerMove={(e) => {
        if (!ev?.rest && e.buttons === 1) onPitchDrag?.("move", e, item);
      }}
      onPointerUp={(e) => {
        if (!ev?.rest) onPitchDrag?.("end", e, item);
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      }}
    >
      {(selected || multiSelected) ? <SmuflSelectionBox bbox={bbox} /> : null}
      {ev?.rest ? (
        <RestSvg x={x} y={y + 1} durationId={durationId} notation={ev?.notation || {}} />
      ) : (
        <>
          {heads.map((head, i) => (
            <g key={`${head.midi}-${i}`}>
              {head.ledgerLines.map((ly) => (
                <SmuflLedgerLine key={`${head.midi}-${ly}`} x={head.noteX} y={ly} />
              ))}
              {head.accidental ? (
                <SmuflAccidental value={head.accidental} x={head.accidentalX} y={head.y} />
              ) : null}
              <NoteheadSvg
                x={head.noteX}
                y={head.y}
                durationId={durationId}
                notehead={ev?.notation?.notehead || (ev?.notation?.slash ? "slash" : "normal")}
                small={Boolean(ev?.notation?.small || ev?.notation?.cue || ev?.notation?.grace)}
                ghost={Boolean(ev?.notation?.ghost)}
                notation={ev?.notation || {}}
              />
            </g>
          ))}
          {item.dots?.map((dot, idx) => <SmuflDot key={idx} x={dot.x} y={dot.y} />)}
          {stem ? <line className="stem professional-stem-v129" x1={stem.stemX} x2={stem.stemX} y1={stem.y1} y2={stem.y2} /> : null}
          {flags > 0 && !ev?.beamed && !item.beamed && stem ? <FlagStack item={item} stemX={stem.stemX} stemY={stem.y2} direction={dir} count={flags} /> : null}
          {ev?.notation?.dynamic ? <SmuflTextMark type="dynamic" value={ev.notation.dynamic} x={x + (item.lanes?.dynamic?.xOffset || 0)} y={item.lanes?.dynamic?.y || ((staff === 2 ? BASS_Y : TREBLE_Y) + 48)} /> : null}
          {ev?.notation?.fingering ? <SmuflTextMark type="fingering" value={ev.notation.fingering} x={x + (item.lanes?.fingering?.xOffset || 0)} y={item.lanes?.fingering?.y || (y - 15)} /> : null}
          {ev?.notation?.expressionText ? <SmuflTextMark type="expression" value={ev.notation.expressionText} x={x + (item.lanes?.expression?.xOffset || 0)} y={item.lanes?.expression?.y || ((staff === 2 ? BASS_Y : TREBLE_Y) + 64)} /> : null}
          {ev?.notation?.lyric ? <SmuflTextMark type="lyric" value={ev.notation.lyric} x={x + (item.lanes?.lyric?.xOffset || 0)} y={item.lanes?.lyric?.y || ((staff === 2 ? BASS_Y : TREBLE_Y) + 72)} /> : null}
          {(ev?.notation?.pedalStart || ev?.notation?.pedalStop || ev?.notation?.pedalLineStart || ev?.notation?.pedalChange) ? <SmuflTextMark type="pedal" value={ev.notation.pedalStop ? "*" : ev.notation.pedalChange ? "^" : "Ped."} x={x + (item.lanes?.pedal?.xOffset || 0)} y={item.lanes?.pedal?.y || ((staff === 2 ? BASS_Y : TREBLE_Y) + 82)} /> : null}
          {ev?.notation?.articulation ? <SmuflArticulation value={ev.notation.articulation} x={(item.lanes?.articulation?.xOffset || 0) + x} y={(item.lanes?.articulation?.y ?? y)} placement={item.lanes?.articulation?.side || "above"} anchored={Boolean(item.lanes?.articulation?.attachment)} /> : null}
          {ev?.notation?.ornament ? <SmuflOrnament value={ev.notation.ornament} x={(item.lanes?.ornament?.xOffset || 0) + x} y={(item.lanes?.ornament?.y ?? y)} anchored={Boolean(item.lanes?.ornament?.attachment)} /> : null}
          {ev?.notation?.tremolo ? <SmuflTremolo value={ev.notation.tremolo} x={x} y={y} /> : null}
          {ev?.notation?.arpeggio ? <SmuflArpeggio value={ev.notation.arpeggio} x={x - 22} y1={chordTopY} y2={chordBottomY} /> : null}
          {ev?.notation?.grace ? <line className="grace-slash-v139" x1={x - 13} y1={y + 11} x2={x + 7} y2={y - 14} /> : null}
        </>
      )}
    </g>
  );
}

function BeamGroup({ group }) {
  if (!group?.items?.length || group.items.length < 2) return null;
  const segments = Array.isArray(group.segments) && group.segments.length
    ? group.segments
    : Array.from({ length: Math.max(1, Number(group.beamCount || 1)) }).map((_, i) => ({
        x1: group.x1,
        x2: group.x2,
        y1: (Number.isFinite(group.y1) ? group.y1 : group.y) + (group.direction === "up" ? i * 3.5 : -i * 3.5),
        y2: (Number.isFinite(group.y2) ? group.y2 : group.y) + (group.direction === "up" ? i * 3.5 : -i * 3.5),
        level: i + 1
      }));
  return (
    <g className="composer-v107-beam engine-beam voice-beam-v163" data-voice={group.voice}>
      {segments.map((seg, i) => (
        <line key={`${seg.level || 1}-${i}`} x1={seg.x1} x2={seg.x2} y1={seg.y1} y2={seg.y2} />
      ))}
    </g>
  );
}

function TupletBracket({ group }) {
  if (!group || !Number.isFinite(group.x1) || !Number.isFinite(group.x2)) return null;
  const y = Number(group.y || 0);
  const up = group.direction !== "down";
  const hook = up ? 5 : -5;
  const labelX = (group.x1 + group.x2) / 2;
  return (
    <g className="composer-v163-tuplet-bracket" data-voice={group.voice}>
      <path d={`M ${group.x1} ${y + hook} L ${group.x1} ${y} L ${labelX - 8} ${y} M ${labelX + 8} ${y} L ${group.x2} ${y} L ${group.x2} ${y + hook}`} />
      <text x={labelX} y={y + (up ? 3 : 4)} textAnchor="middle">{group.label || group.actual || 3}</text>
    </g>
  );
}

function MeasureOverlay({ measureCell, selected }) {
  const { x0, width, beatGuides = [], health, measureIndex } = measureCell;
  const showGuides = shouldShowBeatGuides(measureIndex, selected, CLEAN_STAFF_POLICY);
  const healthGlyph = cleanMeasureHealthGlyph(health, CLEAN_STAFF_POLICY);
  return (
    <g className={measureOverlayClass(measureCell, selected, CLEAN_STAFF_POLICY)}>
      {showGuides ? beatGuides.map((guide) => <line key={guide.beat} className="beat-guide" x1={guide.x} x2={guide.x} y1={TREBLE_Y - 7} y2={BASS_Y + LINE_GAP * 4 + 7} />) : null}
      {health?.overflow && healthGlyph ? <text className="measure-warning clean-health-glyph-v148" x={x0 + width - 10} y="15" textAnchor="end">{healthGlyph}</text> : null}
      {selected?.measureIndex === measureIndex ? <line className="insertion-caret" x1={x0 + 2} x2={x0 + 2} y1={TREBLE_Y - 12} y2={BASS_Y + LINE_GAP * 4 + 12} /> : null}
    </g>
  );
}



function PaletteDropPreview({ preview }) {
  if (!preview || !preview.valid) return null;
  const cls = previewCssClass(preview);
  const x = preview.x;
  const staffY = Number(preview.staff) === 2 ? BASS_Y : TREBLE_Y;
  const y = preview.kind === "ghost-note" ? preview.y : staffY + LINE_GAP * 2;
  return (
    <g className={cls} pointerEvents="none">
      {preview.kind === "ghost-note" ? (
        <>
          <line className="preview-snap-line" x1={x} x2={x} y1={staffY - 15} y2={staffY + LINE_GAP * 4 + 15} />
          <ellipse className="preview-notehead" cx={x} cy={y} rx="4.4" ry="2.7" transform={`rotate(-22 ${x} ${y})`} />
        </>
      ) : null}
      {preview.kind === "ghost-rest" ? (
        <>
          <line className="preview-snap-line" x1={x} x2={x} y1={staffY - 15} y2={staffY + LINE_GAP * 4 + 15} />
          <rect className="preview-rest-box" x={x - 8} y={staffY + LINE_GAP * 1.5} width="16" height="7" rx="2" />
        </>
      ) : null}
      {preview.kind === "attach-symbol" ? (
        <>
          <circle className="preview-attach-ring" cx={x} cy={y} r="13" />
          <g className="preview-symbol-glyph-v159" transform={`translate(${x - 23} ${y - 48}) scale(0.74)`}>
            <SmuflPaletteGlyph tool={preview.tool} />
          </g>
        </>
      ) : null}
      {preview.kind === "measure-target" ? (
        <rect className="preview-measure-target" x={preview.measureX + 3} y={TREBLE_Y - 18} width={Math.max(10, preview.measureWidth - 6)} height={BASS_Y - TREBLE_Y + LINE_GAP * 4 + 36} rx="8" />
      ) : null}
      {preview.kind === "line-target" ? (
        <>
          <line className="preview-line-target" x1={x - 26} x2={x + 48} y1={staffY - 22} y2={staffY - 22} />
          <circle className="preview-line-handle" cx={x} cy={staffY - 22} r="4" />
        </>
      ) : null}
      {preview.kind === "direction-target" ? (
        <g className="preview-symbol-glyph-v159" transform={`translate(${x - 23} ${staffY + LINE_GAP * 4 + 5}) scale(0.74)`}>
          <SmuflPaletteGlyph tool={preview.tool} />
        </g>
      ) : null}
      <text className="preview-status-label" x={x + 8} y={staffY - 24}>{previewSummary(preview)}</text>
    </g>
  );
}

function DirectionMarks({ measure, x0, width, directionPlacements = [] }) {
  const dirs = measure?.structure?.paletteDirections || [];
  if (!dirs.length) return null;
  return (
    <g className="palette-direction-layer-v141">
      {dirs.map((dir, idx) => {
        const placed = directionPlacements.find((p) => p.directionId === dir.id || p.directionIndex === idx);
        const x = placed?.x ?? (x0 + Math.max(0, Math.min(1, Number(dir.beatRatio || 0))) * width);
        const staffY = Number(dir.staff) === 2 ? BASS_Y : TREBLE_Y;
        const above = dir.placement !== "below";
        const y = placed?.y ?? (above ? staffY - 16 - (idx % 2) * 9 : staffY + LINE_GAP * 4 + 22 + (idx % 2) * 9);
        const type = String(dir.type || "direction");
        const value = String(dir.value || "");
        const label = String(dir.symbol || dir.label || dir.tempoText || dir.value || type);
        const laneClass = placed ? `lane-${placed.lane} ${placed.side}` : "";
        if (type === "hairpin") {
          const isDim = value === "diminuendo" || value === ">";
          const w = placed?.width || Math.max(38, width * 0.36);
          const x1 = x - w / 2;
          const x2 = x + w / 2;
          const gap = 5;
          return (
            <g key={dir.id || idx} className={`palette-direction hairpin v164-wedge ${laneClass}`}>
              {isDim ? (
                <>
                  <line x1={x1} y1={y - gap} x2={x2} y2={y} />
                  <line x1={x1} y1={y + gap} x2={x2} y2={y} />
                </>
              ) : (
                <>
                  <line x1={x1} y1={y} x2={x2} y2={y - gap} />
                  <line x1={x1} y1={y} x2={x2} y2={y + gap} />
                </>
              )}
            </g>
          );
        }
        if (type === "pedal") {
          return <text key={dir.id || idx} className={`palette-direction pedal ${laneClass}`} x={x} y={y} textAnchor="middle">{placed?.value || label || "Ped."}</text>;
        }
        if (type === "dynamic") {
          return <text key={dir.id || idx} className={`palette-direction dynamic ${laneClass}`} x={x} y={y} textAnchor="middle">{placed?.value || label}</text>;
        }
        if (type === "tempoText") {
          return <text key={dir.id || idx} className={`palette-direction tempo ${laneClass}`} x={x} y={Math.max(12, y)} textAnchor="middle">{dir.tempoText || label}</text>;
        }
        return <text key={dir.id || idx} className={`palette-direction ${type} ${laneClass}`} x={x} y={y} textAnchor="middle">{label}</text>;
      })}
    </g>
  );
}

function LineObjectLayer({ lineObjects = [] }) {
  if (!lineObjects.length) return null;
  return (
    <g className="line-object-layer-v138">
      {lineObjects.map((line, idx) => {
        const key = line.id || `line-${idx}`;
        if (line.type === "hairpin" && Array.isArray(line.lines)) {
          return (
            <g key={key} className="line-object hairpin-line">
              {line.lines.map((seg, i) => <line key={i} x1={seg.x1} y1={seg.y1} x2={seg.x2} y2={seg.y2} />)}
            </g>
          );
        }
        if (line.type === "pedal") {
          return <path key={key} className="line-object pedal-line" d={line.d} />;
        }
        return <path key={key} className={`line-object ${line.type || "slur"}-line`} d={line.d} />;
      })}
    </g>
  );
}

function TrueNoteInputCaretMark({ caret, measureIndex, x0, width }) {
  if (!caret?.active || caret.measureIndex !== measureIndex) return null;
  const yTop = caret.staff === 2 ? BASS_Y - 10 : TREBLE_Y - 10;
  const yBottom = caret.staff === 2 ? BASS_Y + LINE_GAP * 4 + 10 : TREBLE_Y + LINE_GAP * 4 + 10;
  const x = caretXInMeasure(caret, x0, width);
  return (
    <g className="true-note-input-caret-v158" data-version={COMPOSER_TRUE_NOTE_INPUT_CARET_VERSION}>
      <line x1={x} x2={x} y1={yTop} y2={yBottom} />
      <rect x={x - 4} y={yTop - 8} width="8" height="5" rx="2" />
      <text x={x + 7} y={yTop - 4}>{caret.durationId}</text>
    </g>
  );
}

function SystemSvg({
  state,
  systemLayout,
  selected,
  selectedEvent,
  onSelectMeasure,
  onSelectEvent,
  onDirectStaffEntry,
  onPaletteDrop,
  onSetPitch,
  onStatus,
  activePaletteTool,
  directStaffEntry,
  palettePreview,
  setPalettePreview,
  multiSelection,
  onMultiEventSelect,
  onMarqueeSelect,
  marquee,
  setMarquee,
  noteInputCaret,
  dragging,
  setDragging
}) {
  const system = systemLayout?.measures || [];
  const mw = systemLayout?.measureWidth || 1;
  const [pitchDrag, setPitchDrag] = useState(null);
  const marqueePointerRef = useRef(null);

  function pointerGeometry(e, rect, extra = {}) {
    const pt = svgPointFromEvent(e, rect);
    const legacy = buildStaffPointerGeometry(system, pt, {
      measureWidth: mw,
      staffLeft: STAFF_LEFT,
      staffRight: STAFF_RIGHT,
      trebleY: TREBLE_Y,
      bassY: BASS_Y,
      lineGap: LINE_GAP
    });
    const target = resolveTrueStaffHitTarget(state, system, pt, {
      measureWidth: mw,
      staffLeft: STAFF_LEFT,
      staffRight: STAFF_RIGHT,
      trebleY: TREBLE_Y,
      bassY: BASS_Y,
      lineGap: LINE_GAP,
      durationId: selectedEvent?.durationId || extra.durationId || 'quarter',
      sharp: Boolean(e.shiftKey),
      flat: Boolean(e.altKey),
      eventHitTolerance: 20,
      ...extra
    });
    return { ...legacy, ...target, pt };
  }
  function handlePitchDrag(phase, e, item, measureIndex, staff) {
    if (!item || item.ev?.rest) return;
    const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect?.() || e.currentTarget.getBoundingClientRect();
    const pt = svgPointFromEvent(e, rect);
    const midi = nearestMidiFromStaffY(pt.y, staff, e.shiftKey, e.altKey);
    const nextSelection = { measureIndex, staff, eventIndex: item.index };
    if (phase === "start") {
      setPitchDrag({ ...nextSelection, startMidi: item.pitches?.[0] || midi, midi });
      return;
    }
    if (phase === "move") {
      setPitchDrag((old) => old ? { ...old, midi } : { ...nextSelection, midi });
      return;
    }
    if (phase === "end") {
      setPitchDrag(null);
      onSetPitch?.(nextSelection, midi);
    }
  }
  function handleClick(e) {
    if (dragging || e.defaultPrevented) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const target = pointerGeometry(e, rect, { durationId: selectedEvent?.durationId || 'quarter' });
    if (!target.item) return;
    onSelectMeasure(target.measureIndex, target.staff);
    if (!target.ok && (activePaletteTool || directStaffEntry)) {
      onStatus?.(describeTrueStaffHitTarget(target));
      return;
    }
    if (activePaletteTool) {
      const interaction = resolveMuseScorePaletteInteraction(state, activePaletteTool, {
        measureIndex: target.measureIndex,
        staff: target.staff,
        rawEventIndex: target.eventIndex,
        beatRatio: target.beatRatio,
        pitch: target.pitch,
        pitchInfo: target.pitchInfo,
        measureX: target.measureX,
        measureWidth: target.measureWidth,
        localX: target.localX,
        localY: target.localY,
        tick: target.tick,
        insertIndex: target.insertIndex,
        source: "click-active-tool-v188"
      });
      onStatus?.(`${describeTrueStaffHitTarget(target)} · ${interaction.status}`);
      onPaletteDrop?.({ ...interaction.dropPayload, ...targetToDropPayload(target, activePaletteTool, 'click-active-tool-v188') });
      return;
    }
    if (directStaffEntry && onDirectStaffEntry) {
      const interaction = resolveMuseScoreDirectEntry(state, {
        measureIndex: target.measureIndex,
        staff: target.staff,
        rawEventIndex: target.eventIndex,
        beatRatio: target.beatRatio,
        pitch: target.pitch,
        pitchInfo: target.pitchInfo,
        measureX: target.measureX,
        measureWidth: target.measureWidth,
        localX: target.localX,
        localY: target.localY,
        tick: target.tick,
        insertIndex: target.insertIndex,
        durationId: selectedEvent?.durationId || "quarter",
        source: "direct-staff-click-v188"
      }, { durationId: selectedEvent?.durationId || "quarter" });
      onStatus?.(`${describeTrueStaffHitTarget(target)} · ${interaction.status}`);
      const payload = { ...interaction.dropPayload, ...targetToDropPayload(target, null, 'direct-staff-click-v188') };
      onDirectStaffEntry({ staff: payload.staff, pitch: payload.pitch, eventIndex: payload.eventIndex, pitchInfo: payload.pitchInfo, measureIndex: payload.measureIndex, insertIndex: payload.insertIndex, tick: payload.tick, inputCursor: payload.inputCursor, inputIntent: { ...(payload.inputIntent || {}), tick: payload.tick, beatRatio: payload.beatRatio, durationId: selectedEvent?.durationId || 'quarter' }, staffAction: payload.staffAction });
    } else if (target.eventIndex !== null) {
      const events = target.item.measure?.events?.[target.staff] || [];
      onSelectEvent(target.measureIndex, target.staff, Math.max(0, Math.min(events.length - 1, target.eventIndex)));
    }
  }
  function readDropTool(e) {
    const candidates = [
      e.dataTransfer.getData("application/x-piano-palette"),
      e.dataTransfer.getData("application/x-score-studio-tool"),
      e.dataTransfer.getData("application/json"),
      e.dataTransfer.getData("text/plain")
    ].filter(Boolean);
    for (const raw of candidates) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.type) return parsed;
      } catch {}
    }
    return window.__PIANO_SCORE_DRAG_TOOL__ || null;
  }
  function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    setDragging(true);
    const tool = readDropTool(e);
    if (!tool) {
      setPalettePreview(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const target = pointerGeometry(e, rect);
    if (!target.item || !target.ok) {
      setPalettePreview(null);
      onStatus?.(describeTrueStaffHitTarget(target));
      return;
    }
    const interaction = resolveMuseScorePaletteInteraction(state, tool, {
      measureIndex: target.measureIndex,
      staff: target.staff,
      rawEventIndex: target.eventIndex,
      beatRatio: target.beatRatio,
      pitch: target.pitch,
      pitchInfo: target.pitchInfo,
      measureX: target.measureX,
      measureWidth: target.measureWidth,
      localX: target.localX,
      localY: target.localY,
      tick: target.tick,
      insertIndex: target.insertIndex,
      source: "drag-preview-v188"
    });
    const preview = buildPalettePreview(state, tool, {
      measureIndex: target.measureIndex,
      staff: target.staff,
      rawEventIndex: target.eventIndex,
      beatRatio: target.beatRatio,
      pitch: target.pitch,
      pitchInfo: target.pitchInfo,
      measureX: target.measureX,
      measureWidth: target.measureWidth,
      localX: target.localX,
      localY: target.localY,
      tick: target.tick,
      insertIndex: target.insertIndex,
      source: "drag-preview-v188"
    });
    const precisePreview = buildTrueStaffPreview(target, tool) || preview;
    precisePreview.placementVersion = HYBRID_STAFF_HIT_TEST_VERSION;
    precisePreview.museScoreInteractionVersion = interaction.version;
    precisePreview.dropPayload = { ...interaction.dropPayload, ...targetToDropPayload(target, tool, 'drag-preview-v188') };
    setPalettePreview(precisePreview);
    onStatus?.(previewSummary(precisePreview));
  }

  function handleDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    setPalettePreview(null);
    const tool = readDropTool(e);
    if (!tool) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const target = pointerGeometry(e, rect);
    if (!target.item || !target.ok) {
      onStatus?.(describeTrueStaffHitTarget(target));
      return;
    }
    const interaction = resolveMuseScorePaletteInteraction(state, tool, {
      measureIndex: target.measureIndex,
      staff: target.staff,
      rawEventIndex: target.eventIndex,
      beatRatio: target.beatRatio,
      pitch: target.pitch,
      pitchInfo: target.pitchInfo,
      measureX: target.measureX,
      measureWidth: target.measureWidth,
      localX: target.localX,
      localY: target.localY,
      tick: target.tick,
      insertIndex: target.insertIndex,
      source: "drag-drop-v188"
    });
    onStatus?.(`${describeTrueStaffHitTarget(target)} · ${interaction.status}`);
    onSelectMeasure(target.measureIndex, target.staff);
    onPaletteDrop?.({ ...interaction.dropPayload, ...targetToDropPayload(target, tool, 'drag-drop-v188') });
  }

  function handleSvgPointerMoveHover(e) {
    if (dragging || marqueePointerRef.current) return;
    if (!activePaletteTool && !directStaffEntry) {
      if (palettePreview) setPalettePreview(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const target = pointerGeometry(e, rect, { durationId: selectedEvent?.durationId || 'quarter' });
    if (!target.ok) {
      setPalettePreview(null);
      return;
    }
    setPalettePreview(buildTrueStaffPreview(target, activePaletteTool || { type: 'note', value: selectedEvent?.durationId || 'quarter' }));
  }

  function handleSvgPointerDown(e) {
    if (activePaletteTool || e.button !== 0) return;
    const target = e.target;
    const cls = String(target?.getAttribute?.("class") || "");
    const canStart = cls.includes("system-bg") || cls.includes("measure-hit") || cls.includes("measure-cell");
    if (!canStart) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pt = svgPointFromEvent(e, rect);
    marqueePointerRef.current = { pointerId: e.pointerId, start: pt, additive: e.shiftKey || e.ctrlKey || e.metaKey, moved: false };
    setMarquee?.({ active: true, start: pt, current: pt, rect: normalizeMarqueeRect(pt, pt), additive: e.shiftKey || e.ctrlKey || e.metaKey });
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }

  function handleSvgPointerMove(e) {
    const info = marqueePointerRef.current;
    if (!info || info.pointerId !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pt = svgPointFromEvent(e, rect);
    const box = normalizeMarqueeRect(info.start, pt);
    const moved = box.width > 3 || box.height > 3;
    marqueePointerRef.current = { ...info, moved };
    setMarquee?.({ active: true, start: info.start, current: pt, rect: box, additive: info.additive, moved });
    if (moved) e.preventDefault();
  }

  function handleSvgPointerUp(e) {
    const info = marqueePointerRef.current;
    if (!info || info.pointerId !== e.pointerId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pt = svgPointFromEvent(e, rect);
    const box = normalizeMarqueeRect(info.start, pt);
    const moved = info.moved || box.width > 3 || box.height > 3;
    marqueePointerRef.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    setMarquee?.(moved ? { active: false, rect: box, suppressClick: true } : null);
    if (moved) {
      e.preventDefault();
      e.stopPropagation();
      const picked = buildMarqueeSelection({ systems: [{ measures: system }] }, box);
      onMarqueeSelect?.(picked, { additive: info.additive });
    }
  }

  const opening = buildMuseScoreSystemOpening(system, ENGRAVING_DEFAULTS);

  return (
    <svg
      className={`composer-v107-system composer-v178-page-system ${dragging ? "dragging" : ""}` }
      data-page-staff-layout={COMPOSER_MUSESCORE_PAGE_STAFF_LAYOUT_VERSION}
      data-staff-hit-test={HYBRID_STAFF_HIT_TEST_VERSION}
      viewBox={`0 0 ${SVG_W} ${SVG_H}`}
      preserveAspectRatio="xMidYMid meet"
      onClick={handleClick}
      onPointerDown={handleSvgPointerDown}
      onPointerMove={(e) => { handleSvgPointerMove(e); handleSvgPointerMoveHover(e); }}
      onPointerUp={handleSvgPointerUp}
      onDragEnter={() => setDragging(true)}
      onDragLeave={() => { setDragging(false); setPalettePreview(null); }}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <rect className="system-bg" x="0" y="0" width={SVG_W} height={SVG_H} rx="10" />
      <StructureGrandStaffOpening opening={opening} />
      {marquee?.active && marquee?.rect ? <rect className="composer-v157-marquee" x={marquee.rect.x1} y={marquee.rect.y1} width={marquee.rect.width} height={marquee.rect.height} /> : null}
      <StaffLines y={TREBLE_Y} />
      <StaffLines y={BASS_Y} />
      <line className="system-left" x1={opening.openingBarlineX} x2={opening.openingBarlineX} y1={opening.top} y2={opening.bottom} />
      <PaletteDropPreview preview={palettePreview} />
      {system.map(({ measure, measureIndex, x0, x1, width, notationX0, notationWidth, layout, beams, tuplets, beatGuides, health, tieSlurs, lineObjects, directionPlacements, clefChanges }, i) => {
        const layout1 = layout?.[1] || [];
        const layout2 = layout?.[2] || [];
        return (
          <g key={measure.id || measureIndex} className={`measure-cell ${selected.measureIndex === measureIndex ? "active" : ""}`}>
            <rect className="measure-hit" x={x0} y="5" width={width} height={SVG_H - 10} data-notation-x0={notationX0} data-notation-width={notationWidth} />
            <MeasureOverlay measureCell={{ x0, width, beatGuides, health, measureIndex }} selected={selected} />
            <line className="barline" x1={x0} x2={x0} y1={TREBLE_Y - 8} y2={BASS_Y + LINE_GAP * 4 + 8} />
            {i === system.length - 1 ? <line className="barline" x1={x1} x2={x1} y1={TREBLE_Y - 8} y2={BASS_Y + LINE_GAP * 4 + 8} /> : null}
            <text className="measure-number" x={x0 + 8} y="17">{measureIndex + 1}</text>
            <ScoreStructureMeasureMarks measure={measure} x0={x0} x1={x1} trebleY={TREBLE_Y} bassY={BASS_Y} isFirstInSystem={i === 0} />
            {measure?.structure?.systemBreak ? <text className="structure-text layout-break" x={x1 - 16} y="30">↵</text> : null}
            {measure?.structure?.pageBreak ? <text className="structure-text layout-break" x={x1 - 16} y="43">⤓</text> : null}
            {measure?.structure?.multiMeasureRest ? <g className="multi-measure-rest-v142"><line x1={x0 + 38} x2={x1 - 38} y1={TREBLE_Y + LINE_GAP * 2} y2={TREBLE_Y + LINE_GAP * 2} /><text x={(x0 + x1) / 2} y={TREBLE_Y - 4} textAnchor="middle">{measure.structure.multiMeasureRestCount || 4}</text></g> : null}
            {measure?.structure?.endingStart ? <g className="ending-bracket-v142"><path d={`M ${x0 + 8} ${TREBLE_Y - 28} L ${x1 - 10} ${TREBLE_Y - 28} M ${x0 + 8} ${TREBLE_Y - 28} L ${x0 + 8} ${TREBLE_Y - 14}`} /><text x={x0 + 14} y={TREBLE_Y - 31}>{measure.structure.endingNumber || "1"}.</text></g> : null}
            {measure?.structure?.staffSpacer ? <text className="structure-text layout-break staff-spacer-v142" x={x0 + width / 2} y={BASS_Y + LINE_GAP * 4 + 28} textAnchor="middle">⇅</text> : null}
            <DirectionMarks measure={measure} x0={x0} width={width} directionPlacements={directionPlacements || []} />
            <LineObjectLayer lineObjects={lineObjects || []} />
            {(beams?.[1] || []).map((group, bi) => <BeamGroup key={`b1-${bi}`} group={group} />)}
            {(beams?.[2] || []).map((group, bi) => <BeamGroup key={`b2-${bi}`} group={group} />)}
            {(tuplets?.[1] || []).map((group, ti) => <TupletBracket key={`t1-${ti}`} group={group} />)}
            {(tuplets?.[2] || []).map((group, ti) => <TupletBracket key={`t2-${ti}`} group={group} />)}
            {/* v134: Ties and Slurs - fixed to use per-measure tieSlurs, not system-level */}
            {(tieSlurs?.[1] || []).map((path, ti) => (
              <path
                key={`tie1-${ti}`}
                d={path.d}
                className={`composer-${path.type}`}
                fill="none"
                strokeWidth={path.type === 'tie' ? '1.4' : '1.8'}
                stroke="#050b14"
                vectorEffect="non-scaling-stroke"
                data-cross={path.crossMeasure ? "true" : undefined}
              />
            ))}
            {(tieSlurs?.[2] || []).map((path, ti) => (
              <path
                key={`tie2-${ti}`}
                d={path.d}
                className={`composer-${path.type}`}
                fill="none"
                strokeWidth={path.type === 'tie' ? '1.4' : '1.8'}
                stroke="#050b14"
                vectorEffect="non-scaling-stroke"
                data-cross={path.crossMeasure ? "true" : undefined}
              />
            ))}
            {/* v134: Clef changes within measure - Staff 1 (treble) */}
            {(clefChanges?.[1] || []).map((change, ci) => (
              <text
                key={`clef-change-1-${ci}`}
                x={change.x - 10}
                y={TREBLE_Y + 22}
                className="clef clef-change"
                fontSize="16"
                fill="#050b14"
              >
                {clefSymbol(change.clef).glyph}
              </text>
            ))}
            {/* v134: Clef changes within measure - Staff 2 (bass) */}
            {(clefChanges?.[2] || []).map((change, ci) => (
              <text
                key={`clef-change-2-${ci}`}
                x={change.x - 10}
                y={BASS_Y + 22}
                className="clef clef-change"
                fontSize="16"
                fill="#050b14"
              >
                {clefSymbol(change.clef).glyph}
              </text>
            ))}
            <TrueNoteInputCaretMark caret={noteInputCaret} measureIndex={measureIndex} x0={x0} width={width} />
            {layout1.length ? layout1.map((it) => <NotationEvent key={`s1-${it.ev.id || it.index}`} item={{ ...it, beamed: (beams?.[1] || []).some((g) => g.items.includes(it)) }} staff={1} selected={selected.measureIndex === measureIndex && selected.staff === 1 && selected.eventIndex === it.index} multiSelected={selectionContainsEvent(multiSelection, measureIndex, 1, it.index, it.ev?.id)} onSelect={(e) => onMultiEventSelect?.(e, { kind: "event", measureIndex, staff: 1, eventIndex: it.index, id: it.ev?.id, bbox: it.bbox }) || onSelectEvent(measureIndex, 1, it.index, buildSelectionFromNotationEvent({ measureIndex, staff: 1, eventIndex: it.index, id: it.ev?.id }))} onPitchDrag={(phase, e, item) => handlePitchDrag(phase, e, item, measureIndex, 1)} />) : (shouldShowEmptyHint(measureIndex, selected, CLEAN_STAFF_POLICY) ? <text className="empty-label clean-empty-hint-v148" x={x0 + 24} y={TREBLE_Y + 20}>Nhập</text> : null)}
            {layout2.length ? layout2.map((it) => <NotationEvent key={`s2-${it.ev.id || it.index}`} item={{ ...it, beamed: (beams?.[2] || []).some((g) => g.items.includes(it)) }} staff={2} selected={selected.measureIndex === measureIndex && selected.staff === 2 && selected.eventIndex === it.index} multiSelected={selectionContainsEvent(multiSelection, measureIndex, 2, it.index, it.ev?.id)} onSelect={(e) => onMultiEventSelect?.(e, { kind: "event", measureIndex, staff: 2, eventIndex: it.index, id: it.ev?.id, bbox: it.bbox }) || onSelectEvent(measureIndex, 2, it.index, buildSelectionFromNotationEvent({ measureIndex, staff: 2, eventIndex: it.index, id: it.ev?.id }))} onPitchDrag={(phase, e, item) => handlePitchDrag(phase, e, item, measureIndex, 2)} />) : (shouldShowEmptyHint(measureIndex, selected, CLEAN_STAFF_POLICY) ? <text className="empty-label clean-empty-hint-v148" x={x0 + 24} y={BASS_Y + 20}>Nhập</text> : null)}
          </g>
        );
      })}
      {pitchDrag ? <text className="pitch-drag-label" x={STAFF_RIGHT - 10} y="18" textAnchor="end">{midiToLabel(pitchDrag.midi)}</text> : null}
    </svg>
  );
}

export default function ComposerVisualEditor({
  state,
  selection,
  onSelectionChange,
  onCommit,
  clipboard,
  onClipboardChange,
  onAddNote,
  onAddRest,
  onApplyNotation,
  onStatus,
  onDirectStaffEntry,
  onPaletteDrop,
  onSetPitch,
  activePaletteTool,
  directStaffEntry = true
}) {
  const [dragging, setDragging] = useState(false);
  const [palettePreview, setPalettePreview] = useState(null);
  const [multiSelection, setMultiSelection] = useState(() => normalizeMultiSelection());
  const [marquee, setMarquee] = useState(null);
  const [commandHistory, setCommandHistory] = useState(() => normalizeCommandHistory());
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [noteInputDuration, setNoteInputDuration] = useState("quarter");
  const selectedEvent = useMemo(() => selectedComposerEvent(state, selection), [state, selection]);
  const commandPalette = useMemo(() => buildCommandPaletteModel(state, selection, clipboard, commandHistory), [state, selection, clipboard, commandHistory]);
  const historyStatus = useMemo(() => commandHistoryStatus(commandHistory), [commandHistory]);
  const scoreLayout = useMemo(() => buildScoreLayout(state), [state]);
  const systems = scoreLayout.systems || [];
  const noteInputCaret = useMemo(() => buildTrueNoteInputCaret(state, { ...selection, durationId: noteInputDuration }, selectedEvent, { afterSelected: false, durationId: noteInputDuration }), [state, selection, selectedEvent, noteInputDuration]);
  const debugSnapshot = useMemo(() => buildInteractionDebugSnapshot({ state, activeTool: activePaletteTool, palettePreview, selection, caret: noteInputCaret }), [state, activePaletteTool, palettePreview, selection, noteInputCaret]);
  const debugEnabled = typeof window !== "undefined" && window.localStorage?.getItem?.("PIANO_INTERACTION_QA") === "1";

  function setSelection(patch) { onSelectionChange?.({ ...selection, ...patch }); }
  function commit(next, msg, nextSelection = null) {
    if (next && next.state) {
      onCommit?.(next.state);
      if (next.selection) onSelectionChange?.(next.selection);
    } else {
      onCommit?.(next);
      if (nextSelection) onSelectionChange?.(nextSelection);
    }
    if (msg) onStatus?.(msg);
  }
  function onSelectMeasure(measureIndex, staff) { setMultiSelection(normalizeMultiSelection()); setSelection({ type: "measure", measureIndex, staff, eventIndex: null }); }
  function onSelectEvent(measureIndex, staff, eventIndex, objectSelection = null) { setMultiSelection(normalizeMultiSelection({ items: [{ kind: "event", measureIndex, staff, eventIndex, id: objectSelection?.id }] })); setSelection(objectSelection || { type: "event", measureIndex, staff, eventIndex }); }

  function onMultiEventSelect(e, item) {
    const additive = Boolean(e?.shiftKey || e?.ctrlKey || e?.metaKey);
    if (additive) {
      setMultiSelection((old) => toggleMultiSelectionItem(old, item));
    } else {
      setMultiSelection(normalizeMultiSelection({ items: [item], anchor: item }));
    }
    onSelectionChange?.(buildSelectionFromNotationEvent({ measureIndex: item.measureIndex, staff: item.staff, eventIndex: item.eventIndex, id: item.id }));
    return true;
  }

  function onMarqueeSelect(picked, options = {}) {
    const clean = normalizeMultiSelection(picked);
    if (options.additive) {
      setMultiSelection((old) => normalizeMultiSelection({ items: [...(old?.items || []), ...(clean.items || [])], anchor: clean.anchor || old?.anchor }));
    } else {
      setMultiSelection(clean);
    }
    const anchor = clean.anchor || clean.items?.[0];
    if (anchor) {
      onSelectionChange?.(buildSelectionFromNotationEvent({ measureIndex: anchor.measureIndex, staff: anchor.staff, eventIndex: anchor.eventIndex, id: anchor.id }));
      onStatus?.(multiSelectionSummary(state, clean));
    } else {
      onStatus?.("Marquee v157: không chạm nốt/nghỉ nào");
    }
  }

  function applyMultiCommand(action, params = {}, label = "Multi-select edit") {
    const commandMap = {
      delete: EDIT_COMMANDS_V166.DELETE_TO_REST,
      transpose: EDIT_COMMANDS_V166.TRANSPOSE,
      duration: EDIT_COMMANDS_V166.DURATION,
      "toggle-rest-note": EDIT_COMMANDS_V166.TOGGLE_REST,
      staff: EDIT_COMMANDS_V166.MOVE_STAFF
    };
    const res = applySelectionEditCommand({
      state,
      selection: multiSelection,
      command: commandMap[action] || action,
      params
    });
    if (!res.applied) {
      onStatus?.(selectionEditCommandSummary(res));
      return false;
    }
    onCommit?.(res.state);
    setMultiSelection(res.selection);
    if (res.selection?.anchor) onSelectionChange?.(res.selection.anchor);
    onStatus?.(`${label}: ${res.changed} đối tượng · ${SELECTION_EDIT_COMMAND_VERSION}`);
    return true;
  }

  function selectRelativeEvent(delta = 1) {
    const events = state?.measures?.[selection.measureIndex]?.events?.[selection.staff] || [];
    if (!events.length) return;
    const current = selection.eventIndex == null ? (delta > 0 ? -1 : events.length) : selection.eventIndex;
    const nextIndex = Math.max(0, Math.min(events.length - 1, current + delta));
    onSelectionChange?.({ ...selection, eventIndex: nextIndex });
    onStatus?.(`Chọn nốt ${nextIndex + 1}/${events.length}`);
  }

  function insertNoteByLetter(letter, chordMode = false) {
    const currentMidi = selectedEvent?.pitches?.[0] || NOTE_KEY_TO_MIDI[String(letter).toUpperCase()] || (selection.staff === 2 ? 48 : 60);
    const midi = nearestStaffPitchForLetter(letter, selection.staff, currentMidi);
    const cursor = {
      measureIndex: selection.measureIndex,
      staff: selection.staff,
      eventIndex: selection.eventIndex == null ? null : selection.eventIndex,
      pitch: midi,
      durationId: noteInputDuration || selectedEvent?.durationId || "quarter"
    };
    const intent = resolveNoteInputIntent(state, { cursor, pitch: midi, durationId: cursor.durationId, source: "keyboard-letter" });
    onStatus?.(describeNoteInputIntent(intent));
    onDirectStaffEntry?.({
      measureIndex: intent.measureIndex,
      staff: intent.staff,
      pitch: intent.pitch,
      eventIndex: intent.eventIndex == null ? null : intent.eventIndex + 1,
      insertIndex: intent.insertIndex,
      tick: intent.tick,
      inputCursor: cursor,
      inputIntent: intent,
      chordMode,
      pitchInfo: { midi: intent.pitch, label: midiToLabel(intent.pitch) }
    });
  }

  function handleCommand(command) {
    if (multiSelection?.items?.length > 1) {
      if (command === "note.delete") return applyMultiCommand("delete", {}, "Đã xóa multi-select");
      if (command === "note.transpose.up") return applyMultiCommand("transpose", { steps: 1 }, "Tăng nửa cung multi-select");
      if (command === "note.transpose.down") return applyMultiCommand("transpose", { steps: -1 }, "Giảm nửa cung multi-select");
      if (command === "note.octave.up") return applyMultiCommand("transpose", { steps: 12 }, "Tăng quãng 8 multi-select");
      if (command === "note.octave.down") return applyMultiCommand("transpose", { steps: -12 }, "Giảm quãng 8 multi-select");
      if (command === "note.toggleRest") return applyMultiCommand("toggle-rest-note", {}, "Toggle note/rest multi-select");
    }
    if (runCommandAction(command, "toolbar")) return;
    if (command === "note.delete") {
      const result = deleteSelectionToRest(state, selection);
      if (result.ok) {
        commit(result.state, `Đã xóa nốt → nghỉ (${TRUE_NOTE_INPUT_WORKFLOW_PRO_VERSION})`, result.selection);
        return;
      }
      const nextIndex = Math.max(0, Number(selection.eventIndex || 0) - 1);
      commit(deleteSelectedComposerEvent(state, selection), "Đã xóa nốt chọn", { ...selection, eventIndex: nextIndex });
      return;
    }
    if (command === "note.transpose.up") return commit(transposeSelectedComposerEvent(state, selection, 1), "Tăng nửa cung");
    if (command === "note.transpose.down") return commit(transposeSelectedComposerEvent(state, selection, -1), "Giảm nửa cung");
    if (command === "note.octave.up") return commit(transposeSelectedComposerEvent(state, selection, 12), "Tăng quãng 8");
    if (command === "note.octave.down") return commit(transposeSelectedComposerEvent(state, selection, -12), "Giảm quãng 8");
    if (command === "measure.copy") { onClipboardChange?.(copyMeasurePayload(state, selection.measureIndex)); onStatus?.(`Đã copy ô ${selection.measureIndex + 1}`); return; }
    if (command === "measure.paste") return commit(pasteMeasurePayload(state, selection.measureIndex, clipboard), "Đã paste ô nhịp");
    if (command === "measure.duplicate") return commit(duplicateMeasure(state, selection.measureIndex), "Đã duplicate ô nhịp");
    if (command === "measure.clear") return commit(clearMeasure(state, selection.measureIndex), "Đã clear ô nhịp", { ...selection, eventIndex: null });
    if (command === "measure.insertBefore") return commit(insertMeasureAt(state, selection.measureIndex), "Đã chèn ô trước");
    if (command === "measure.insertAfter") return commit(insertMeasureAt(state, selection.measureIndex + 1), "Đã chèn ô sau");
    if (command === "measure.delete") return commit(deleteMeasureAt(state, selection.measureIndex), "Đã xóa ô nhịp");
    if (command === "note.move.left") return commit(moveSelectedComposerEvent(state, selection, -1), "Dịch nốt trái");
    if (command === "note.move.right") return commit(moveSelectedComposerEvent(state, selection, 1), "Dịch nốt phải");
    if (command === "select.prev") return selectRelativeEvent(-1);
    if (command === "select.next") return selectRelativeEvent(1);
    if (command === "insert.rest") return onAddRest?.();
  }

  function handleComposerKeyDown(e) {
    const target = e.target;
    const tag = String(target?.tagName || "").toLowerCase();
    if (tag === "input" || tag === "select" || tag === "textarea" || target?.isContentEditable) return;

    const key = e.key;
    const mappedCommand = buildKeyboardCommand(e);
    if (mappedCommand) {
      e.preventDefault();
      return runCommandAction(mappedCommand, "keyboard");
    }
    if (e.ctrlKey || e.metaKey) return;
    const noteEntryAction = classifyKeyboardNoteEntryEvent(e);
    if (noteEntryAction) {
      e.preventDefault();
      const session = createKeyboardCaretSession(state, selection, { durationId: noteInputDuration, pitch: selectedEvent?.pitches?.[0] });
      const result = applyKeyboardNoteEntryAction(state, session, noteEntryAction);
      if (noteEntryAction.type === "set-duration") {
        setNoteInputDuration(result.session.durationId);
        onStatus?.(result.status);
        return;
      }
      if (result?.state && result.ok !== false) {
        onCommit?.(result.state);
        if (result.selection) onSelectionChange?.(result.selection);
        if (result.session?.durationId) setNoteInputDuration(result.session.durationId);
        onStatus?.(result.status || `Keyboard caret ${TRUE_NOTE_ENTRY_KEYBOARD_WORKFLOW_VERSION}`);
        return;
      }
      if (result?.session) {
        onSelectionChange?.({ ...selection, measureIndex: result.session.cursor.measureIndex, staff: result.session.cursor.staff, eventIndex: result.session.cursor.eventIndex });
        setNoteInputDuration(result.session.durationId);
        onStatus?.(result.status);
        return;
      }
    }
    if (key === "Delete" || key === "Backspace") { e.preventDefault(); return handleCommand("note.delete"); }
    if (key === "ArrowLeft") { e.preventDefault(); return e.shiftKey ? handleCommand("note.move.left") : handleCommand("select.prev"); }
    if (key === "ArrowRight") { e.preventDefault(); return e.shiftKey ? handleCommand("note.move.right") : handleCommand("select.next"); }
    if (key === "ArrowUp") { e.preventDefault(); return handleCommand(e.shiftKey ? "note.octave.up" : "note.transpose.up"); }
    if (key === "ArrowDown") { e.preventDefault(); return handleCommand(e.shiftKey ? "note.octave.down" : "note.transpose.down"); }
    if (KEY_DURATION_MAP[key]) { e.preventDefault(); return changeDuration(KEY_DURATION_MAP[key]); }
    if (String(key).toLowerCase() === "r") { e.preventDefault(); onStatus?.("Nhập nghỉ theo con trỏ hiện tại"); return onAddRest?.(); }
    if (/^[a-gA-G]$/.test(key)) { e.preventDefault(); return insertNoteByLetter(key, e.shiftKey); }
  }
  function changeDuration(durationId) {
    setNoteInputDuration(durationId);
    if (multiSelection?.items?.length > 1) {
      return applyMultiCommand("duration", { durationId }, `Đổi trường độ multi-select: ${durationId}`);
    }
    if (!selectedEvent) {
      onStatus?.(`Chọn trường độ nhập nốt: ${durationId}`);
      return;
    }
    commit(changeSelectedDuration(state, selection, durationId), `Đổi trường độ: ${durationId}`);
  }

  function setDraggedPitch(nextSelection, midi) {
    const targetSelection = nextSelection || selection;
    commit(setSelectedComposerEventPrimaryPitch(state, targetSelection, midi), `Kéo nốt đổi cao độ: ${midiToLabel(midi)}`);
    onSelectionChange?.(targetSelection);
  }

  return (
    <div className="composer-v47-shell composer-v107-shell composer-v118-wysiwyg" tabIndex={0} onKeyDown={handleComposerKeyDown}>
      <ComposerInteractionDebugOverlay enabled={debugEnabled} snapshot={debugSnapshot} />
      <div className="composer-v47-head composer-v107-head">
        <div>
          <b>{SCORE_STUDIO_LABEL}</b>
          <span>Rhythmic Measure Layout: spacing theo tick/beat/duration, minimum gap, beat anchor và compression để ô nhịp hiển thị cân đối hơn.</span>
        </div>
        <em>{activePaletteTool ? `Tool: ${activePaletteTool.label || activePaletteTool.value || activePaletteTool.type}` : `${selection.measureIndex + 1} · ${selection.staff === 2 ? "tay trái" : "tay phải"} · ${directStaffEntry ? "Direct entry bật" : "Direct entry tắt"}`}</em>
      </div>
      <div className="composer-v114-engine-status">Engine: {COMPOSER_ENGRAVING_ENGINE_VERSION} · Module: {COMPOSER_MODULE_VERSION} · Renderer: {COMPOSER_SMUFL_RENDERER_VERSION} · Duration: {COMPOSER_DURATION_RENDERING_VERSION} · Palette/Preview/Placement active · Selection/Edit: {SELECTION_EDIT_COMMAND_VERSION} · Large score + export + QA integrated · StaffGeometry: {COMPOSER_STAFF_INTERACTION_GEOMETRY_VERSION} · PageStaff: {COMPOSER_MUSESCORE_PAGE_STAFF_LAYOUT_VERSION} · Keyboard: {TRUE_NOTE_ENTRY_KEYBOARD_WORKFLOW_VERSION} · Debug: {INTERACTION_DEBUG_OVERLAY_VERSION}</div>

      <div className="composer-v107-page composer-v178-white-page">
        {systems.map((system, i) => (
          <SystemSvg
            key={`system-${i}`}
            state={state}
            systemLayout={system}
            selected={selection}
            selectedEvent={selectedEvent}
            onSelectMeasure={onSelectMeasure}
            onSelectEvent={onSelectEvent}
            onDirectStaffEntry={onDirectStaffEntry}
            onPaletteDrop={onPaletteDrop}
            onSetPitch={setDraggedPitch}
            onStatus={onStatus}
            activePaletteTool={activePaletteTool}
            directStaffEntry={directStaffEntry}
            palettePreview={palettePreview}
            setPalettePreview={setPalettePreview}
            multiSelection={multiSelection}
            onMultiEventSelect={onMultiEventSelect}
            onMarqueeSelect={onMarqueeSelect}
            marquee={marquee}
            setMarquee={setMarquee}
            noteInputCaret={noteInputCaret}
            dragging={dragging}
            setDragging={setDragging}
          />
        ))}
      </div>

      <div className="composer-v47-actions">
        <button className="premium-important-btn" onClick={() => onAddNote?.()}>+ Nốt theo menu</button>
        <button onClick={() => onAddRest?.()}>+ Nghỉ tại vị trí chọn</button>
        <button onClick={() => onApplyNotation?.()} disabled={!selectedEvent}>Áp dụng ký hiệu</button>
        <button onClick={() => runCommandAction(COMMAND_HISTORY_ACTIONS.UNDO, "toolbar")} disabled={!historyStatus.canUndo}>Undo</button>
        <button onClick={() => runCommandAction(COMMAND_HISTORY_ACTIONS.REDO, "toolbar")} disabled={!historyStatus.canRedo}>Redo</button>
        <button className="premium-important-btn" onClick={() => runCommandAction(COMMAND_HISTORY_ACTIONS.OPEN_PALETTE, "toolbar")}>Command Palette</button>
        <button onClick={() => handleCommand("note.delete")} disabled={!selectedEvent && !(multiSelection?.items?.length)}>Xóa nốt chọn</button>
        <button onClick={() => handleCommand("note.toggleRest")} disabled={!selectedEvent && !(multiSelection?.items?.length)}>Toggle note/rest</button>
        <button onClick={() => setMultiSelection(normalizeMultiSelection())} disabled={!multiSelection?.items?.length}>Clear multi</button>
        <button onClick={() => handleCommand("note.move.left")} disabled={!selectedEvent}>←</button>
        <button onClick={() => handleCommand("note.move.right")} disabled={!selectedEvent}>→</button>
      </div>

      {commandPaletteOpen ? (
        <div className="composer-v154-command-palette">
          <b>Command Palette v154</b>
          <span>Undo: {historyStatus.undoCount} · Redo: {historyStatus.redoCount}</span>
          <div className="composer-v154-command-grid">
            {commandPalette.items.map((item) => (
              <button key={item.action} disabled={item.enabled === false} onClick={() => runCommandAction(item.action, "command-palette")}>
                <span>{item.label || item.action}</span>
                {item.shortcut ? <em>{item.shortcut}</em> : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="composer-v47-inspector">
        <b>Inspector</b>
        <span>{multiSelection?.items?.length > 1 ? multiSelectionSummary(state, multiSelection) : (describeSelection(state, selection) || "Chọn nốt/nghỉ để sửa cao độ, trường độ, ký hiệu.")}</span>
        {selectedEvent ? (
          <div className="composer-v47-inspector-grid">
            <label>Đổi trường độ<select value={selectedEvent.durationId || "quarter"} onChange={(e) => changeDuration(e.target.value)}>{DURATION_OPTIONS.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select></label>
            <button onClick={() => handleCommand("note.transpose.down")}>− nửa cung</button>
            <button onClick={() => handleCommand("note.transpose.up")}>+ nửa cung</button>
            <button onClick={() => handleCommand("note.octave.down")}>− 8ve</button>
            <button onClick={() => handleCommand("note.octave.up")}>+ 8ve</button>
          </div>
        ) : null}
      </div>

      <div className="composer-v47-measure-tools">
        <b>Measure tools</b>
        <button onClick={() => handleCommand("measure.copy")}>Copy ô</button>
        <button onClick={() => handleCommand("measure.paste")} disabled={!clipboard}>Paste ô</button>
        <button onClick={() => handleCommand("measure.duplicate")}>Duplicate</button>
        <button onClick={() => handleCommand("measure.clear")}>Clear ô</button>
        <button onClick={() => handleCommand("measure.insertBefore")}>Insert trước</button>
        <button onClick={() => handleCommand("measure.insertAfter")}>Insert sau</button>
        <button onClick={() => handleCommand("measure.delete")}>Delete ô</button>
      </div>
    </div>
  );
}
