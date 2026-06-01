// src/composer/ComposerProfessionalEngines.js
// v146 — Hard Composer File Consolidation
// Consolidates former roadmap-only modules:
// - ComposerPageLayoutEngine.js
// - ComposerTransactionEngine.js
// - ComposerInspectorSchema.js
// - ComposerMultiVoicePianoEngine.js
// - ComposerPluginSystem.js
// - ComposerMobileUxEngine.js

import {
  ARTICULATION_OPTIONS,
  DURATION_OPTIONS,
  DYNAMIC_OPTIONS,
  exportComposerToMusicXml,
  cloneComposerState,
  addEventToComposer,
  addMeasure,
  removeLastMeasure
} from "./ComposerEngine.js";
import {
  deleteSelectedComposerEvent,
  updateSelectedComposerEvent
} from "./ComposerCommandSystem.js";

export const COMPOSER_PROFESSIONAL_ENGINES_VERSION = "v175-professional-engines-stabilized";

// Page Layout Engine
export const COMPOSER_PAGE_LAYOUT_ENGINE_VERSION = 146;
export const PAGE_PRESETS_PRO = {
  A4: { id: "A4", label: "A4", widthMm: 210, heightMm: 297 },
  A3: { id: "A3", label: "A3", widthMm: 297, heightMm: 420 },
  Letter: { id: "Letter", label: "Letter", widthMm: 216, heightMm: 279 }
};
function clamp(v, min, max) {
  const n = Number(v);
  return Math.max(min, Math.min(max, Number.isFinite(n) ? n : min));
}
export function defaultPageLayoutPro() {
  return {
    pagePreset: "A4",
    orientation: "portrait",
    marginTopMm: 14,
    marginRightMm: 13,
    marginBottomMm: 14,
    marginLeftMm: 13,
    staffSizeMm: 7.2,
    systemSpacingMm: 15,
    staffSpacingMm: 8,
    measuresPerLine: 4,
    title: true,
    subtitle: true,
    composer: true,
    pageNumbers: true
  };
}
export function normalizePageLayoutPro(layout = {}) {
  const base = defaultPageLayoutPro();
  const safe = { ...base, ...(layout || {}) };
  const preset = PAGE_PRESETS_PRO[safe.pagePreset] ? safe.pagePreset : "A4";
  return {
    ...safe,
    pagePreset: preset,
    orientation: safe.orientation === "landscape" ? "landscape" : "portrait",
    marginTopMm: clamp(safe.marginTopMm, 3, 40),
    marginRightMm: clamp(safe.marginRightMm, 3, 40),
    marginBottomMm: clamp(safe.marginBottomMm, 3, 40),
    marginLeftMm: clamp(safe.marginLeftMm, 3, 40),
    staffSizeMm: clamp(safe.staffSizeMm, 4.5, 11),
    systemSpacingMm: clamp(safe.systemSpacingMm, 6, 35),
    staffSpacingMm: clamp(safe.staffSpacingMm, 5, 24),
    measuresPerLine: Math.max(1, Math.min(12, Math.round(Number(safe.measuresPerLine || 4))))
  };
}
export function getPageBox(layout = {}) {
  const safe = normalizePageLayoutPro(layout);
  const preset = PAGE_PRESETS_PRO[safe.pagePreset];
  const widthMm = safe.orientation === "landscape" ? preset.heightMm : preset.widthMm;
  const heightMm = safe.orientation === "landscape" ? preset.widthMm : preset.heightMm;
  return {
    widthMm,
    heightMm,
    contentWidthMm: widthMm - safe.marginLeftMm - safe.marginRightMm,
    contentHeightMm: heightMm - safe.marginTopMm - safe.marginBottomMm,
    ...safe
  };
}
export function buildComposerPageLayout(state = {}, engravingLayout = {}) {
  const pageLayout = normalizePageLayoutPro(state.pageLayout || {});
  const page = getPageBox(pageLayout);
  const systems = engravingLayout.systems || [];
  const rowsPerPage = Math.max(1, Math.floor(page.contentHeightMm / Math.max(12, pageLayout.systemSpacingMm + pageLayout.staffSpacingMm)));
  const pages = [];
  for (let i = 0; i < systems.length; i += rowsPerPage) {
    pages.push({ pageNumber: pages.length + 1, systems: systems.slice(i, i + rowsPerPage), page });
  }
  return { version: COMPOSER_PAGE_LAYOUT_ENGINE_VERSION, pageLayout, page, pages, systemsPerPage: rowsPerPage };
}
export function exportComposerPagePackage(state = {}, engravingLayout = {}) {
  const pageLayout = buildComposerPageLayout(state, engravingLayout);
  return {
    version: COMPOSER_PAGE_LAYOUT_ENGINE_VERSION,
    pageLayout,
    musicXml: exportComposerToMusicXml(state),
    exportTargets: ["pdf", "png", "svg", "print-preview"]
  };
}

