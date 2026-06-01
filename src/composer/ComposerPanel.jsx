import React, { useEffect, useMemo, useRef, useState } from "react";
import WebMidiBridge from "../audio/WebMidiBridge.js";
import ComposerVisualEditor from "./ComposerVisualEditor.jsx";
import { insertDirectStaffNote } from "./ComposerDirectStaffEntry.js";
import ComposerAdvancedNotationPanel from "./ComposerAdvancedNotationPanel.jsx";
import ComposerSmartStructurePanel from "./ComposerSmartStructurePanel.jsx";
import ScoreStudioProSuitePanel from "./ScoreStudioProSuitePanel.jsx";
import ComposerMuseScoreEditingPanel from "./ComposerMuseScoreEditingPanel.jsx";
import ComposerRoundTripPanel from "./ComposerRoundTripPanel.jsx";
import ComposerProfessionalPalette from "./ComposerProfessionalPalette.jsx";
import { paletteToolToMeasurePatch } from "./ComposerPaletteCommandEngine.js";
import { decoratePaletteToolForPlacement } from "./ComposerPalettePlacementEngine.js";
import { shouldKeepMuseScoreToolActive } from "./ComposerMuseScoreInteractionEngine.js";
import { normalizeSymbolDropPayload, SYMBOL_DRAG_ATTACHMENT_WORKFLOW_VERSION } from "./ComposerSymbolDragAttachmentWorkflow.js";
import { normalizeRealWorldDropPayload, REAL_WORLD_PALETTE_BUG_FIX_PACK_VERSION } from "./ComposerRealWorldPaletteBugFixPack.js";
import { normalizeScoreInteractionDropPayload, SCORE_INTERACTION_PRO_VERSION } from "./ComposerScoreInteractionProEngine.js";
import { COMPOSER_PALETTE_APPLY_QA_VERSION, applyPaletteToolWithAudit, paletteApplyQaStatus } from "./ComposerPaletteApplyQaEngine.js";
import {
  TRUE_NOTE_INPUT_ACTIONS,
  TRUE_NOTE_INPUT_WORKFLOW_PRO_VERSION,
  applyStepInputCommand,
  createTrueNoteInputSession,
  deleteSelectionToRest
} from "./ComposerTrueNoteInputWorkflowPro.js";
import { canonicalPaletteTool, paletteToolToInputState } from "./ComposerPaletteRecognitionEngine.js";
import { describeAnchor, makeAnchorDebugPayload } from "./ComposerSymbolAnchorEngine.js";
import ComposerOsmdPreviewBridge from "./ComposerOsmdPreviewBridge.jsx";
import { describePaletteTool } from "./ComposerPaletteCatalog.js";
import { auditComposerScoreModel } from "./ComposerScoreRuntime.js";
import {
  applyHybridComposerCommand,
  hybridCommandFromPaletteTool,
  hybridPaletteToolStatus,
  getHybridPaletteReliability,
  summarizeHybridComposer,
  verifyHybridMusicXmlRoundTrip,
  buildHybridPlaybackTimelineFromEditedScore,
  buildHybridComposerUiHealth,
  composerUiPolishClassNames,
  HYBRID_COMPOSER_VERSION,
  HYBRID_PALETTE_COMMAND_VERSION,
  HYBRID_MUSICXML_ROUNDTRIP_VERSION,
  HYBRID_PLAYBACK_FROM_EDITED_SCORE_VERSION,
  HYBRID_COMPOSER_UI_POLISH_VERSION,
  HYBRID_EDITING_WORKFLOW_VERSION,
  applyHybridEditingCommand,
  summarizeHybridEditingWorkflow
} from "./hybrid/index.js";
import ComposerPlaybackSemanticsPanel from "./ComposerPlaybackSemanticsPanel.jsx";
import ComposerInspectorPanel from "./ComposerInspectorPanel.jsx";
import ComposerProfessionalRoadmapPanel from "./ComposerProfessionalRoadmapPanel.jsx";
import ComposerAnchorDebugPanel from "./ComposerAnchorDebugPanel.jsx";
import { executeComposerCommand } from "./ComposerCommandSystem.js";
import {
  commitComposerHistory,
  composerHistoryStatus,
  createComposerHistory,
  currentComposerHistoryState,
  redoComposerHistory,
  resetComposerHistory,
  undoComposerHistory
} from "./ComposerUndoRedoEngine.js";
import {
  addChordEventToComposer,
  addChordPitchToLastEvent,
  addEventToComposer,
  addMeasure,
  applyNotationToLastEvent,
  cloneComposerState,
  createBlankStaffComposerState,
  createEmptyComposerState,
  deleteLastEvent,
  downloadMusicXml,
  ARTICULATION_OPTIONS,
  DURATION_OPTIONS,
  DYNAMIC_OPTIONS,
  exportComposerToMusicXml,
  getDuration,
  getTimeSignature,
  midiToLabel,
  NOTE_PICKER,
  removeLastMeasure,
  STAFF_OPTIONS,
  TIME_SIGNATURES,
  validateComposerState
} from "./ComposerEngine.js";
import {
  addMidiToPendingChord,
  createPendingChordBuffer,
  defaultComposerMidiSettings,
  nearestDurationIdFromMs,
  staffForMidi,
  summarizeComposerMidiInput
} from "./ComposerMidiInput.js";
import {
  COMPOSER_MUSICXML_IMPORTER_VERSION,
  downloadComposerImportReport,
  importMusicXmlToComposerState,
  readComposerImportFile
} from "./ComposerMusicXmlImporter.js";
import {
  buildExportArtifact,
  buildScoreSvgDocument,
  buildScorePdfDocument,
  buildPngExportPlan,
  downloadTextArtifact,
  downloadPngFromSvgInBrowser,
  REAL_EXPORT_PIPELINE_VERSION
} from "./engraving/RealExportPipelineEngine.js";
import {
  COMPOSER_LAYOUT_VERSION,
  MEASURES_PER_LINE_OPTIONS,
  PAGE_PRESETS,
  defaultComposerLayout,
  downloadPrintPackage,
  getPageSizeMm,
  normalizeComposerLayout,
  printComposerScore
} from "./ComposerLayoutPrint.js";

function useComposerHistory(initialState) {
  const [history, setHistory] = useState(() => createComposerHistory(initialState));
  const status = composerHistoryStatus(history);
  const state = useMemo(() => currentComposerHistoryState(history), [history]);

  const commit = (next, action = "Cập nhật") => {
    setHistory((old) => commitComposerHistory(old, next, action));
  };
  const undo = () => setHistory((old) => undoComposerHistory(old));
  const redo = () => setHistory((old) => redoComposerHistory(old));
  const reset = (next = createEmptyComposerState(), action = "Reset") => setHistory(resetComposerHistory(next, action));

  return {
    state,
    commit,
    undo,
    redo,
    reset,
    canUndo: status.canUndo,
    canRedo: status.canRedo,
    historyStatus: status
  };
}

function EventChip({ ev }) {
  const tags = [];
  if (ev.notation?.dynamic) tags.push(ev.notation.dynamic);
  if (ev.notation?.articulation) tags.push(ev.notation.articulation);
  if (ev.notation?.fingering) tags.push(`ngón ${ev.notation.fingering}`);
  if (ev.notation?.chordSymbol) tags.push(ev.notation.chordSymbol);
  const noteText = ev.rest ? "Nghỉ" : (ev.pitches || []).map(midiToLabel).join("+");
  return <span className={`composer-event ${ev.rest ? "rest" : ""}`}>{noteText} · {ev.duration}{tags.length ? <small> · {tags.join(" · ")}</small> : null}</span>;
}

function BlankStaffPreview({ measures = 4 }) {
  return (
    <div className="composer-blank-score" aria-label="Khuông nhạc trống">
      {Array.from({ length: Math.min(8, Math.max(1, measures)) }, (_, i) => <div key={i} className="composer-blank-measure"><span>{i + 1}</span></div>)}
    </div>
  );
}

function beep(midi = 60, ms = 120) {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = beep.ctx || (beep.ctx = new AC());
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const freq = 440 * Math.pow(2, (Number(midi) - 69) / 12);
    osc.frequency.value = freq;
    osc.type = "sine";
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + Math.max(0.05, ms / 1000));
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + Math.max(0.06, ms / 1000 + 0.03));
  } catch {}
}

const defaultNotation = () => ({ dynamic: "", articulation: "", fingering: "", lyric: "", chordSymbol: "", tieStart: false, tieStop: false, slurStart: false, slurStop: false });

