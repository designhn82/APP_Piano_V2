// src/composer/ComposerPaletteCommandEngine.js
// v143 — Clean Palette Recognition + Complete Apply
// Every palette tool is converted into a typed command before it mutates the score.
// This replaces scattered UI conditionals with a predictable MuseScore-like command layer.

import {
  applyNotationToLastEvent,
  cloneComposerState,
  midiToLabel,
  normalizeComposerState,
  getDuration
} from "./ComposerEngine.js";
import {
  durationTicksFor,
  composerDurationIdFor,
  fitDurationToRemaining,
  measureCapacityStatus,
  normalizeDurationId
} from "./ComposerDurationRenderingEngine.js";
import { resolveSymbolAnchor, describeAnchor } from "./ComposerSymbolAnchorEngine.js";
import {
  appendScoreModelLineObject,
  appendScoreModelPaletteDirection,
  insertScoreModelElement,
  patchScoreModelElementNotation,
  patchScoreModelMeasureStructure,
  scoreModelEditState
} from "./ComposerScoreRuntime.js";
import {
  lineNotationPatch,
  lineTypeFromPaletteTool,
  makeLineObject
} from "./ComposerLineEditingEngine.js";
import { canonicalPaletteTool, durationFromPaletteTool } from "./ComposerPaletteRecognitionEngine.js";
import { normalizeAccidentalId } from "./ComposerSymbolSystem.js";

export const COMPOSER_PALETTE_COMMAND_ENGINE_VERSION = 171;

export const PALETTE_COMMAND_TYPES = Object.freeze({
  INSERT_NOTE: "InsertNoteCommand",
  INSERT_REST: "InsertRestCommand",
  APPLY_CLEF: "ApplyClefCommand",
  APPLY_KEY_SIGNATURE: "ApplyKeySignatureCommand",
  APPLY_TIME_SIGNATURE: "ApplyTimeSignatureCommand",
  APPLY_BARLINE: "ApplyBarlineCommand",
  APPLY_REPEAT: "ApplyRepeatCommand",
  APPLY_ENDING: "ApplyEndingCommand",
  APPLY_DYNAMIC: "ApplyDynamicCommand",
  APPLY_ARTICULATION: "ApplyArticulationCommand",
  APPLY_ORNAMENT: "ApplyOrnamentCommand",
  APPLY_PEDAL: "ApplyPedalLineCommand",
  APPLY_TEMPO_TEXT: "ApplyTempoTextCommand",
  APPLY_EXPRESSION_TEXT: "ApplyExpressionTextCommand",
  APPLY_FINGERING: "ApplyFingeringCommand",
  APPLY_LYRIC: "ApplyLyricCommand",
  APPLY_ACCIDENTAL: "ApplyAccidentalCommand",
  APPLY_NOTEHEAD: "ApplyNoteheadCommand",
  APPLY_TIE: "ApplyTieCommand",
  APPLY_SLUR: "ApplySlurCommand",
  APPLY_HAIRPIN: "ApplyHairpinCommand",
  APPLY_LAYOUT_BREAK: "ApplyLayoutBreakCommand",
  APPLY_REHEARSAL: "ApplyRehearsalCommand",
  APPLY_GRACE_NOTE: "ApplyGraceNoteCommand",
  APPLY_CUE_NOTE: "ApplyCueNoteCommand",
  APPLY_SLASH_NOTE: "ApplySlashNoteCommand",
  APPLY_GHOST_NOTE: "ApplyGhostNoteCommand",
  APPLY_MULTI_MEASURE_REST: "ApplyMultiMeasureRestCommand",
  APPLY_HIDDEN_REST: "ApplyHiddenRestCommand",
  APPLY_DOTTED_REST: "ApplyDottedRestCommand",
  APPLY_TREMOLO: "ApplyTremoloCommand",
  APPLY_ARPEGGIO: "ApplyArpeggioCommand",
  APPLY_GLISSANDO: "ApplyGlissandoCommand",
  APPLY_OTTAVA: "ApplyOttavaCommand",
  APPLY_TRILL_LINE: "ApplyTrillLineCommand",
  APPLY_VOLTA_LINE: "ApplyVoltaLineCommand",
  APPLY_GENERIC_LINE: "ApplyGenericLineCommand",
  UNKNOWN: "UnknownPaletteCommand"
});