// Transaction Engine
export const COMPOSER_TRANSACTION_ENGINE_VERSION = 146;
export function createTransaction(type, payload = {}, description = type) {
  return {
    id: `txn-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    type,
    description,
    payload,
    createdAt: new Date().toISOString()
  };
}
export function applyTransaction(state, transaction, selection = {}) {
  const tx = transaction || {};
  switch (tx.type) {
    case "InsertNote":
      return { state: addEventToComposer(state, { ...tx.payload, rest: false }), selection: tx.payload.selectionAfter || selection, status: tx.description };
    case "InsertRest":
      return { state: addEventToComposer(state, { ...tx.payload, rest: true }), selection: tx.payload.selectionAfter || selection, status: tx.description };
    case "DeleteNote":
      return { state: deleteSelectedComposerEvent(state, tx.payload.selection || selection), selection: { ...(tx.payload.selection || selection), eventIndex: null }, status: tx.description };
    case "MovePitch":
      return { state: updateSelectedComposerEvent(state, tx.payload.selection || selection, (ev) => ev.rest ? ev : { ...ev, pitches: (ev.pitches || []).map((p) => Math.max(21, Math.min(108, Number(p) + Number(tx.payload.delta || 0)))) }), selection: tx.payload.selection || selection, status: tx.description };
    case "ChangeDuration":
      return { state: updateSelectedComposerEvent(state, tx.payload.selection || selection, (ev) => ({ ...ev, durationId: tx.payload.durationId, duration: tx.payload.duration })), selection: tx.payload.selection || selection, status: tx.description };
    case "ApplySymbol":
      return { state: updateSelectedComposerEvent(state, tx.payload.selection || selection, (ev) => ({ ...ev, notation: { ...(ev.notation || {}), ...(tx.payload.notation || {}) } })), selection: tx.payload.selection || selection, status: tx.description };
    case "InsertMeasure":
      return { state: addMeasure(state), selection, status: tx.description };
    case "DeleteMeasure":
      return { state: removeLastMeasure(state), selection, status: tx.description };
    case "PastePhrase": {
      const next = cloneComposerState(state);
      const measureIndex = Math.max(0, Math.min(next.measures.length - 1, Number(tx.payload.measureIndex || selection.measureIndex || 0)));
      const staff = Number(tx.payload.staff || selection.staff || 1);
      next.measures[measureIndex].events[staff] = [...(next.measures[measureIndex].events[staff] || []), ...(tx.payload.events || [])];
      return { state: next, selection, status: tx.description };
    }
    case "ImportXml":
      return { state: tx.payload.state || state, selection: tx.payload.selection || selection, status: tx.description };
    default:
      return { state, selection, status: `Không hỗ trợ transaction ${tx.type}` };
  }
}
export function invertTransaction(transaction = {}) {
  const tx = transaction || {};
  const inverse = {
    InsertNote: "DeleteNote",
    InsertRest: "DeleteNote",
    DeleteNote: "InsertNote",
    MovePitch: "MovePitch",
    ChangeDuration: "ChangeDuration",
    ApplySymbol: "ApplySymbol",
    InsertMeasure: "DeleteMeasure",
    DeleteMeasure: "InsertMeasure",
    PastePhrase: "DeletePhrase",
    ImportXml: "RestoreSnapshot"
  }[tx.type] || "Unknown";
  return createTransaction(inverse, tx.inversePayload || tx.payload || {}, `Undo: ${tx.description || tx.type}`);
}

// Inspector Schema
export const COMPOSER_INSPECTOR_SCHEMA_VERSION = 146;
export const INSPECTOR_FIELDS = [
  { key: "pitch", label: "Pitch", type: "midi-list", target: "event", appliesTo: ["note", "chord"] },
  { key: "durationId", label: "Duration", type: "select", options: DURATION_OPTIONS.map((d) => ({ value: d.id, label: d.label })), target: "event" },
  { key: "voice", label: "Voice", type: "number", min: 1, max: 4, target: "event" },
  { key: "staff", label: "Staff", type: "select", options: [{ value: 1, label: "Right hand" }, { value: 2, label: "Left hand" }], target: "event" },
  { key: "notation.accidental", label: "Accidental", type: "select", options: ["auto","sharp","flat","natural","double-sharp","double-flat"].map((x) => ({ value: x, label: x })), target: "notation" },
  { key: "notation.notehead", label: "Notehead", type: "select", options: ["normal","cross","diamond","triangle","slash"].map((x) => ({ value: x, label: x })), target: "notation" },
  { key: "notation.stemDirection", label: "Stem direction", type: "select", options: ["auto","up","down","none"].map((x) => ({ value: x, label: x })), target: "notation" },
  { key: "notation.articulation", label: "Articulation", type: "select", options: ARTICULATION_OPTIONS.map((a) => ({ value: a.id, label: a.label })), target: "notation" },
  { key: "notation.dynamic", label: "Dynamic", type: "select", options: DYNAMIC_OPTIONS.map((d) => ({ value: d, label: d || "none" })), target: "notation" },
  { key: "velocity", label: "Velocity", type: "number", min: 1, max: 127, target: "playback" },
  { key: "playbackDurationFactor", label: "Playback duration", type: "number", min: 0.1, max: 2.5, step: 0.05, target: "playback" },
  { key: "notation.fingering", label: "Fingering", type: "text", target: "notation" },
  { key: "notation.lyric", label: "Lyric", type: "text", target: "notation" },
  { key: "visible", label: "Visible", type: "boolean", target: "layout" },
  { key: "printObject", label: "Print/export", type: "boolean", target: "layout" },
  { key: "color", label: "Color", type: "color", target: "layout" }
];
export function fieldsForSelectedEvent(event = {}) {
  if (!event) return [];
  return INSPECTOR_FIELDS.filter((field) => {
    if (event.rest && field.appliesTo?.includes("note")) return false;
    return true;
  });
}
export function inspectorSummary(event = {}) {
  if (!event) return { title: "Không có lựa chọn", fields: [] };
  const type = event.rest ? "Rest" : (event.pitches || []).length > 1 ? "Chord" : "Note";
  return { title: `${type} · ${event.durationId || "quarter"}`, fields: fieldsForSelectedEvent(event) };
}

// Multi-voice Piano Engine
export const COMPOSER_MULTI_VOICE_PIANO_VERSION = 146;
export function voiceStemDirection(staff = 1, voice = 1) {
  const v = Number(voice || 1);
  if (v === 1) return "up";
  if (v === 2) return "down";
  return staff === 1 ? "up" : "down";
}
export function voiceRestYOffset(voice = 1, lineGap = 7) {
  const v = Number(voice || 1);
  if (v === 1) return -lineGap * 1.4;
  if (v === 2) return lineGap * 1.6;
  if (v === 3) return -lineGap * 3.0;
  if (v === 4) return lineGap * 3.0;
  return 0;
}
export function analyzePianoVoices(state = {}) {
  const measures = state.measures || [];
  const warnings = [];
  const stats = { measures: measures.length, staffVoices: {}, chords: 0, crossStaffCandidates: 0, fingering: 0, pedal: 0 };
  for (const [mi, measure] of measures.entries()) {
    for (const staff of [1, 2]) {
      const events = measure.events?.[staff] || [];
      const voices = new Set(events.map((e) => Number(e.voice || 1)));
      stats.staffVoices[`m${mi+1}s${staff}`] = [...voices].sort();
      for (const ev of events) {
        if ((ev.pitches || []).length > 1) stats.chords += 1;
        if (ev.notation?.fingering) stats.fingering += 1;
        if (ev.notation?.pedal || ev.notation?.pedalStart || ev.notation?.pedalLineStart) stats.pedal += 1;
        if (!ev.rest && staff === 1 && Math.min(...(ev.pitches || [72])) < 60) stats.crossStaffCandidates += 1;
        if (!ev.rest && staff === 2 && Math.max(...(ev.pitches || [48])) > 60) stats.crossStaffCandidates += 1;
      }
      if (voices.size > 2) warnings.push(`Ô ${mi+1} staff ${staff} có ${voices.size} voice; cần kiểm tra rest/stem.`);
    }
  }
  return { version: COMPOSER_MULTI_VOICE_PIANO_VERSION, stats, warnings, ok: warnings.length === 0 };
}
export function applyPianoVoiceDefaultsToEvent(event = {}, staff = 1) {
  const voice = Number(event.voice || 1);
  return { ...event, staff, voice, notation: { ...(event.notation || {}), stemDirection: event.notation?.stemDirection || voiceStemDirection(staff, voice) } };
}

// Plugin System
export const COMPOSER_PLUGIN_SYSTEM_VERSION = 146;
export function createComposerPlugin({ id, name, description = "", version = "1.0.0", category = "utility", run }) {
  if (!id || !name || typeof run !== "function") throw new Error("Plugin cần id, name và run()");
  return { id, name, description, version, category, run };
}
export function createPluginRegistry(plugins = []) {
  const map = new Map();
  plugins.forEach((p) => map.set(p.id, p));
  return { version: COMPOSER_PLUGIN_SYSTEM_VERSION, plugins: map };
}
export async function runComposerPlugin(registry, pluginId, context = {}) {
  const plugin = registry?.plugins?.get(pluginId);
  if (!plugin) return { ok: false, error: `Không thấy plugin ${pluginId}` };
  try {
    const result = await plugin.run(context);
    return { ok: true, pluginId, result };
  } catch (err) {
    return { ok: false, pluginId, error: String(err?.message || err) };
  }
}
export const DEFAULT_COMPOSER_PLUGINS = [
  createComposerPlugin({
    id: "auto-fingering-basic",
    name: "Auto Fingering Basic",
    category: "fingering",
    description: "Đề xuất ngón tay cơ bản theo thứ tự pitch.",
    run: ({ state }) => ({ suggestions: (state.measures || []).flatMap((m, mi) => [1,2].flatMap((staff) => (m.events?.[staff] || []).map((ev, ei) => ({ measureIndex: mi, staff, eventIndex: ei, fingering: ev.rest ? "" : "1-2-3-4-5".split("-")[ei % 5] })) )) })
  }),
  createComposerPlugin({
    id: "harmony-analysis-basic",
    name: "Harmony Analysis Basic",
    category: "analysis",
    description: "Nhận diện hợp âm đơn giản từ pitch count.",
    run: ({ state }) => ({ chords: (state.measures || []).map((m, mi) => ({ measureIndex: mi, pitchCount: [1,2].flatMap((s) => m.events?.[s] || []).flatMap((e) => e.pitches || []).length })) })
  }),
  createComposerPlugin({
    id: "quantize-rhythm-basic",
    name: "Quantize Rhythm Basic",
    category: "midi-cleanup",
    description: "Skeleton quantize hook.",
    run: ({ state }) => ({ changed: false, state })
  })
];
export const DEFAULT_PLUGIN_REGISTRY = createPluginRegistry(DEFAULT_COMPOSER_PLUGINS);

// Mobile UX Engine
export const COMPOSER_MOBILE_UX_VERSION = 146;
export function detectComposerDeviceProfile({ width = 1024, height = 768, pointer = "fine" } = {}) {
  const min = Math.min(width, height);
  const coarse = pointer === "coarse";
  if (min < 640) return { profile: "phone", coarse, toolbarSize: 48, paletteMode: "drawer", splitView: "score-over-piano", zoom: 0.82 };
  if (min < 950 || coarse) return { profile: "tablet", coarse, toolbarSize: 44, paletteMode: "side-drawer", splitView: "score-over-piano", zoom: 0.92 };
  return { profile: "desktop", coarse, toolbarSize: 34, paletteMode: "sidebar", splitView: "full", zoom: 1 };
}
export function buildMobileComposerUxState(viewport = {}) {
  const profile = detectComposerDeviceProfile(viewport);
  return {
    version: COMPOSER_MOBILE_UX_VERSION,
    ...profile,
    gestures: {
      pinchZoom: true,
      panPage: true,
      longPressContextMenu: true,
      floatingDurationPicker: profile.profile !== "desktop"
    },
    actions: {
      undoRedoLarge: profile.profile !== "desktop",
      noteInputMode: profile.profile !== "desktop" ? "touch-step-entry" : "keyboard-step-entry",
      paletteDrawer: profile.paletteMode.includes("drawer")
    }
  };
}


export { COMPOSER_SELECTION_INSPECTOR_VERSION, inspectorFieldsForSelection, applyInspectorEdit, selectionSummary } from "./ComposerSelectionInspectorEngine.js";


export { COMPOSER_MEASURE_EDITING_VERSION, CONTEXT_ACTIONS, buildContextMenuModel, applyMeasureEditingAction, contextActionStatus } from "./ComposerMeasureEditingEngine.js";
export { COMPOSER_COMMAND_HISTORY_VERSION, COMMAND_HISTORY_ACTIONS, buildKeyboardCommand, buildCommandPaletteModel, commandHistoryStatus, executeComposerCommand, normalizeCommandHistory, undoComposerCommand, redoComposerCommand } from "./ComposerCommandHistoryEngine.js";