export default function ComposerPanel({ onOpenXml, onPlayXml, onSaveXml, onStartPractice, onLog, workspaceMode = false, pendingPaletteTool = null }) {
  const initial = useMemo(() => createBlankStaffComposerState({ title: "Bài tập tự soạn", tempo: 90, measureCount: 8 }), []);
  const { state, commit, undo, redo, reset, canUndo, canRedo, historyStatus } = useComposerHistory(initial);
  const [measureIndex, setMeasureIndex] = useState(0);
  const [staff, setStaff] = useState(1);
  const [pitch, setPitch] = useState(60);
  const [durationId, setDurationId] = useState("quarter");
  const [notation, setNotation] = useState(defaultNotation);
  const [status, setStatus] = useState(`Score Studio v177 — MuseScore-like score interaction · ${SCORE_INTERACTION_PRO_VERSION} · ${SYMBOL_DRAG_ATTACHMENT_WORKFLOW_VERSION} · ${REAL_WORLD_PALETTE_BUG_FIX_PACK_VERSION}`);
  const [midiStatus, setMidiStatus] = useState("Composer MIDI chưa kết nối");
  const [midiConnected, setMidiConnected] = useState(false);
  const [midiSettings, setMidiSettings] = useState(() => defaultComposerMidiSettings());
  const [recording, setRecording] = useState(false);
  const [visualSelection, setVisualSelection] = useState({ measureIndex: 0, staff: 1, eventIndex: null });
  const [measureClipboard, setMeasureClipboard] = useState(null);
  const [importReport, setImportReport] = useState(null);
  const [composerExpanded, setComposerExpanded] = useState(() => workspaceMode || localStorage.getItem("piano:composerExpanded") === "1");
  const [directStaffEntry, setDirectStaffEntry] = useState(() => localStorage.getItem("piano:composerDirectEntry") !== "0");
  const [commandClipboard, setCommandClipboard] = useState(null);
  const [editingClipboard, setEditingClipboard] = useState(null);
  const [multiSelection, setMultiSelection] = useState([]);
  const [activePaletteTool, setActivePaletteTool] = useState(null);
  const lastPaletteToolRef = useRef(null);

  // v158.3: Workspace Score Studio has an external left palette in PlaybackLab.
  // Earlier upgrades changed the internal ComposerProfessionalPalette, but the visible
  // workspace palette sent tools through pendingPaletteTool and ComposerPanel ignored it.
  // This bridge makes click-select/drop from the visible palette actually arm the editor.
  useEffect(() => {
    if (!pendingPaletteTool) return;
    const canonicalTool = canonicalPaletteTool(pendingPaletteTool);
    if (!canonicalTool) return;
    setActivePaletteTool(canonicalTool);
    const inputState = paletteToolToInputState(canonicalTool);
    if (inputState?.durationId) setDurationId(inputState.durationId);
    setStatus(`Đã chọn palette workspace: ${canonicalTool.label || canonicalTool.value || canonicalTool.type}. Click vào khuông để đặt.`);
  }, [pendingPaletteTool]);

  const stateRef = useRef(state);
  const commitRef = useRef(commit);
  const measureIndexRef = useRef(measureIndex);
  const staffRef = useRef(staff);
  const durationIdRef = useRef(durationId);
  const notationRef = useRef(notation);
  const midiSettingsRef = useRef(midiSettings);
  const pendingChordRef = useRef(createPendingChordBuffer());
  const midiBridgeRef = useRef(null);
  const liveHeldRef = useRef(new Map());
  const metronomeRef = useRef(null);

  useEffect(() => { stateRef.current = state; commitRef.current = commit; }, [state, commit]);
  useEffect(() => { measureIndexRef.current = measureIndex; }, [measureIndex]);
  useEffect(() => { staffRef.current = staff; }, [staff]);
  useEffect(() => { durationIdRef.current = durationId; }, [durationId]);
  useEffect(() => { notationRef.current = notation; }, [notation]);
  useEffect(() => { midiSettingsRef.current = midiSettings; }, [midiSettings]);
  useEffect(() => { if (workspaceMode) setComposerExpanded(true); }, [workspaceMode]);

  useEffect(() => {
    setVisualSelection((old) => ({ ...old, measureIndex, staff, eventIndex: old.measureIndex === measureIndex && old.staff === staff ? old.eventIndex : null }));
  }, [measureIndex, staff]);
  useEffect(() => {
    if (visualSelection.measureIndex !== measureIndex) setMeasureIndex(visualSelection.measureIndex);
    if (visualSelection.staff !== staff) setStaff(visualSelection.staff);
  }, [visualSelection.measureIndex, visualSelection.staff]);
  useEffect(() => () => {
    try { midiBridgeRef.current?.disconnect?.(); } catch {}
    if (pendingChordRef.current.timer) clearTimeout(pendingChordRef.current.timer);
    if (metronomeRef.current) clearInterval(metronomeRef.current);
  }, []);

  const validation = useMemo(() => validateComposerState(state), [state]);
  const scoreModelAudit = useMemo(() => auditComposerScoreModel(state), [state]);
  const hybridComposerSummary = useMemo(() => summarizeHybridComposer(state), [state]);
  const hybridRoundTripReport = useMemo(() => verifyHybridMusicXmlRoundTrip(state), [state]);
  const hybridPlaybackTimeline = useMemo(() => buildHybridPlaybackTimelineFromEditedScore(state), [state]);
  const hybridUiHealth = useMemo(() => buildHybridComposerUiHealth(state, activePaletteTool, visualSelection), [state, activePaletteTool, visualSelection]);
  const hybridEditingSummary = useMemo(() => summarizeHybridEditingWorkflow(state, multiSelection.length ? multiSelection : visualSelection, editingClipboard), [state, multiSelection, visualSelection, editingClipboard]);
  const xml = useMemo(() => exportComposerToMusicXml(state), [state]);
  const ts = getTimeSignature(state.timeSignature);
  const midiSummary = useMemo(() => summarizeComposerMidiInput(midiSettings, midiConnected), [midiSettings, midiConnected]);
  const durationGroups = useMemo(() => DURATION_OPTIONS.reduce((acc, d) => { (acc[d.group || "Khác"] ||= []).push(d); return acc; }, {}), []);
  const layout = useMemo(() => normalizeComposerLayout(state.layout || defaultComposerLayout()), [state.layout]);
  const pageSize = useMemo(() => getPageSizeMm(layout), [layout]);

  function updateMeta(patch) { commit({ ...state, ...patch }); }
  function updateLayout(patch) { commit({ ...state, layout: normalizeComposerLayout({ ...(state.layout || defaultComposerLayout()), ...patch }) }); }
  function setComposerOpen(open) { setComposerExpanded(Boolean(open)); localStorage.setItem("piano:composerExpanded", open ? "1" : "0"); }
  function setDirectEntryEnabled(on) { setDirectStaffEntry(Boolean(on)); localStorage.setItem("piano:composerDirectEntry", on ? "1" : "0"); }
  function cleanNotation() { return { ...notation }; }
  function runComposerCommand(commandId, extra = {}) {
    const result = executeComposerCommand(commandId, {
      state,
      selection: visualSelection,
      measureIndex,
      staff,
      durationId,
      pitch,
      notation: cleanNotation(),
      clipboard: commandClipboard,
      ...extra
    });
    if (result.clipboard) setCommandClipboard(result.clipboard);
    if (result.state && result.state !== state) commit(result.state, result.status || commandId);
    if (result.selection) {
      setVisualSelection(result.selection);
      if (Number.isInteger(result.selection.measureIndex)) setMeasureIndex(result.selection.measureIndex);
      if (result.selection.staff) setStaff(result.selection.staff);
    }
    if (result.status) setStatus(result.status);
    if (result.xml) downloadMusicXml(result.xml, `${state.title || "composer"}.musicxml`);
    onLog?.(`COMMAND v75: ${commandId}`);
    return result;
  }


  function runHybridEditingCommand(command = {}, label = "Editing v189") {
    const selectionInput = multiSelection.length ? { items: multiSelection } : visualSelection;
    const result = applyHybridEditingCommand(state, command, {
      selection: selectionInput,
      clipboard: editingClipboard,
      measureIndex,
      staff,
      durationId,
      target: { measureIndex, staff, eventIndex: visualSelection.eventIndex }
    });
    if (result?.clipboard) {
      setEditingClipboard(result.clipboard);
      setStatus(`${label}: ${result.message || "Đã copy"}`);
      return result;
    }
    if (!result?.ok) {
      setStatus(`${label}: ${result?.error || "Không áp dụng được"}`);
      return result;
    }
    if (result.state && result.state !== state) commit(result.state, `${label} · ${command.type || command.id}`);
    if (result.selection) {
      setVisualSelection(result.selection);
      setMultiSelection([]);
      if (Number.isInteger(result.selection.measureIndex)) setMeasureIndex(result.selection.measureIndex);
      if (result.selection.staff) setStaff(result.selection.staff);
    }
    if (result.pasted?.length) setMultiSelection(result.pasted);
    setStatus(`${label}: ${result.message || "OK"}`);
    return result;
  }

  function runHybridVisibleCommand(command = {}, label = "Hybrid composer") {
    const result = applyHybridComposerCommand(state, {
      measureIndex,
      staff,
      pitch,
      durationId,
      notation: cleanNotation(),
      ...command,
      source: command.source || "visible-score-studio-v182"
    });
    if (!result?.ok) {
      const message = result?.error || "Hybrid command không áp dụng được";
      setStatus(`${label}: ${message}`);
      return result;
    }
    const targetMeasure = Number.isInteger(result.command.measureIndex) ? result.command.measureIndex : measureIndex;
    const targetStaff = result.command.staff || staff;
    const eventIndex = Number.isInteger(result.command.insertIndex)
      ? result.command.insertIndex
      : Math.max(0, (result.state?.measures?.[targetMeasure]?.events?.[targetStaff]?.length || 1) - 1);
    const selection = { measureIndex: targetMeasure, staff: targetStaff, eventIndex };
    commit(result.state, `${label} · ${result.action}`);
    setMeasureIndex(selection.measureIndex);
    setStaff(selection.staff);
    setVisualSelection(selection);
    if (Number.isFinite(result.command.pitch)) setPitch(result.command.pitch);
    setStatus(`${label}: ${result.event?.label || result.command.durationId} · ô ${selection.measureIndex + 1} · staff ${selection.staff}`);
    return { ...result, selection };
  }

  function startBlankScore() {
    const next = createBlankStaffComposerState({ title: state.title || "Bản nhạc mới", tempo: state.tempo, timeSignature: state.timeSignature, measureCount: 8 });
    reset(next, "Bản nhạc mới");
    setComposerOpen(true);
    setMeasureIndex(0);
    const blankXml = exportComposerToMusicXml(next);
    onOpenXml?.({ xml: blankXml, title: next.title, state: next });
    setStatus("Đã mở khuông nhạc trống 8 ô trên màn hình chính để bắt đầu soạn");
    onLog?.("COMPOSER START BLANK STAFF V47");
  }

  function addNote() {
    return runHybridVisibleCommand({
      type: "note.insert",
      measureIndex,
      staff,
      pitch,
      durationId,
      insertIndex: Number.isInteger(visualSelection?.eventIndex) ? visualSelection.eventIndex + 1 : null,
      source: "toolbar-note-v182"
    }, "Hybrid note entry v182");
  }
  function addRest() {
    return runHybridVisibleCommand({
      type: "rest.insert",
      measureIndex,
      staff,
      durationId,
      insertIndex: Number.isInteger(visualSelection?.eventIndex) ? visualSelection.eventIndex + 1 : null,
      source: "toolbar-rest-v182"
    }, "Hybrid rest entry v182");
  }
  function addDirectStaffNote({ measureIndex: mi = measureIndex, staff: targetStaff = staff, pitch: targetPitch = pitch, eventIndex = null, insertIndex = null, tick = null, inputCursor = null, inputIntent = null, pitchInfo = null, chordMode = false } = {}) {
    if (!chordMode) {
      const duration = inputIntent?.durationId || inputCursor?.durationId || durationId;
      const result = runHybridVisibleCommand({
        type: "note.insert",
        measureIndex: mi,
        staff: targetStaff,
        pitch: targetPitch,
        durationId: duration,
        insertIndex: Number.isInteger(insertIndex) ? insertIndex : null,
        beatRatio: inputIntent?.beatRatio || inputCursor?.beatRatio || null,
        tick: Number.isFinite(Number(tick ?? inputIntent?.tick ?? inputCursor?.tick)) ? Number(tick ?? inputIntent?.tick ?? inputCursor?.tick) : null,
        source: "direct-staff-click-v188"
      }, "Hybrid staff click v188");
      if (result?.ok && midiSettings.echoSound) beep(targetPitch, 80);
      return result;
    }
    const session = createTrueNoteInputSession(state, {
      measureIndex: mi,
      staff: targetStaff,
      eventIndex: Number.isInteger(eventIndex) ? eventIndex : visualSelection.eventIndex,
      durationId
    }, {
      tick: Number.isFinite(tick) ? tick : inputIntent?.tick ?? inputCursor?.tick,
      durationId: inputIntent?.durationId || inputCursor?.durationId || durationId,
      pitch: targetPitch,
      chordMode
    });
    const result = applyStepInputCommand(state, session, {
      action: chordMode ? TRUE_NOTE_INPUT_ACTIONS.ADD_CHORD_PITCH : TRUE_NOTE_INPUT_ACTIONS.INSERT_NOTE,
      pitch: targetPitch,
      durationId: inputIntent?.durationId || inputCursor?.durationId || durationId,
      insertIndex,
      notation: cleanNotation(),
      chordMode,
      source: "direct-staff-entry-v165"
    });
    commit(result.state, "True Note Input v165");
    const sel = result.selection || { measureIndex: mi, staff: targetStaff, eventIndex: eventIndex ?? 0 };
    setMeasureIndex(sel.measureIndex);
    setStaff(sel.staff);
    setPitch(targetPitch);
    setVisualSelection(sel);
    if (midiSettings.echoSound) beep(targetPitch, 80);
    setStatus(`Step input v165: ${pitchInfo?.label || midiToLabel(targetPitch)} · ${getDuration(result.event?.durationId || durationId).label} · caret tick ${Math.round(result.session?.cursor?.tick || 0)}`);
  }
  function addChord() {
    const session = createTrueNoteInputSession(state, visualSelection, { durationId, staff, measureIndex, pitch, chordMode: true });
    const result = applyStepInputCommand(state, session, {
      action: TRUE_NOTE_INPUT_ACTIONS.ADD_CHORD_PITCH,
      pitch,
      durationId,
      notation: cleanNotation(),
      chordMode: true,
      source: "toolbar-chord-v165"
    });
    commit(result.state, "Ghép hợp âm v165");
    setVisualSelection(result.selection);
    setStatus(`${result.status} · chord mode`);
  }
  function applyNotation() {
    const next = applyNotationToLastEvent(state, { measureIndex, staff, notation: cleanNotation() });
    commit(next, "Áp dụng ký hiệu");
    setStatus("Đã áp dụng ký hiệu vào nốt/hợp âm cuối của ô đang chọn");
  }
  function addNewMeasure() { const next = addMeasure(state); commit(next, "Thêm ô nhịp"); setMeasureIndex(next.measures.length - 1); }
  function removeMeasure() { const next = removeLastMeasure(state); commit(next, "Xóa ô nhịp cuối"); setMeasureIndex(Math.min(measureIndex, next.measures.length - 1)); }
  function openInScore() {
    onOpenXml?.({ xml, title: state.title, state });
    setStatus("Đã mở bản soạn vào khuông nhạc chính");
  }
  function playOnScore() {
    if (onPlayXml) {
      onPlayXml({ xml, title: state.title, state, playbackTimeline: hybridPlaybackTimeline, source: HYBRID_PLAYBACK_FROM_EDITED_SCORE_VERSION });
      setStatus(`Đang phát score vừa sửa: ${hybridPlaybackTimeline.noteOnCount} noteOn · MusicXML ${hybridRoundTripReport.ok ? "OK" : "cần kiểm tra"}`);
      return;
    }
    openInScore();
    setStatus("Đã mở bản soạn. Hãy bấm Phát ở khuông chính nếu bản này chưa chạy tự động.");
  }
  function clearAllNotes() {
    const noteCount = validateComposerState(state).noteCount || 0;
    const ok = window.confirm(`Xóa toàn bộ nốt/nghỉ đang soạn (${noteCount} nốt)? Hành động này có thể Undo.`);
    if (!ok) return;
    const next = {
      ...state,
      measures: state.measures.map((m) => ({
        ...m,
        events: { 1: [], 2: [] }
      }))
    };
    commit(next, "Xóa toàn bộ nốt");
    setMeasureIndex(0);
    setStaff(1);
    setVisualSelection({ measureIndex: 0, staff: 1, eventIndex: null });
    setStatus("Đã xóa toàn bộ nốt/nghỉ trong bản soạn. Có thể Undo nếu cần.");
  }
  async function saveToLibrary() { await onSaveXml?.({ xml, title: state.title, state }); setStatus("Đã lưu bản soạn vào thư viện"); }


  function patchMeasureStructureAt(sourceState, targetMeasure, patch) {
    const next = cloneComposerState(sourceState);
    const idx = Math.max(0, Math.min((next.measures || []).length - 1, Number(targetMeasure) || 0));
    const measure = next.measures[idx];
    if (!measure) return next;
    measure.structure = { ...(measure.structure || {}), ...patch };
    return next;
  }

  function applyPaletteTool(tool, drop = null) {
    const canonicalTool = canonicalPaletteTool(tool);
    if (!canonicalTool || !canonicalTool.type) return;
    const inputState = paletteToolToInputState(canonicalTool);
    if (inputState?.durationId) setDurationId(inputState.durationId);

    const command = hybridCommandFromPaletteTool(canonicalTool, {
      measureIndex: drop?.measureIndex ?? measureIndex,
      staff: drop?.staff ?? staff,
      eventIndex: Number.isInteger(drop?.eventIndex) ? drop.eventIndex : (Number.isInteger(visualSelection?.eventIndex) ? visualSelection.eventIndex : null),
      insertIndex: Number.isInteger(drop?.insertIndex) ? drop.insertIndex : null,
      pitch: Number.isFinite(drop?.pitch) ? drop.pitch : pitch,
      durationId: inputState?.durationId || durationId,
      beatRatio: drop?.beatRatio,
      tick: Number.isFinite(Number(drop?.tick)) ? Number(drop.tick) : null,
      source: drop?.source || `professional-palette-v187-${canonicalTool.type}`
    });

    const reliability = getHybridPaletteReliability(canonicalTool, command, state);
    if (!reliability.canApply || command.type === "palette.unsupported") {
      setStatus(`Palette v187: ${canonicalTool.label || canonicalTool.type} chưa an toàn để áp dụng · ${reliability.reason || command.reason || "disabled"}`);
      return { ok: false, command, reliability };
    }

    const result = applyHybridComposerCommand(state, command);
    if (!result?.ok) {
      setStatus(`Palette v187: ${canonicalTool.label || canonicalTool.type} không áp dụng được · ${result?.error || "unknown"}`);
      return result;
    }

    const targetMeasure = Number.isInteger(result.command?.measureIndex) ? result.command.measureIndex : (drop?.measureIndex ?? measureIndex);
    const targetStaff = result.command?.staff || drop?.staff || staff;
    const eventIndex = Number.isInteger(result.command?.eventIndex)
      ? result.command.eventIndex
      : (result.action === "note.insert" || result.action === "rest.insert")
        ? Math.max(0, (result.state?.measures?.[targetMeasure]?.events?.[targetStaff]?.length || 1) - 1)
        : (Number.isInteger(drop?.eventIndex) ? drop.eventIndex : visualSelection?.eventIndex ?? null);
    const sel = { measureIndex: targetMeasure, staff: targetStaff, eventIndex };
    commit(result.state, `Professional Palette v187: ${canonicalTool.label || canonicalTool.value || canonicalTool.type}`);
    setMeasureIndex(sel.measureIndex);
    setStaff(sel.staff);
    if (Number.isFinite(result.command?.pitch)) setPitch(result.command.pitch);
    setVisualSelection(sel);
    setStatus(`Palette v187: ${canonicalTool.label || canonicalTool.type} → ${result.action} · ${reliability.status.toUpperCase()} · ô ${sel.measureIndex + 1} · staff ${sel.staff}`);
    window.__PIANO_SCORE_LAST_ANCHOR__ = makeAnchorDebugPayload({ ...sel, pitch: Number.isFinite(result.command?.pitch) ? result.command.pitch : pitch });
    return { ...result, selection: sel };
  }

  function handlePaletteDropOnScore(drop = {}) {
    const canonicalDropTool = canonicalPaletteTool(drop.tool);
    const scoreSafeDrop = normalizeScoreInteractionDropPayload(state, canonicalDropTool, drop);
    const realWorldDrop = normalizeRealWorldDropPayload(state, scoreSafeDrop.tool || canonicalDropTool, scoreSafeDrop);
    const symbolSafeDrop = normalizeSymbolDropPayload(state, realWorldDrop.tool, realWorldDrop);
    drop = symbolSafeDrop;
    const { measureIndex: dropMeasureIndex, staff: dropStaff, eventIndex, insertIndex, pitch: dropPitch, pitchInfo } = drop;
    const target = {
      ...drop,
      measureIndex: Number.isFinite(dropMeasureIndex) ? dropMeasureIndex : (visualSelection?.measureIndex ?? measureIndex),
      staff: dropStaff || staff,
      eventIndex: Number.isFinite(eventIndex) ? eventIndex : null,
      insertIndex: Number.isFinite(insertIndex) ? insertIndex : (Number.isFinite(eventIndex) ? eventIndex : null),
      pitch: Number.isFinite(dropPitch) ? dropPitch : pitch,
      pitchInfo
    };
    setMeasureIndex(target.measureIndex);
    setStaff(target.staff);
    setPitch(target.pitch);
    setVisualSelection({ measureIndex: target.measureIndex, staff: target.staff, eventIndex: target.eventIndex });
    applyPaletteTool(canonicalDropTool, target);
    const decorated = decoratePaletteToolForPlacement(canonicalDropTool);
    // v176.3: MuseScore-like tool lifecycle. Note/rest tools remain armed for
    // continuous note-entry; all structure/attachment/direction symbols are one-shot.
    const keepActive = shouldKeepMuseScoreToolActive(decorated || canonicalDropTool, drop);
    setActivePaletteTool(keepActive ? canonicalDropTool : null);
  }

  async function importMusicXmlForEditing(file) {
    if (!file) return;
    try {
      setStatus("Đang import MusicXML vào Composer...");
      const { xml: importedXml, name } = await readComposerImportFile(file);
      const { state: parsedState, report } = importMusicXmlToComposerState(importedXml, { title: name.replace(/\.(musicxml|xml|mxl)$/i, "") });
      const importedState = {
        ...parsedState,
        importMeta: { ...(parsedState.importMeta || {}), originalXml: importedXml, sourceFileName: name, importedAt: new Date().toISOString() }
      };
      reset(importedState, "Import MusicXML");
      setComposerOpen(true);
      setMeasureIndex(0);
      setStaff(1);
      setVisualSelection({ measureIndex: 0, staff: 1, eventIndex: null });
      setImportReport({ ...report, fileName: name });
      onOpenXml?.({ xml: exportComposerToMusicXml(importedState), title: importedState.title, state: importedState });
      setStatus(`Đã import ${name}: ${report.measures} ô · ${report.noteCount} nốt · nhịp ${report.timeSignature}`);
      onLog?.(`COMPOSER IMPORT MUSICXML V48: ${name}`);
    } catch (err) {
      console.error(err);
      setStatus(`Lỗi import MusicXML: ${err?.message || err}`);
      alert(`Không import được MusicXML: ${err?.message || err}`);
    }
  }

  function flushPendingChord(reason = "midi") {
    const buf = pendingChordRef.current;
    if (buf.timer) clearTimeout(buf.timer);
    pendingChordRef.current = createPendingChordBuffer();
    if (!buf.pitches?.length) return;
    const next = addChordEventToComposer(stateRef.current, { measureIndex: measureIndexRef.current, staff: buf.staff || staffRef.current, pitches: buf.pitches, durationId: durationIdRef.current, notation: notationRef.current });
    commitRef.current(next, `${reason}: nhập hợp âm MIDI`);
    setStatus(`${reason}: đã nhập ${buf.pitches.map(midiToLabel).join("+")} vào ô ${measureIndexRef.current + 1}`);
  }

  function handleComposerMidiNoteOn({ midi, velocity = 90 }) {
    const note = Number(midi);
    if (!Number.isFinite(note)) return;
    const settings = midiSettingsRef.current;
    const targetStaff = staffForMidi(note, { autoStaff: settings.autoStaff, selectedStaff: staffRef.current, splitPoint: settings.splitPoint });
    if (settings.echoSound) beep(note, 90);
    if (settings.mode === "record" || recording) {
      liveHeldRef.current.set(note, { startedAt: performance.now(), staff: targetStaff, velocity });
      setStatus(`REC: ${midiToLabel(note)} (${targetStaff === 1 ? "tay phải" : "tay trái"})`);
      return;
    }
    const now = performance.now();
    const current = pendingChordRef.current;
    if (current.timer && current.staff !== targetStaff) flushPendingChord("MIDI");
    const updated = addMidiToPendingChord(pendingChordRef.current, { midi: note, staff: targetStaff, now, chordWindowMs: settings.chordWindowMs });
    if (updated.timer) clearTimeout(updated.timer);
    updated.timer = setTimeout(() => flushPendingChord("MIDI step"), settings.chordWindowMs);
    pendingChordRef.current = updated;
    setStaff(targetStaff); setPitch(note);
    setStatus(`MIDI step: chờ hợp âm ${updated.pitches.map(midiToLabel).join("+")}`);
  }
  function handleComposerMidiNoteOff({ midi }) {
    const note = Number(midi);
    const held = liveHeldRef.current.get(note);
    if (!held) return;
    liveHeldRef.current.delete(note);
    const settings = midiSettingsRef.current;
    if (settings.mode !== "record" && !recording) return;
    const elapsed = Math.max(60, performance.now() - held.startedAt);
    const qDuration = settings.quantize ? nearestDurationIdFromMs(elapsed, stateRef.current.tempo) : durationIdRef.current;
    const next = addChordEventToComposer(stateRef.current, { measureIndex: measureIndexRef.current, staff: held.staff, pitches: [note], durationId: qDuration, velocity: held.velocity, notation: notationRef.current });
    commitRef.current(next, "Live MIDI record");
    setStatus(`REC: đã ghi ${midiToLabel(note)} · ${qDuration}`);
  }

  async function connectComposerMidi() {
    if (!midiBridgeRef.current) {
      midiBridgeRef.current = new WebMidiBridge({ audioEngine: null, onStatus: (msg) => setMidiStatus(msg), onNoteOn: handleComposerMidiNoteOn, onNoteOff: handleComposerMidiNoteOff, onPedal: ({ on }) => setStatus(on ? "Composer MIDI pedal ON" : "Composer MIDI pedal OFF") });
    } else {
      midiBridgeRef.current.onNoteOn = handleComposerMidiNoteOn;
      midiBridgeRef.current.onNoteOff = handleComposerMidiNoteOff;
      midiBridgeRef.current.audioEngine = null;
      midiBridgeRef.current.onStatus = (msg) => setMidiStatus(msg);
    }
    const res = await midiBridgeRef.current.connect();
    setMidiConnected(Boolean(res?.ok));
    if (res?.ok) setStatus("Composer MIDI đã kết nối: bấm đàn để nhập nốt");
  }
  function disconnectComposerMidi() {
    try { midiBridgeRef.current?.disconnect?.(); } catch {}
    setMidiConnected(false); setMidiStatus("Composer MIDI đã ngắt"); liveHeldRef.current.clear(); flushPendingChord("MIDI"); setRecording(false);
  }
  function toggleRecord() {
    const next = !recording;
    setRecording(next);
    setMidiSettings((old) => ({ ...old, mode: next ? "record" : "step" }));
    liveHeldRef.current.clear();
    if (next && midiSettings.metronome) startMetronome(); else stopMetronome();
    setStatus(next ? "Đang ghi live record: bấm và thả phím để ghi duration" : "Đã dừng live record");
  }
  function startMetronome() { stopMetronome(); const interval = Math.max(240, Math.round(60000 / Math.max(30, Number(stateRef.current.tempo || 90)))); metronomeRef.current = setInterval(() => beep(84, 45), interval); beep(84, 45); }
  function stopMetronome() { if (metronomeRef.current) clearInterval(metronomeRef.current); metronomeRef.current = null; }

  useEffect(() => {
    function onCommandKeyDown(e) {
      const tag = String(e.target?.tagName || "").toLowerCase();
      if (["input", "textarea", "select"].includes(tag)) return;
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (ctrl && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); return; }
      if (ctrl && e.key.toLowerCase() === "c") { e.preventDefault(); runHybridEditingCommand({ type: "selection.copy" }); return; }
      if (ctrl && e.key.toLowerCase() === "v") { e.preventDefault(); runHybridEditingCommand({ type: "selection.paste" }); return; }
      if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); runHybridEditingCommand({ type: "selection.delete" }); return; }
      if (e.key === "ArrowUp") { e.preventDefault(); runHybridEditingCommand({ type: "selection.transpose.up", semitones: e.shiftKey ? 12 : 1 }); return; }
      if (e.key === "ArrowDown") { e.preventDefault(); runHybridEditingCommand({ type: "selection.transpose.down", semitones: e.shiftKey ? 12 : 1 }); return; }
      if (e.key === "ArrowLeft") { e.preventDefault(); runHybridEditingCommand({ type: "selection.nudge.left" }); return; }
      if (e.key === "ArrowRight") { e.preventDefault(); runHybridEditingCommand({ type: "selection.nudge.right" }); return; }
    }
    window.addEventListener("keydown", onCommandKeyDown);
    return () => window.removeEventListener("keydown", onCommandKeyDown);
  }, [state, visualSelection, multiSelection, editingClipboard, measureIndex, staff, durationId, pitch, notation, commandClipboard, canUndo, canRedo]);

  const printNow = () => printComposerScore({ openInScore, setStatus });

  function exportScoreV172(format = "svg") {
    try {
      const base = { format, filename: state.title || "score", pagePreset: layout.pagePreset, orientation: layout.orientation };
      if (format === "svg") {
        const artifact = buildScoreSvgDocument(state, base);
        downloadTextArtifact(artifact);
        setStatus(`Export SVG: ${artifact.bytes} bytes · ${artifact.context.audit.pageCount} trang`);
        return;
      }
      if (format === "pdf") {
        const artifact = buildScorePdfDocument(state, base);
        downloadTextArtifact(artifact);
        setStatus(`Export PDF: ${artifact.bytes} bytes · ${artifact.context.audit.pageCount} trang`);
        return;
      }
      if (format === "png") {
        const plan = buildPngExportPlan(state, base);
        downloadPngFromSvgInBrowser(plan.svgText, plan.filename, plan.scale)
          .then((res) => setStatus(`Export PNG: ${res.width}×${res.height}px`))
          .catch((err) => setStatus(`Không export PNG được: ${err?.message || err}. Đã tạo SVG source ${plan.sourceSvgBytes} bytes.`));
        return;
      }
      const artifact = buildExportArtifact(state, base);
      downloadTextArtifact(artifact);
      setStatus(`Export ${format}: ${artifact.bytes} bytes`);
    } catch (err) {
      console.error(err);
      setStatus(`Lỗi export: ${err?.message || err}`);
    }
  }

  if (!workspaceMode && !composerExpanded) {
    return (
      <div className="composer-panel side-section composer-section composer-pro-v49 composer-collapsed">
        <div className="composer-collapsed-head">
          <div>
            <b>🎼 Score Studio Pro v60</b>
            <span>{state.title || "Bản nhạc tự soạn"} · {state.measures.length} ô · {state.timeSignature} · {validation.noteCount} nốt</span>
            <em>{pageSize.label} · {layout.measuresPerLine} ô/dòng · {layout.viewMode === "page" ? "Page view" : "Continuous"}</em>
          </div>
          <button className="premium-important-btn" onClick={() => setComposerOpen(true)}>Mở Score Studio Pro</button>
        </div>
        <div className="composer-collapsed-actions">
          <button className="premium-important-btn" onClick={() => { setComposerOpen(true); setTimeout(startBlankScore, 0); }}>🎼 Bắt đầu soạn</button>
          <label className="composer-import-file-btn compact">📥 Import XML<input type="file" accept=".xml,.musicxml,.mxl" onChange={(e) => importMusicXmlForEditing(e.target.files?.[0]).finally(() => { e.target.value = ""; })} /></label>
          <button className="play premium-important-btn" onClick={playOnScore}>▶ Phát trên khuông</button>
          <button onClick={printNow}>In / PDF</button>
        </div>
        <div className="mini-status">Score Studio Pro đang thu gọn để không chiếm menu. Bấm “Mở Score Studio Pro” khi cần soạn/sửa bản nhạc.</div>
      </div>
    );
  }

  if (workspaceMode) {
    return (
      <div className={`composer-panel composer-workspace-clean-v86 ${composerUiPolishClassNames({ workspaceMode: true })}`}>
        <div className="composer-v86-commandbar">
          <div className="composer-v86-titlebox">
            <b>{state.title || "Bản nhạc tự soạn"}</b>
            <span>{state.measures.length} ô · {state.timeSignature} · tempo {state.tempo} · {validation.noteCount} nốt</span>
          </div>
          <div className="composer-v86-actions">
            <button className="premium-important-btn" onClick={startBlankScore}>Bản mới</button>
            <label className="composer-import-file-btn compact">Import<input type="file" accept=".xml,.musicxml,.mxl" onChange={(e) => importMusicXmlForEditing(e.target.files?.[0]).finally(() => { e.target.value = ""; })} /></label>
            <button className="play premium-important-btn" onClick={playOnScore}>▶ Phát</button>
            <button onClick={openInScore}>Mở khuông</button>
            <button onClick={saveToLibrary}>Lưu</button>
            <button onClick={() => downloadMusicXml(xml, `${state.title || "composer"}.musicxml`)}>Export XML</button>
            <button onClick={() => exportScoreV172("svg")}>SVG</button>
            <button onClick={() => exportScoreV172("pdf")}>PDF</button>
            <button onClick={() => exportScoreV172("png")}>PNG</button>
            <button onClick={undo} disabled={!canUndo}>Undo</button>
            <button onClick={redo} disabled={!canRedo}>Redo</button>
          </div>
        </div>

        <div className="composer-v86-meta-strip">
          <label>Tên<input value={state.title} onChange={(e) => updateMeta({ title: e.target.value })} /></label>
          <label>Tempo<input type="number" min="30" max="240" value={state.tempo} onChange={(e) => updateMeta({ tempo: Number(e.target.value) })} /></label>
          <label>Nhịp<select value={state.timeSignature} onChange={(e) => updateMeta({ timeSignature: e.target.value })}>{TIME_SIGNATURES.map((t) => <option key={t.id} value={t.id}>{t.id}</option>)}</select></label>
          <label>Ô<select value={measureIndex} onChange={(e) => setMeasureIndex(Number(e.target.value))}>{state.measures.map((m, i) => <option key={m.number} value={i}>Ô {i + 1}</option>)}</select></label>
          <label>Staff<select value={staff} onChange={(e) => setStaff(Number(e.target.value))}>{STAFF_OPTIONS.map((st) => <option key={st.id} value={st.id}>{st.label}</option>)}</select></label>
          <label>Trường độ<select value={durationId} onChange={(e) => setDurationId(e.target.value)}>{Object.entries(durationGroups).map(([group, items]) => <optgroup key={group} label={group}>{items.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</optgroup>)}</select></label>
          <label>Nốt<select value={pitch} onChange={(e) => setPitch(Number(e.target.value))}>{NOTE_PICKER.map((m) => <option key={m} value={m}>{midiToLabel(m)}</option>)}</select></label>
        </div>

        <div className="composer-v186-healthbar" aria-label="Composer health v186">
          {hybridUiHealth.badges.map((badge) => <span key={badge.id} className={`composer-v186-badge ${badge.tone}`}>{badge.label}</span>)}
          <span className="composer-v186-badge ready">{hybridEditingSummary.selectedEvents} selected</span>
          <span className={`composer-v186-badge ${hybridEditingSummary.hasClipboard ? "ready" : "partial"}`}>clipboard {hybridEditingSummary.clipboardEvents}</span>
          <small>{HYBRID_MUSICXML_ROUNDTRIP_VERSION} · {HYBRID_PLAYBACK_FROM_EDITED_SCORE_VERSION} · {HYBRID_COMPOSER_UI_POLISH_VERSION} · {HYBRID_EDITING_WORKFLOW_VERSION}</small>
        </div>

        <div className="composer-v86-note-actions">
          <button className="premium-important-btn" onClick={addNote}>+ Nốt</button>
          <button onClick={addChord}>+ Hợp âm</button>
          <button onClick={addRest}>+ Nghỉ</button>
          <button onClick={() => runHybridEditingCommand({ type: "selection.delete" })}>Xóa chọn</button>
          <button onClick={() => runHybridEditingCommand({ type: "selection.copy" })}>Copy</button>
          <button onClick={() => runHybridEditingCommand({ type: "selection.paste" })} disabled={!editingClipboard}>Paste</button>
          <button onClick={() => runHybridEditingCommand({ type: "measure.duplicate" })}>Nhân đôi ô</button>
          <button onClick={() => runHybridEditingCommand({ type: "measure.clear", staff: "both" })}>Clear ô</button>
          <button className="danger-icon" onClick={clearAllNotes}>Xóa tất cả</button>
          <button onClick={() => runHybridEditingCommand({ type: "measure.insert.after" })}>+ Ô nhịp</button>
          <button onClick={() => runHybridEditingCommand({ type: "measure.delete" })} disabled={state.measures.length <= 1}>Xóa ô</button>
          <label><input type="checkbox" checked={directStaffEntry} onChange={(e) => setDirectEntryEnabled(e.target.checked)} /> Click nhập nốt</label>
        </div>

        {importReport ? <div className="composer-v86-import-report">
          <b>Import OK:</b> {importReport.fileName || importReport.title} · {importReport.measures} ô · {importReport.noteCount} nốt
          <button onClick={() => downloadComposerImportReport(importReport, `${state.title || "composer"}-import-report.json`)}>Report</button>
        </div> : null}

        <div className="composer-v86-score-paper">
          <ComposerVisualEditor
            state={state}
            selection={visualSelection}
            onSelectionChange={(sel) => {
              setVisualSelection(sel);
              setMultiSelection([]);
              if (Number.isInteger(sel.measureIndex)) setMeasureIndex(sel.measureIndex);
              if (sel.staff) setStaff(sel.staff);
            }}
            onCommit={commit}
            clipboard={measureClipboard}
            onClipboardChange={setMeasureClipboard}
            onAddNote={addNote}
            onAddRest={addRest}
            onApplyNotation={applyNotation}
            onStatus={setStatus}
            directStaffEntry={directStaffEntry}
            activePaletteTool={activePaletteTool}
            onPaletteDrop={handlePaletteDropOnScore}
            onDirectStaffEntry={addDirectStaffNote}
          />
        </div>

        <div className="composer-model-audit-v116">
          <b>Score Model v116</b>
          <span>{scoreModelAudit.ok ? "OK" : "Có lỗi"} · {scoreModelAudit.measureCount} ô · {scoreModelAudit.partCount} part · {scoreModelAudit.issues.length} issue</span>
        </div>

        <div className="composer-model-audit-v116 hybrid-composer-v180-status" data-hybrid-composer-version={HYBRID_COMPOSER_VERSION}>
          <b>Hybrid MusicXML/MEI {HYBRID_PALETTE_COMMAND_VERSION}</b>
          <span>{hybridComposerSummary.ok ? "OK" : "Cần kiểm tra"} · {hybridComposerSummary.notes} nốt · {hybridComposerSummary.rests} nghỉ · {hybridComposerSummary.readyPalettes} palette ready · {hybridComposerSummary.partialPalettes} partial · MusicXML {hybridComposerSummary.musicXmlBytes} bytes · professional palette đang đi qua hybrid command</span>
        </div>

        <div className="composer-v86-docks">
          <details open>
            <summary>Anchor / Drop Engine v133</summary>
            <ComposerAnchorDebugPanel activeTool={activePaletteTool} />
          </details>
          <details open>
            <summary>Professional Core v122–v128</summary>
            <ComposerProfessionalRoadmapPanel
              state={state}
              selection={visualSelection}
              layout={layout}
              onStatus={setStatus}
            />
          </details>
          <details>
            <summary>Inspector / thuộc tính nốt</summary>
            <ComposerInspectorPanel
              state={state}
              selection={visualSelection}
              onCommit={commit}
              onSelectionChange={(sel) => {
                setVisualSelection(sel);
                if (Number.isInteger(sel.measureIndex)) setMeasureIndex(sel.measureIndex);
                if (sel.staff) setStaff(sel.staff);
              }}
              onStatus={setStatus}
            />
          </details>
          <details>
            <summary>Layout / in ấn</summary>
            <div className="composer-layout-grid compact-v86">
              <label>View<select value={layout.viewMode} onChange={(e) => updateLayout({ viewMode: e.target.value })}><option value="page">Page view</option><option value="continuous">Continuous</option></select></label>
              <label>Khổ giấy<select value={layout.pagePreset} onChange={(e) => updateLayout({ pagePreset: e.target.value })}>{Object.values(PAGE_PRESETS).map((pg) => <option key={pg.id} value={pg.id}>{pg.label}</option>)}</select></label>
              <label>Ô/dòng<select value={layout.measuresPerLine} onChange={(e) => updateLayout({ measuresPerLine: Number(e.target.value) })}>{MEASURES_PER_LINE_OPTIONS.map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
              <button onClick={printNow}>In / PDF</button>
              <button onClick={() => downloadPrintPackage({ xml, title: state.title, layout })}>Print package</button>
            </div>
          </details>
          <details>
            <summary>MusicXML validate / diff / playback semantics</summary>
            <ComposerRoundTripPanel state={state} xml={xml} importReport={importReport} onStatus={setStatus} />
            <ComposerPlaybackSemanticsPanel state={state} onStatus={setStatus} />
          </details>
          <details>
            <summary>MIDI input</summary>
            <div className="composer-midi-actions">
              <button className={midiConnected ? "" : "premium-important-btn"} onClick={midiConnected ? disconnectComposerMidi : connectComposerMidi}>{midiConnected ? "Ngắt MIDI" : "Kết nối MIDI"}</button>
              <button className={recording ? "danger-icon" : ""} onClick={toggleRecord}>{recording ? "■ Dừng ghi" : "● Live record"}</button>
              <button onClick={() => flushPendingChord("MIDI step")}>Chốt hợp âm</button>
            </div>
            <div className="mini-status">{midiStatus}</div>
          </details>
        </div>

        <div className={validation.ok ? "composer-status ok" : "composer-status warn"}>{validation.ok ? `Sẵn sàng · ${historyStatus.lastAction}` : validation.warnings.join(" · ")}</div>
        <div className="mini-status">{status}</div>
      </div>
    );
  }

  return (
    <div className={`composer-panel side-section composer-section composer-pro-v47 composer-pro-v49 ${workspaceMode ? "composer-workspace-mode-v86" : ""}`}>
      <div className="composer-hero composer-hero-v49">
        <div><b>Score Studio Pro — Complete Notation, Songbook & Performance Studio</b>
        <span>Soạn nhạc, chỉnh sửa MusicXML, tự kiểm tra nhịp/rest, repeat/ending/key/clef, bố cục trang, in/PDF và luyện ngay trong cùng một studio.</span></div>
        {!workspaceMode ? <button onClick={() => setComposerOpen(false)}>Thu gọn Studio</button> : null}
      </div>

      <div className="composer-primary-actions composer-start-row">
        <button className="premium-important-btn" onClick={startBlankScore}>🎼 Bắt đầu soạn / mở khuông trống</button>
        <label className="composer-import-file-btn">📥 Import MusicXML để sửa<input type="file" accept=".xml,.musicxml,.mxl" onChange={(e) => importMusicXmlForEditing(e.target.files?.[0]).finally(() => { e.target.value = ""; })} /></label>
        <button className="play premium-important-btn" onClick={playOnScore}>▶ Phát trên khuông</button>
        <button onClick={() => { openInScore(); setTimeout(() => onStartPractice?.(), 220); }}>Luyện bài này</button>
      </div>
      {importReport ? <div className="composer-import-report">
        <b>Import Report v{COMPOSER_MUSICXML_IMPORTER_VERSION}</b>
        <span>{importReport.fileName || importReport.title}</span>
        <span>{importReport.measures} ô · {importReport.noteCount} nốt · {importReport.timeSignature} · tempo {importReport.tempo}</span>
        {importReport.warnings?.length ? <em>{importReport.warnings.join(" · ")}</em> : <em>Đã chuyển thành Composer State để sửa/export/luyện.</em>}
        <button onClick={() => downloadComposerImportReport(importReport, `${state.title || "composer"}-import-report.json`)}>Tải report</button>
      </div> : null}
      <BlankStaffPreview measures={state.measures.length} />

      <div className="composer-grid composer-meta-grid">
        <label>Tên bản nhạc<input value={state.title} onChange={(e) => updateMeta({ title: e.target.value })} /></label>
        <label>Composer<input value={state.composer} onChange={(e) => updateMeta({ composer: e.target.value })} /></label>
        <label>Tempo<input type="number" min="30" max="240" value={state.tempo} onChange={(e) => updateMeta({ tempo: Number(e.target.value) })} /></label>
        <label>Nhịp<select value={state.timeSignature} onChange={(e) => updateMeta({ timeSignature: e.target.value })}>{TIME_SIGNATURES.map((t) => <option key={t.id} value={t.id}>{t.id}</option>)}</select></label>
      </div>

      <div className="composer-layout-card">
        <div className="composer-layout-head">
          <div><b>📄 Layout / Page / Print v{COMPOSER_LAYOUT_VERSION}</b><span>{pageSize.label} · {layout.measuresPerLine} ô mỗi dòng · staff {layout.staffSize}mm</span></div>
          <div className="composer-layout-actions"><button onClick={printNow}>In / Xuất PDF</button><button onClick={() => downloadPrintPackage({ xml, title: state.title, layout })}>Tải print package</button><button onClick={() => exportScoreV172("svg")}>SVG</button><button onClick={() => exportScoreV172("pdf")}>PDF</button><button onClick={() => exportScoreV172("png")}>PNG</button></div>
        </div>
        <div className="composer-layout-grid">
          <label>View<select value={layout.viewMode} onChange={(e) => updateLayout({ viewMode: e.target.value })}><option value="page">Page view</option><option value="continuous">Continuous</option></select></label>
          <label>Khổ giấy<select value={layout.pagePreset} onChange={(e) => updateLayout({ pagePreset: e.target.value })}>{Object.values(PAGE_PRESETS).map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label>
          <label>Hướng<select value={layout.orientation} onChange={(e) => updateLayout({ orientation: e.target.value })}><option value="portrait">Dọc</option><option value="landscape">Ngang</option></select></label>
          <label>Ô/dòng<select value={layout.measuresPerLine} onChange={(e) => updateLayout({ measuresPerLine: Number(e.target.value) })}>{MEASURES_PER_LINE_OPTIONS.map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
          <label>Staff mm<input type="number" min="4.5" max="10" step="0.1" value={layout.staffSize} onChange={(e) => updateLayout({ staffSize: Number(e.target.value) })} /></label>
          <label>Lề mm<input type="number" min="5" max="30" value={layout.pageMarginMm} onChange={(e) => updateLayout({ pageMarginMm: Number(e.target.value) })} /></label>
          <label>Khoảng hệ mm<input type="number" min="6" max="24" value={layout.systemDistanceMm} onChange={(e) => updateLayout({ systemDistanceMm: Number(e.target.value) })} /></label>
        </div>
        <div className="composer-midi-toggles">
          <label><input type="checkbox" checked={layout.showTitle} onChange={(e) => updateLayout({ showTitle: e.target.checked })} /> Hiện tiêu đề</label>
          <label><input type="checkbox" checked={layout.showComposer} onChange={(e) => updateLayout({ showComposer: e.target.checked })} /> Hiện tác giả</label>
        </div>
        <div className="composer-page-preview" style={{ aspectRatio: `${pageSize.width} / ${pageSize.height}` }}>
          <div className="composer-page-title">{layout.showTitle ? state.title : ""}</div>
          <div className="composer-page-lines">{Array.from({ length: Math.min(6, Math.ceil(state.measures.length / Math.max(1, layout.measuresPerLine))) }, (_, row) => <div key={row}>{Array.from({ length: Math.min(layout.measuresPerLine, Math.max(1, state.measures.length - row * layout.measuresPerLine)) }, (_, i) => <span key={i}>Ô {row * layout.measuresPerLine + i + 1}</span>)}</div>)}</div>
        </div>
      </div>

      <div className="composer-midi-card">
        <div className="composer-midi-head"><b>🎹 MIDI Input</b><span>{midiSummary.status}</span></div>
        <div className="composer-midi-actions">
          <button className={midiConnected ? "" : "premium-important-btn"} onClick={midiConnected ? disconnectComposerMidi : connectComposerMidi}>{midiConnected ? "Ngắt MIDI" : "Kết nối MIDI"}</button>
          <button className={recording ? "danger-icon" : ""} onClick={toggleRecord}>{recording ? "■ Dừng ghi" : "● Live record"}</button>
          <button onClick={() => flushPendingChord("MIDI step")}>Chốt hợp âm</button>
        </div>
        <div className="composer-midi-grid">
          <label>Chế độ<select value={midiSettings.mode} onChange={(e) => { setMidiSettings((old) => ({ ...old, mode: e.target.value })); setRecording(e.target.value === "record"); }}><option value="step">Step input</option><option value="record">Live record</option></select></label>
          <label>Split point<select value={midiSettings.splitPoint} onChange={(e) => setMidiSettings((old) => ({ ...old, splitPoint: Number(e.target.value) }))}>{[55, 57, 60, 62, 64].map((m) => <option key={m} value={m}>{midiToLabel(m)}</option>)}</select></label>
          <label>Chord window<input type="number" min="30" max="240" value={midiSettings.chordWindowMs} onChange={(e) => setMidiSettings((old) => ({ ...old, chordWindowMs: Number(e.target.value) }))} /></label>
        </div>
        <div className="composer-midi-toggles">
          <label><input type="checkbox" checked={midiSettings.autoStaff} onChange={(e) => setMidiSettings((old) => ({ ...old, autoStaff: e.target.checked }))} /> Tự tách tay</label>
          <label><input type="checkbox" checked={midiSettings.quantize} onChange={(e) => setMidiSettings((old) => ({ ...old, quantize: e.target.checked }))} /> Quantize duration</label>
          <label><input type="checkbox" checked={midiSettings.echoSound} onChange={(e) => setMidiSettings((old) => ({ ...old, echoSound: e.target.checked }))} /> Nghe nốt khi nhập</label>
          <label><input type="checkbox" checked={midiSettings.metronome} onChange={(e) => { const checked = e.target.checked; setMidiSettings((old) => ({ ...old, metronome: checked })); if (recording && checked) startMetronome(); else stopMetronome(); }} /> Metronome ghi</label>
        </div>
        <div className="mini-status">{midiStatus}</div>
      </div>

      <div className="composer-toolbar">
        <label>Ô<select value={measureIndex} onChange={(e) => setMeasureIndex(Number(e.target.value))}>{state.measures.map((m, i) => <option key={m.number} value={i}>Ô {i + 1}</option>)}</select></label>
        <label>Staff<select value={staff} onChange={(e) => setStaff(Number(e.target.value))}>{STAFF_OPTIONS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
        <label>Trường độ<select value={durationId} onChange={(e) => setDurationId(e.target.value)}>{Object.entries(durationGroups).map(([group, items]) => <optgroup key={group} label={group}>{items.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</optgroup>)}</select></label>
        <label>Nốt menu<select value={pitch} onChange={(e) => setPitch(Number(e.target.value))}>{NOTE_PICKER.map((m) => <option key={m} value={m}>{midiToLabel(m)}</option>)}</select></label>
      </div>
      <div className="composer-direct-entry-card">
        <div><b>🎯 Direct Staff Note Entry</b><span>Click lên dòng/khe khuông nhạc để nhập ngay cao độ. Shift-click = thăng, Alt-click = giáng.</span></div>
        <label><input type="checkbox" checked={directStaffEntry} onChange={(e) => setDirectEntryEnabled(e.target.checked)} /> Bật nhập trực tiếp trên khuông</label>
      </div>

      <div className="composer-notation-card">
        <b>Ký hiệu nâng cao cho nốt mới / nốt cuối</b>
        <div className="composer-notation-grid">
          <label>Dynamic<select value={notation.dynamic} onChange={(e) => setNotation((old) => ({ ...old, dynamic: e.target.value }))}>{DYNAMIC_OPTIONS.map((d) => <option key={d || "none"} value={d}>{d || "Không"}</option>)}</select></label>
          <label>Articulation<select value={notation.articulation} onChange={(e) => setNotation((old) => ({ ...old, articulation: e.target.value }))}>{ARTICULATION_OPTIONS.map((a) => <option key={a.id || "none"} value={a.id}>{a.label}</option>)}</select></label>
          <label>Số ngón<input placeholder="1-5" value={notation.fingering} onChange={(e) => setNotation((old) => ({ ...old, fingering: e.target.value }))} /></label>
          <label>Hợp âm<input placeholder="C, Am, G7..." value={notation.chordSymbol} onChange={(e) => setNotation((old) => ({ ...old, chordSymbol: e.target.value }))} /></label>
          <label>Lời/âm tiết<input placeholder="la, quê, hương..." value={notation.lyric} onChange={(e) => setNotation((old) => ({ ...old, lyric: e.target.value }))} /></label>
        </div>
        <div className="composer-midi-toggles notation-toggle-row">
          <label><input type="checkbox" checked={notation.tieStart} onChange={(e) => setNotation((old) => ({ ...old, tieStart: e.target.checked }))} /> Tie start</label>
          <label><input type="checkbox" checked={notation.tieStop} onChange={(e) => setNotation((old) => ({ ...old, tieStop: e.target.checked }))} /> Tie stop</label>
          <label><input type="checkbox" checked={notation.slurStart} onChange={(e) => setNotation((old) => ({ ...old, slurStart: e.target.checked }))} /> Slur start</label>
          <label><input type="checkbox" checked={notation.slurStop} onChange={(e) => setNotation((old) => ({ ...old, slurStop: e.target.checked }))} /> Slur stop</label>
        </div>
      </div>


      <ComposerSmartStructurePanel
        state={state}
        onCommit={commit}
        onStatus={setStatus}
        directStaffEntry={directStaffEntry}
        onDirectStaffEntry={addDirectStaffNote}
      />

      <ComposerAdvancedNotationPanel
        state={state}
        selection={visualSelection}
        onCommit={commit}
        onStatus={setStatus}
        directStaffEntry={directStaffEntry}
        onDirectStaffEntry={addDirectStaffNote}
      />

      <ComposerOsmdPreviewBridge
        state={state}
        enabled={composerExpanded}
        zoom={0.76}
        onStatus={setStatus}
      />

      <ComposerRoundTripPanel
        state={state}
        xml={xml}
        importReport={importReport}
        onStatus={setStatus}
      />

      <ComposerProfessionalPalette
        activeTool={activePaletteTool}
        onSelectTool={(tool) => {
          const canonicalTool = canonicalPaletteTool(tool);
          const inputState = paletteToolToInputState(canonicalTool);
          if (inputState?.durationId) setDurationId(inputState.durationId);
          setActivePaletteTool(canonicalTool);
        }}
        onClearTool={() => setActivePaletteTool(null)}
        onStatus={setStatus}
      />

      <ComposerPlaybackSemanticsPanel
        state={state}
        onStatus={setStatus}
      />

      <ComposerInspectorPanel
        state={state}
        selection={visualSelection}
        onCommit={commit}
        onSelectionChange={(sel) => {
          setVisualSelection(sel);
          setMultiSelection([]);
          if (Number.isInteger(sel.measureIndex)) setMeasureIndex(sel.measureIndex);
          if (sel.staff) setStaff(sel.staff);
        }}
        onStatus={setStatus}
      />

      <ComposerVisualEditor
        state={state}
        selection={visualSelection}
        onSelectionChange={(sel) => {
          setVisualSelection(sel);
          setMultiSelection([]);
          if (Number.isInteger(sel.measureIndex)) setMeasureIndex(sel.measureIndex);
          if (sel.staff) setStaff(sel.staff);
        }}
        onCommit={commit}
        clipboard={measureClipboard}
        onClipboardChange={setMeasureClipboard}
        onAddNote={addNote}
        onAddRest={addRest}
        onApplyNotation={applyNotation}
        onStatus={setStatus}
        directStaffEntry={directStaffEntry}
        onDirectStaffEntry={addDirectStaffNote}
      />

      <ScoreStudioProSuitePanel
        state={state}
        xml={xml}
        selection={visualSelection}
        onCommit={commit}
        onSelectionChange={(sel) => {
          setVisualSelection(sel);
          setMultiSelection([]);
          if (Number.isInteger(sel.measureIndex)) setMeasureIndex(sel.measureIndex);
          if (sel.staff) setStaff(sel.staff);
        }}
        onStatus={setStatus}
        onPlayXml={onPlayXml}
        onOpenXml={onOpenXml}
        onSaveXml={onSaveXml}
        onStartPractice={onStartPractice}
      />

      <ComposerMuseScoreEditingPanel
        state={state}
        selection={visualSelection}
        onCommit={commit}
        onStatus={setStatus}
      />

      <div className="composer-actions composer-legacy-actions">
        <button className="premium-important-btn" onClick={addNote}>+ Nốt</button>
        <button onClick={addChord}>+ Vào hợp âm</button>
        <button onClick={addRest}>+ Nghỉ</button>
        <button onClick={applyNotation}>Áp dụng ký hiệu vào nốt cuối</button>
        <button onClick={() => runHybridEditingCommand({ type: "selection.delete" })}>Xóa chọn</button><button onClick={() => runHybridEditingCommand({ type: "selection.copy" })}>Copy</button><button onClick={() => runHybridEditingCommand({ type: "selection.paste" })} disabled={!editingClipboard}>Paste</button>
        <button className="danger-icon" onClick={clearAllNotes}>Xóa toàn bộ nốt</button>
        <button onClick={addNewMeasure}>+ Ô nhịp</button>
        <button onClick={() => runHybridEditingCommand({ type: "measure.duplicate" })}>Nhân đôi ô</button>
        <button onClick={() => runHybridEditingCommand({ type: "measure.clear", staff: "both" })}>Clear ô</button>
        <button onClick={removeMeasure} disabled={state.measures.length <= 1}>Xóa ô cuối</button>
        <button onClick={undo} disabled={!canUndo}>Undo</button>
        <button onClick={redo} disabled={!canRedo}>Redo</button>
      </div>

      <div className="composer-score-strip"><b>Tóm tắt ô nhịp</b><span>{state.measures.length} ô · {ts.id} · {validation.noteCount} nốt · {getDuration(durationId).label}</span><div className="composer-measure-list">{state.measures.map((m, i) => <button key={m.number} className={i === measureIndex ? "active" : ""} onClick={() => setMeasureIndex(i)}>Ô {i + 1}</button>)}</div></div>
      <div className="composer-measure-card"><div><b>Ô {measureIndex + 1}</b><span>{getDuration(durationId).label}</span></div><div className="composer-staff-row"><b>Tay phải</b><div>{(state.measures[measureIndex]?.events?.[1] || []).length ? state.measures[measureIndex].events[1].map((ev) => <EventChip key={ev.id} ev={ev} />) : <em>trống</em>}</div></div><div className="composer-staff-row"><b>Tay trái</b><div>{(state.measures[measureIndex]?.events?.[2] || []).length ? state.measures[measureIndex].events[2].map((ev) => <EventChip key={ev.id} ev={ev} />) : <em>trống</em>}</div></div></div>

      <div className="composer-v186-healthbar compact" aria-label="Composer health v186">
        {hybridUiHealth.badges.map((badge) => <span key={badge.id} className={`composer-v186-badge ${badge.tone}`}>{badge.label}</span>)}
      </div>
      <div className="composer-primary-actions">
        <button className="play premium-important-btn" onClick={playOnScore}>▶ Phát trên khuông</button><button onClick={openInScore}>Mở lên khuông</button><button onClick={saveToLibrary}>Lưu thư viện</button><button onClick={() => { openInScore(); setTimeout(() => onStartPractice?.(), 220); }}>Luyện bài này</button><button className="danger-icon" onClick={clearAllNotes}>Xóa toàn bộ nốt</button><button onClick={() => downloadMusicXml(xml, `${state.title || "composer"}.musicxml`)}>Tải MusicXML</button><button onClick={printNow}>In / PDF</button><button onClick={startBlankScore}>Bản mới / khuông trống</button><button onClick={() => setComposerOpen(false)}>Thu gọn</button><label className="composer-import-file-btn compact">Import XML<input type="file" accept=".xml,.musicxml,.mxl" onChange={(e) => importMusicXmlForEditing(e.target.files?.[0]).finally(() => { e.target.value = ""; })} /></label>
      </div>
      <div className={validation.ok ? "composer-status ok" : "composer-status warn"}>{validation.ok ? "MusicXML hợp lệ để mở/lưu/luyện. Bản trống vẫn render được bằng rest tự động." : validation.warnings.join(" · ")}</div>
      <div className="mini-status">{status}</div>
      <div className="phase73-history-status">Undo/Redo v73: {historyStatus.index + 1}/{historyStatus.total} · {historyStatus.lastAction}</div>
    </div>
  );
}