function safeIndex(value, min, max, fallback = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

export function patchStructure(state = {}, measureIndex = 0, patch = {}) {
  const next = scoreModelEditState(
    state,
    (model) => patchScoreModelMeasureStructure(model, measureIndex, patch),
    { operation: "PatchMeasureStructure", measureIndex, patchKeys: Object.keys(patch || {}) }
  );
  return normalizeComposerState(next);
}

export function appendPaletteDirection(state = {}, anchor = {}, tool = {}, extra = {}) {
  const next = scoreModelEditState(
    state,
    (model) => appendScoreModelPaletteDirection(model, anchor, tool, extra),
    { operation: "AppendPaletteDirection", toolType: tool?.type, measureIndex: anchor?.measureIndex }
  );
  return normalizeComposerState(next);
}

export function patchEventNotation(state = {}, anchor = {}, notationPatch = {}) {
  const next = scoreModelEditState(
    state,
    (model) => patchScoreModelElementNotation(model, anchor, notationPatch),
    { operation: "PatchElementNotation", notationKeys: Object.keys(notationPatch || {}), measureIndex: anchor?.measureIndex }
  );
  const applied = next.__scoreModelEditResult?.applied;
  if (applied === false) {
    const withLast = applyNotationToLastEvent(state, { measureIndex: anchor.measureIndex, staff: anchor.staff, notation: notationPatch });
    const list = withLast?.measures?.[anchor.measureIndex]?.events?.[Number(anchor.staff) === 2 ? 2 : 1] || [];
    const hasPatchedLast = list.some((ev) => !ev?.rest && Object.keys(notationPatch || {}).some((key) => ev?.notation?.[key] !== undefined));
    if (hasPatchedLast) return normalizeComposerState(withLast);

    // v142: Complete palette usability. If the user drops an event-attached symbol on an empty
    // staff area, create a real anchor note and attach the symbol instead of silently doing nothing.
    const created = scoreModelEditState(
      state,
      (model) => insertScoreModelElement(model, {
        measureIndex: anchor.measureIndex,
        staff: anchor.staff || 1,
        voice: anchor.voice || 1,
        pitch: Number.isFinite(anchor.pitch) ? anchor.pitch : (Number(anchor.staff) === 2 ? 48 : 60),
        durationId: "quarter",
        rest: false,
        notation: { ...(notationPatch || {}) },
        insertIndex: anchor.insertIndex
      }),
      { operation: "CreateAnchorNoteForPaletteSymbol", notationKeys: Object.keys(notationPatch || {}), measureIndex: anchor?.measureIndex }
    );
    return normalizeComposerState(created);
  }
  return normalizeComposerState(next);
}

export function paletteToolToCommandType(tool = {}) {
  const canonical = canonicalPaletteTool(tool) || tool;
  switch (canonical.type) {
    case "note": return PALETTE_COMMAND_TYPES.INSERT_NOTE;
    case "rest": return PALETTE_COMMAND_TYPES.INSERT_REST;
    case "graceNote": return PALETTE_COMMAND_TYPES.APPLY_GRACE_NOTE;
    case "cueNote": return PALETTE_COMMAND_TYPES.APPLY_CUE_NOTE;
    case "slashNote": return PALETTE_COMMAND_TYPES.APPLY_SLASH_NOTE;
    case "ghostNote": return PALETTE_COMMAND_TYPES.APPLY_GHOST_NOTE;
    case "multiMeasureRest": return PALETTE_COMMAND_TYPES.APPLY_MULTI_MEASURE_REST;
    case "hiddenRest": return PALETTE_COMMAND_TYPES.APPLY_HIDDEN_REST;
    case "dottedRest": return PALETTE_COMMAND_TYPES.APPLY_DOTTED_REST;
    case "clef": return PALETTE_COMMAND_TYPES.APPLY_CLEF;
    case "key": return PALETTE_COMMAND_TYPES.APPLY_KEY_SIGNATURE;
    case "time": return PALETTE_COMMAND_TYPES.APPLY_TIME_SIGNATURE;
    case "barline": return PALETTE_COMMAND_TYPES.APPLY_BARLINE;
    case "repeat": return PALETTE_COMMAND_TYPES.APPLY_REPEAT;
    case "ending": return PALETTE_COMMAND_TYPES.APPLY_ENDING;
    case "dynamic": return PALETTE_COMMAND_TYPES.APPLY_DYNAMIC;
    case "articulation": return PALETTE_COMMAND_TYPES.APPLY_ARTICULATION;
    case "ornament": return PALETTE_COMMAND_TYPES.APPLY_ORNAMENT;
    case "tremolo": return PALETTE_COMMAND_TYPES.APPLY_TREMOLO;
    case "arpeggio": return PALETTE_COMMAND_TYPES.APPLY_ARPEGGIO;
    case "glissando": return PALETTE_COMMAND_TYPES.APPLY_GLISSANDO;
    case "pedal": return PALETTE_COMMAND_TYPES.APPLY_PEDAL;
    case "tempo":
    case "tempoText": return PALETTE_COMMAND_TYPES.APPLY_TEMPO_TEXT;
    case "expression": return PALETTE_COMMAND_TYPES.APPLY_EXPRESSION_TEXT;
    case "fingering": return PALETTE_COMMAND_TYPES.APPLY_FINGERING;
    case "lyric": return PALETTE_COMMAND_TYPES.APPLY_LYRIC;
    case "accidental": return PALETTE_COMMAND_TYPES.APPLY_ACCIDENTAL;
    case "notehead": return PALETTE_COMMAND_TYPES.APPLY_NOTEHEAD;
    case "tie": return PALETTE_COMMAND_TYPES.APPLY_TIE;
    case "slur": return PALETTE_COMMAND_TYPES.APPLY_SLUR;
    case "hairpin-crescendo":
    case "hairpin-diminuendo": return PALETTE_COMMAND_TYPES.APPLY_HAIRPIN;
    case "pedal-line": return PALETTE_COMMAND_TYPES.APPLY_PEDAL;
    case "ottava-8va":
    case "ottava-8vb": return PALETTE_COMMAND_TYPES.APPLY_OTTAVA;
    case "trill-line": return PALETTE_COMMAND_TYPES.APPLY_TRILL_LINE;
    case "glissando-line": return PALETTE_COMMAND_TYPES.APPLY_GLISSANDO;
    case "volta-1": return PALETTE_COMMAND_TYPES.APPLY_VOLTA_LINE;
    case "line": return PALETTE_COMMAND_TYPES.APPLY_GENERIC_LINE;
    case "layoutBreak": return PALETTE_COMMAND_TYPES.APPLY_LAYOUT_BREAK;
    case "rehearsal": return PALETTE_COMMAND_TYPES.APPLY_REHEARSAL;
    default: return PALETTE_COMMAND_TYPES.UNKNOWN;
  }
}

export function paletteToolToMeasurePatch(tool = {}, targetStaff = 1) {
  if (!tool) return null;
  if (tool.type === "key") return { keyFifths: Number(tool.value || 0) };
  if (tool.type === "time") return { timeSignature: String(tool.value || "4/4") };
  if (tool.type === "clef") return targetStaff === 2 ? { clef2: String(tool.value || "F4") } : { clef1: String(tool.value || "G2") };
  if (tool.type === "barline") return { barStyle: String(tool.value || "regular") };
  if (tool.type === "ending") return { endingStart: true, endingNumber: String(tool.value || "1") };
  if (tool.type === "repeat") {
    const value = String(tool.value || "");
    if (value === "repeatStart") return { repeatStart: true };
    if (value === "repeatEnd") return { repeatEnd: true, repeatTimes: 2 };
    if (value === "repeatStartEnd") return { repeatStart: true, repeatEnd: true, repeatTimes: 2 };
    if (value === "dacapo") return { dacapo: true };
    if (value === "dalsegno") return { dalsegno: true };
    if (value === "segno") return { segno: true };
    if (value === "coda") return { coda: true };
    if (value === "toCoda") return { toCoda: true };
    if (value === "fine") return { fine: true };
  }
  if (tool.type === "layoutBreak") {
    if (tool.value === "systemBreak") return { systemBreak: true };
    if (tool.value === "pageBreak") return { pageBreak: true };
    if (tool.value === "sectionBreak") return { sectionBreak: true };
    if (tool.value === "spacer") return { spacer: true };
    if (tool.value === "frame") return { textFrame: true };
    if (tool.value === "vframe") return { vframe: true };
    if (tool.value === "hframe") return { hframe: true };
    if (tool.value === "staffSpacer") return { staffSpacer: true };
  }
  if (tool.type === "rehearsal") return { rehearsalMark: tool.symbol || tool.value || "A" };
  if (tool.type === "multiMeasureRest") return { multiMeasureRest: true, multiMeasureRestCount: Number(tool.count || 4) };
  return null;
}

function tempoPatch(tool = {}) {
  const text = tool.symbol || tool.label || tool.value || "𝅘𝅥 = 90";
  const match = String(tool.value || tool.symbol || tool.label || "").match(/(\d{2,3})/);
  return { tempoText: text, tempoBpm: match ? Number(match[1]) : undefined };
}

function commandRequiresEvent(commandType) {
  return [
    PALETTE_COMMAND_TYPES.APPLY_ARTICULATION,
    PALETTE_COMMAND_TYPES.APPLY_ORNAMENT,
    PALETTE_COMMAND_TYPES.APPLY_FINGERING,
    PALETTE_COMMAND_TYPES.APPLY_LYRIC,
    PALETTE_COMMAND_TYPES.APPLY_ACCIDENTAL,
    PALETTE_COMMAND_TYPES.APPLY_NOTEHEAD,
    PALETTE_COMMAND_TYPES.APPLY_TIE,
    PALETTE_COMMAND_TYPES.APPLY_SLUR,
    PALETTE_COMMAND_TYPES.APPLY_TREMOLO,
    PALETTE_COMMAND_TYPES.APPLY_ARPEGGIO
  ].includes(commandType);
}

export function buildPaletteCommand(tool = {}, anchor = {}) {
  const canonicalTool = canonicalPaletteTool(tool) || tool;
  const commandType = paletteToolToCommandType(canonicalTool);
  const label = canonicalTool.label || canonicalTool.value || canonicalTool.type;
  // v142: event-attached symbols are still allowed when dropped on a staff/measure.
  // The command will attach to the exact event when available, fall back to the last note,
  // or create an anchor note so the palette action visibly applies on the staff.
  const canApply = true;
  return {
    id: `palcmd-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    version: COMPOSER_PALETTE_COMMAND_ENGINE_VERSION,
    type: commandType,
    tool: canonicalTool,
    anchor,
    description: `${commandType}: ${label} → ${describeAnchor(anchor)}`,
    canApply,
    reason: canApply ? "OK" : "Cần thả trực tiếp lên nốt/chord hoặc chọn event trước",
    selectionAfter: { measureIndex: anchor.measureIndex, staff: anchor.staff, eventIndex: anchor.eventIndex }
  };
}

function commandResult(state, selection, status, applied = true, extra = {}) {
  return { state, selection, status, applied, ...extra };
}

export 
function applyLineObjectCommand(state, command, { type = null, value = "", placement = "auto", notationPatch = null, directionFallback = null } = {}) {
  const line = makeLineObject({
    type: type || lineTypeFromPaletteTool(command.tool),
    value: value || command.tool.value || command.tool.type,
    start: command.anchor,
    placement,
    metadata: { toolId: command.tool.id, commandType: command.type }
  });
  let next = state;
  if (Number.isInteger(command.anchor.eventIndex)) {
    next = patchEventNotation(state, command.anchor, notationPatch || lineNotationPatch(line));
  } else if (directionFallback) {
    next = appendPaletteDirection(state, command.anchor, command.tool, directionFallback);
  }
  const withLine = scoreModelEditState(
    next,
    (model) => appendScoreModelLineObject(model, line),
    { operation: "AppendLineObject", lineType: line.type, toolType: command.tool?.type }
  );
  return {
    state: normalizeComposerState(withLine),
    line,
    selection: { measureIndex: line.start.measureIndex, staff: line.start.staff, eventIndex: line.start.eventIndex }
  };
}



function measureRemainingForAnchor(state = {}, anchor = {}, staff = 1) {
  const measure = state?.measures?.[anchor.measureIndex || 0];
  const events = measure?.events?.[Number(staff) === 2 ? 2 : 1] || [];
  const ticks = measure?.structure?.timeSignature === "3/4" ? 2880 : measure?.structure?.timeSignature === "2/4" ? 1920 : 3840;
  const status = measureCapacityStatus(events, ticks);
  return { status, ticks, events };
}

function normalizeInsertDurationForCapacity(state = {}, anchor = {}, durationId = "quarter") {
  const preferred = normalizeDurationId(durationId);
  const { status } = measureRemainingForAnchor(state, anchor, anchor.staff || 1);
  if (!status.overflow && status.remainingTicks >= durationTicksFor(preferred)) {
    return { durationId: preferred, measureIndex: anchor.measureIndex || 0, overflowRerouted: false };
  }
  const fit = fitDurationToRemaining(preferred, status.remainingTicks);
  if (fit) return { durationId: fit, measureIndex: anchor.measureIndex || 0, overflowRerouted: false, durationFitted: fit !== preferred };
  // If the measure is full, insert into next measure when possible instead of creating an "over" mess.
  const nextMeasure = Math.min((state?.measures?.length || 1) - 1, (anchor.measureIndex || 0) + 1);
  return { durationId: preferred, measureIndex: nextMeasure, overflowRerouted: nextMeasure !== (anchor.measureIndex || 0) };
}

function insertSpecialNoteLike(state, command, notation = {}, durationFallback = "quarter", statusLabel = "note") {
  const { tool, anchor } = command;
  const dur = getDuration(durationFromPaletteTool({ ...tool, value: tool.value || durationFallback })).id;
  const next = scoreModelEditState(
    state,
    (model) => insertScoreModelElement(model, {
      measureIndex: anchor.measureIndex,
      staff: anchor.staff,
      voice: anchor.voice || 1,
      pitch: anchor.pitch,
      durationId: dur,
      rest: false,
      notation: { ...(notation || {}) },
      insertIndex: anchor.insertIndex
    }),
    { operation: `${statusLabel}Command`, toolId: tool.id, measureIndex: anchor.measureIndex }
  );
  const selection = next.__scoreModelEditResult?.selection || { measureIndex: anchor.measureIndex, staff: anchor.staff, eventIndex: 0 };
  return commandResult(normalizeComposerState(next), selection, `Đã nhập ${tool.label || statusLabel} ${midiToLabel(anchor.pitch)}`);
}

function insertSpecialRestLike(state, command, notation = {}, durationFallback = "quarter", statusLabel = "rest") {
  const { tool, anchor } = command;
  const dur = getDuration(durationFromPaletteTool({ ...tool, value: tool.value || durationFallback })).id;
  const next = scoreModelEditState(
    state,
    (model) => insertScoreModelElement(model, {
      measureIndex: anchor.measureIndex,
      staff: anchor.staff,
      voice: anchor.voice || 1,
      durationId: dur,
      rest: true,
      notation: { ...(notation || {}) },
      insertIndex: anchor.insertIndex
    }),
    { operation: `${statusLabel}Command`, toolId: tool.id, measureIndex: anchor.measureIndex }
  );
  const selection = next.__scoreModelEditResult?.selection || { measureIndex: anchor.measureIndex, staff: anchor.staff, eventIndex: 0 };
  return commandResult(normalizeComposerState(next), selection, `Đã nhập ${tool.label || statusLabel}`);
}

const PALETTE_COMMAND_HANDLERS = {
  [PALETTE_COMMAND_TYPES.INSERT_NOTE](state, command) {
    const { tool, anchor } = command;
    const capacity = normalizeInsertDurationForCapacity(state, anchor, durationFromPaletteTool(tool));
    const dur = getDuration(composerDurationIdFor(capacity.durationId || "quarter")).id;
    const targetMeasure = capacity.measureIndex;
    const next = scoreModelEditState(
      state,
      (model) => insertScoreModelElement(model, {
        measureIndex: targetMeasure,
        staff: anchor.staff,
        voice: anchor.voice || 1,
        pitch: anchor.pitch,
        durationId: dur,
        rest: false,
        notation: {},
        insertIndex: capacity.overflowRerouted ? null : anchor.insertIndex,
        tick: Number.isFinite(anchor.tick) ? anchor.tick : null
      }),
      { operation: "InsertNoteCommand", toolId: tool.id, measureIndex: targetMeasure }
    );
    const selection = next.__scoreModelEditResult?.selection || { measureIndex: targetMeasure, staff: anchor.staff, eventIndex: 0 };
    const suffix = capacity.overflowRerouted ? " · tự chuyển ô kế tiếp" : capacity.durationFitted ? " · tự fit trường độ" : "";
    return commandResult(normalizeComposerState(next), selection, `Đã nhập ${tool.label || dur} ${midiToLabel(anchor.pitch)} vào ô ${targetMeasure + 1}${suffix}`);
  },
  [PALETTE_COMMAND_TYPES.INSERT_REST](state, command) {
    const { tool, anchor } = command;
    const capacity = normalizeInsertDurationForCapacity(state, anchor, durationFromPaletteTool(tool));
    const dur = getDuration(composerDurationIdFor(capacity.durationId || "quarter")).id;
    const targetMeasure = capacity.measureIndex;
    const next = scoreModelEditState(
      state,
      (model) => insertScoreModelElement(model, {
        measureIndex: targetMeasure,
        staff: anchor.staff,
        voice: anchor.voice || 1,
        durationId: dur,
        rest: true,
        notation: {},
        insertIndex: capacity.overflowRerouted ? null : anchor.insertIndex,
        tick: Number.isFinite(anchor.tick) ? anchor.tick : null
      }),
      { operation: "InsertRestCommand", toolId: tool.id, measureIndex: targetMeasure }
    );
    const selection = next.__scoreModelEditResult?.selection || { measureIndex: targetMeasure, staff: anchor.staff, eventIndex: 0 };
    const suffix = capacity.overflowRerouted ? " · tự chuyển ô kế tiếp" : capacity.durationFitted ? " · tự fit trường độ" : "";
    return commandResult(normalizeComposerState(next), selection, `Đã nhập ${tool.label || dur} vào ô ${targetMeasure + 1}${suffix}`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_CLEF](state, command) {
    // If dropped on a note, create an actual mid-measure clef change; otherwise set staff clef for measure.
    const { tool, anchor } = command;
    if (Number.isInteger(anchor.eventIndex)) {
      const next = patchEventNotation(state, anchor, { clef: String(tool.value || (anchor.staff === 2 ? "F4" : "G2")) });
      return commandResult(next, { measureIndex: anchor.measureIndex, staff: anchor.staff, eventIndex: anchor.eventIndex }, `Đã đặt clef change ${tool.label || tool.value}`);
    }
    return commandResult(patchStructure(state, anchor.measureIndex, paletteToolToMeasurePatch(tool, anchor.staff)), { measureIndex: anchor.measureIndex, staff: anchor.staff, eventIndex: null }, `Đã đổi khóa ${tool.label || tool.value}`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_KEY_SIGNATURE](state, command) {
    return commandResult(patchStructure(state, command.anchor.measureIndex, paletteToolToMeasurePatch(command.tool, command.anchor.staff)), { measureIndex: command.anchor.measureIndex, staff: command.anchor.staff, eventIndex: null }, `Đã đổi hóa biểu ${command.tool.label}`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_TIME_SIGNATURE](state, command) {
    return commandResult(patchStructure(state, command.anchor.measureIndex, paletteToolToMeasurePatch(command.tool, command.anchor.staff)), { measureIndex: command.anchor.measureIndex, staff: command.anchor.staff, eventIndex: null }, `Đã đổi số chỉ nhịp ${command.tool.label}`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_BARLINE](state, command) {
    return commandResult(patchStructure(state, command.anchor.measureIndex, paletteToolToMeasurePatch(command.tool, command.anchor.staff)), { measureIndex: command.anchor.measureIndex, staff: command.anchor.staff, eventIndex: null }, `Đã đặt vạch nhịp ${command.tool.label}`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_REPEAT](state, command) {
    return commandResult(patchStructure(state, command.anchor.measureIndex, paletteToolToMeasurePatch(command.tool, command.anchor.staff)), { measureIndex: command.anchor.measureIndex, staff: command.anchor.staff, eventIndex: null }, `Đã đặt repeat/DC/DS/Coda ${command.tool.label}`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_ENDING](state, command) {
    return commandResult(patchStructure(state, command.anchor.measureIndex, paletteToolToMeasurePatch(command.tool, command.anchor.staff)), { measureIndex: command.anchor.measureIndex, staff: command.anchor.staff, eventIndex: null }, `Đã đặt ending ${command.tool.label}`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_DYNAMIC](state, command) {
    const patch = { dynamic: String(command.tool.value || command.tool.symbol || "mf") };
    if (Number.isInteger(command.anchor.eventIndex)) return commandResult(patchEventNotation(state, command.anchor, patch), command.selectionAfter, `Đã gắn dynamic ${command.tool.value}`);
    return commandResult(appendPaletteDirection(state, command.anchor, command.tool, { type: "dynamic", value: command.tool.value, symbol: command.tool.symbol || command.tool.value, placement: command.anchor.staff === 2 ? "below" : "above" }), { measureIndex: command.anchor.measureIndex, staff: command.anchor.staff, eventIndex: null }, `Đã đặt dynamic direction ${command.tool.value}`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_ARTICULATION](state, command) {
    return commandResult(patchEventNotation(state, command.anchor, { articulation: command.tool.value }), command.selectionAfter, `Đã gắn articulation ${command.tool.label}`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_ORNAMENT](state, command) {
    return commandResult(patchEventNotation(state, command.anchor, { ornament: command.tool.value }), command.selectionAfter, `Đã gắn ornament ${command.tool.label}`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_PEDAL](state, command) {
    const value = String(command.tool.value || command.tool.type || "pedalStart");
    const patch = value === "pedalStop" ? { pedalStop: true } : value === "pedalLine" ? { pedalLineStart: true } : value === "pedalChange" ? { pedalChange: true } : { pedalStart: true };
    const result = applyLineObjectCommand(state, command, {
      type: "pedal",
      value,
      placement: "below",
      notationPatch: patch,
      directionFallback: { type: "pedal", placement: "below" }
    });
    return commandResult(result.state, result.selection, `Đã đặt pedal line ${command.tool.label}`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_TEMPO_TEXT](state, command) {
    const patch = tempoPatch(command.tool);
    return commandResult(appendPaletteDirection(state, command.anchor, command.tool, { ...patch, type: "tempoText", placement: "above" }), { measureIndex: command.anchor.measureIndex, staff: 1, eventIndex: null }, `Đã đặt tempo ${command.tool.label}`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_EXPRESSION_TEXT](state, command) {
    const patch = { expressionText: command.tool.symbol || command.tool.label || command.tool.value || "dolce" };
    if (Number.isInteger(command.anchor.eventIndex)) return commandResult(patchEventNotation(state, command.anchor, patch), command.selectionAfter, `Đã gắn expression ${patch.expressionText}`);
    return commandResult(appendPaletteDirection(state, command.anchor, command.tool, { ...patch, type: "expression", placement: command.anchor.staff === 2 ? "below" : "above" }), { measureIndex: command.anchor.measureIndex, staff: command.anchor.staff, eventIndex: null }, `Đã đặt expression ${patch.expressionText}`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_FINGERING](state, command) {
    return commandResult(patchEventNotation(state, command.anchor, { fingering: command.tool.symbol || command.tool.value || "1" }), command.selectionAfter, `Đã gắn fingering`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_LYRIC](state, command) {
    return commandResult(patchEventNotation(state, command.anchor, { lyric: command.tool.symbol || command.tool.value || "la" }), command.selectionAfter, `Đã gắn lyric`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_ACCIDENTAL](state, command) {
    return commandResult(patchEventNotation(state, command.anchor, { accidental: normalizeAccidentalId(command.tool.value || command.tool.symbol || command.tool.label) }), command.selectionAfter, `Đã gắn accidental ${command.tool.label}`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_NOTEHEAD](state, command) {
    return commandResult(patchEventNotation(state, command.anchor, { notehead: command.tool.value }), command.selectionAfter, `Đã đổi notehead ${command.tool.label}`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_TIE](state, command) {
    const result = applyLineObjectCommand(state, command, { type: "tie", value: "tie", notationPatch: { tieStart: true } });
    return commandResult(result.state, result.selection, `Đã đặt tie line object`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_SLUR](state, command) {
    const result = applyLineObjectCommand(state, command, { type: "slur", value: "slur", notationPatch: { slurStart: true } });
    return commandResult(result.state, result.selection, `Đã đặt slur line object`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_HAIRPIN](state, command) {
    const value = command.tool.type === "hairpin-diminuendo" ? "diminuendo" : "crescendo";
    const result = applyLineObjectCommand(state, command, {
      type: "hairpin",
      value,
      placement: command.anchor.staff === 2 ? "below" : "above",
      notationPatch: { hairpin: value },
      directionFallback: { type: "hairpin", value, symbol: value === "crescendo" ? "<" : ">", placement: command.anchor.staff === 2 ? "below" : "above" }
    });
    return commandResult(result.state, result.selection, `Đã đặt hairpin line ${value}`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_LAYOUT_BREAK](state, command) {
    return commandResult(patchStructure(state, command.anchor.measureIndex, paletteToolToMeasurePatch(command.tool, command.anchor.staff)), { measureIndex: command.anchor.measureIndex, staff: command.anchor.staff, eventIndex: null }, `Đã đặt layout break ${command.tool.label}`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_REHEARSAL](state, command) {
    return commandResult(patchStructure(state, command.anchor.measureIndex, paletteToolToMeasurePatch(command.tool, command.anchor.staff)), { measureIndex: command.anchor.measureIndex, staff: command.anchor.staff, eventIndex: null }, `Đã đặt rehearsal mark`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_GRACE_NOTE](state, command) {
    return insertSpecialNoteLike(state, command, { grace: true, graceType: command.tool.value || "eighth", small: true }, "eighth", "GraceNote");
  },
  [PALETTE_COMMAND_TYPES.APPLY_CUE_NOTE](state, command) {
    return insertSpecialNoteLike(state, command, { cue: true, small: true }, command.tool.value || "quarter", "CueNote");
  },
  [PALETTE_COMMAND_TYPES.APPLY_SLASH_NOTE](state, command) {
    return insertSpecialNoteLike(state, command, { notehead: "slash", slash: true }, command.tool.value || "quarter", "SlashNote");
  },
  [PALETTE_COMMAND_TYPES.APPLY_GHOST_NOTE](state, command) {
    return insertSpecialNoteLike(state, command, { ghost: true, parentheses: true }, command.tool.value || "quarter", "GhostNote");
  },
  [PALETTE_COMMAND_TYPES.APPLY_MULTI_MEASURE_REST](state, command) {
    return commandResult(patchStructure(state, command.anchor.measureIndex, paletteToolToMeasurePatch(command.tool, command.anchor.staff)), { measureIndex: command.anchor.measureIndex, staff: command.anchor.staff, eventIndex: null }, `Đã đặt multi-measure rest`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_HIDDEN_REST](state, command) {
    return insertSpecialRestLike(state, command, { visible: false, hiddenRest: true }, "quarter", "HiddenRest");
  },
  [PALETTE_COMMAND_TYPES.APPLY_DOTTED_REST](state, command) {
    return insertSpecialRestLike(state, command, { dots: 1, dottedRest: true }, "quarter", "DottedRest");
  },
  [PALETTE_COMMAND_TYPES.APPLY_TREMOLO](state, command) {
    return commandResult(patchEventNotation(state, command.anchor, { tremolo: command.tool.value || "tremolo-1" }), command.selectionAfter, `Đã gắn tremolo ${command.tool.label}`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_ARPEGGIO](state, command) {
    return commandResult(patchEventNotation(state, command.anchor, { arpeggio: command.tool.value || "arpeggio-up" }), command.selectionAfter, `Đã gắn arpeggio ${command.tool.label}`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_GLISSANDO](state, command) {
    const result = applyLineObjectCommand(state, command, {
      type: "glissando",
      value: command.tool.value || "glissando",
      placement: command.anchor.staff === 2 ? "below" : "above",
      notationPatch: { glissandoStart: true, lineStartId: command.tool.id },
      directionFallback: { type: "glissando", value: command.tool.value || "glissando", symbol: command.tool.symbol || "gliss.", placement: command.anchor.staff === 2 ? "below" : "above" }
    });
    return commandResult(result.state, result.selection, `Đã đặt glissando line`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_OTTAVA](state, command) {
    const result = applyLineObjectCommand(state, command, {
      type: "ottava",
      value: command.tool.value || command.tool.type,
      placement: "above",
      directionFallback: { type: "ottava", value: command.tool.value || command.tool.type, symbol: command.tool.symbol || "8va", placement: "above" }
    });
    return commandResult(result.state, result.selection, `Đã đặt ottava line`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_TRILL_LINE](state, command) {
    const result = applyLineObjectCommand(state, command, {
      type: "trill",
      value: "trill",
      placement: "above",
      notationPatch: { ornament: "trill", trillLineStart: true },
      directionFallback: { type: "trill", value: "trill", symbol: "tr~~~", placement: "above" }
    });
    return commandResult(result.state, result.selection, `Đã đặt trill line`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_VOLTA_LINE](state, command) {
    const result = applyLineObjectCommand(state, command, {
      type: "volta",
      value: command.tool.value || "1",
      placement: "above",
      directionFallback: { type: "volta", value: command.tool.value || "1", symbol: command.tool.symbol || "1.", placement: "above" }
    });
    return commandResult(result.state, result.selection, `Đã đặt volta line`);
  },
  [PALETTE_COMMAND_TYPES.APPLY_GENERIC_LINE](state, command) {
    const lineType = command.tool.lineType || command.tool.value || "line";
    const result = applyLineObjectCommand(state, command, {
      type: lineType,
      value: command.tool.value || lineType,
      placement: command.anchor.staff === 2 ? "below" : "above",
      directionFallback: { type: lineType, value: command.tool.value || lineType, symbol: command.tool.symbol || command.tool.label || lineType, placement: command.anchor.staff === 2 ? "below" : "above" }
    });
    return commandResult(result.state, result.selection, `Đã đặt line ${command.tool.label || lineType}`);
  },
  [PALETTE_COMMAND_TYPES.UNKNOWN](state, command) {
    return commandResult(state, command.selectionAfter, `Tool chưa có command: ${command.tool?.label || command.tool?.type}`, false);
  }
};

export function executePaletteCommand(state = {}, command = {}) {
  if (!command?.tool || !command?.anchor) return commandResult(state, null, "Palette command thiếu tool/anchor", false);
  if (!command.canApply) return commandResult(state, command.selectionAfter, command.reason, false, { commandRejected: true });
  const handler = PALETTE_COMMAND_HANDLERS[command.type] || PALETTE_COMMAND_HANDLERS[PALETTE_COMMAND_TYPES.UNKNOWN];
  return handler(state, command);
}

export function applyPaletteToolThroughAnchor(state = {}, tool = {}, drop = {}) {
  const canonicalTool = canonicalPaletteTool(tool) || tool;
  const anchor = resolveSymbolAnchor(state, canonicalTool, drop);
  const command = buildPaletteCommand(canonicalTool, anchor);
  const result = executePaletteCommand(state, command);
  return { anchor, command, ...result };
}
