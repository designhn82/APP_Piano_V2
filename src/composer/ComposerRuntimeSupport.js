// src/composer/ComposerRuntimeSupport.js
// v146 — Hard Composer File Consolidation runtime facade
// Consolidates the former ComposerModule.js into a broader support module.

import { COMPOSER_ENGRAVING_ENGINE_VERSION } from "./ComposerEngravingEngine.js";
import { COMPOSER_PALETTE_COMMAND_ENGINE_VERSION } from "./ComposerPaletteCommandEngine.js";
import { COMPOSER_DURATION_RENDERING_VERSION } from "./ComposerDurationRenderingEngine.js";
import { COMPOSER_SMUFL_RENDERER_VERSION } from "./ComposerNotationRendererCore.js";
import { COMPOSER_COLLISION_AVOIDANCE_VERSION } from "./ComposerCollisionAvoidanceEngine.js";
import { COMPOSER_PALETTE_RECOGNITION_VERSION } from "./ComposerPaletteRecognitionEngine.js";
import { COMPOSER_COMMAND_HISTORY_VERSION } from "./ComposerCommandHistoryEngine.js";
import { COMPOSER_PALETTE_PLACEMENT_ENGINE_VERSION } from "./ComposerPalettePlacementEngine.js";
import { COMPOSER_PALETTE_APPLY_QA_VERSION } from "./ComposerPaletteApplyQaEngine.js";
import { COMPOSER_MULTI_SELECTION_VERSION } from "./ComposerMultiSelectionEngine.js";
import { VOICE_BEAM_TUPLET_VERSION } from "./engraving/VoiceBeamTupletEngine.js";
import { SYMBOL_ATTACHMENT_COLLISION_VERSION } from "./engraving/SymbolAttachmentCollisionEngine.js";
import { TRUE_NOTE_INPUT_WORKFLOW_PRO_VERSION } from "./ComposerTrueNoteInputWorkflowPro.js";
import { SELECTION_EDIT_COMMAND_VERSION } from "./ComposerSelectionEditCommandEngine.js";
import { MUSICXML_ROUNDTRIP_COMPAT_VERSION } from "./ComposerMusicXmlRoundtripCompatibilityEngine.js";
import { PAGE_VIEW_PRINT_LAYOUT_VERSION } from "./engraving/PageViewPrintLayoutEngine.js";
import { PLAYBACK_SYNC_ENGRAVING_VERSION } from "./engraving/PlaybackSyncEngravingEngine.js";
import { PROFESSIONAL_GOLDEN_QA_VERSION } from "./ProfessionalGoldenQaSuite.js";
import { ADVANCED_PALETTE_SYMBOL_LIBRARY_VERSION } from "./AdvancedPaletteSymbolLibraryEngine.js";
import { REAL_EXPORT_PIPELINE_VERSION } from "./engraving/RealExportPipelineEngine.js";
import { PERFORMANCE_LARGE_SCORE_VERSION } from "./engraving/PerformanceLargeScoreEngine.js";
import { COMPOSER_REAL_QA_STABILIZATION_VERSION } from "./ComposerRealQaStabilizationEngine.js";
import { SCORE_STUDIO_LABEL } from "./ComposerProjectVersion.js";

export const COMPOSER_MODULE_VERSION = "v175-real-qa-stabilization-pro";
export const COMPOSER_RUNTIME_SUPPORT_VERSION = "v175-runtime-support-stabilized";

export const COMPOSER_RUNTIME_MODULES = Object.freeze({
  module: COMPOSER_MODULE_VERSION,
  support: COMPOSER_RUNTIME_SUPPORT_VERSION,
  engraving: COMPOSER_ENGRAVING_ENGINE_VERSION,
  paletteCommand: COMPOSER_PALETTE_COMMAND_ENGINE_VERSION,
  paletteRecognition: COMPOSER_PALETTE_RECOGNITION_VERSION,
  duration: COMPOSER_DURATION_RENDERING_VERSION,
  renderer: COMPOSER_SMUFL_RENDERER_VERSION,
  collision: COMPOSER_COLLISION_AVOIDANCE_VERSION,
  visualCleanup: "v148-engraving-visual-editor-cleanup",
  noteInputWorkflow: "v149-musescore-like-note-input-workflow",
  paletteStaffInteraction: "v150-palette-staff-interaction-pro",
  palettePreview: "v151-palette-preview-drop-target-ux",
  selectionInspector: "v152-real-selection-inspector-editing-pro",
  measureEditing: "v153-measure-editing-context-menu-pro",
  commandHistory: COMPOSER_COMMAND_HISTORY_VERSION,
  palettePlacement: COMPOSER_PALETTE_PLACEMENT_ENGINE_VERSION,
  paletteApplyQa: COMPOSER_PALETTE_APPLY_QA_VERSION,
  multiSelection: COMPOSER_MULTI_SELECTION_VERSION,
  voiceBeamTuplet: VOICE_BEAM_TUPLET_VERSION,
  symbolAttachmentCollision: SYMBOL_ATTACHMENT_COLLISION_VERSION,
  trueNoteInputWorkflowPro: TRUE_NOTE_INPUT_WORKFLOW_PRO_VERSION,
  selectionEditCommand: SELECTION_EDIT_COMMAND_VERSION,
  musicXmlRoundtripCompatibility: MUSICXML_ROUNDTRIP_COMPAT_VERSION,
  pageViewPrintLayout: PAGE_VIEW_PRINT_LAYOUT_VERSION,
  playbackSyncEngraving: PLAYBACK_SYNC_ENGRAVING_VERSION,
  professionalGoldenQa: PROFESSIONAL_GOLDEN_QA_VERSION,
  advancedPaletteSymbolLibrary: ADVANCED_PALETTE_SYMBOL_LIBRARY_VERSION,
  realExportPipeline: REAL_EXPORT_PIPELINE_VERSION,
  performanceLargeScore: PERFORMANCE_LARGE_SCORE_VERSION,
  realQaStabilization: COMPOSER_REAL_QA_STABILIZATION_VERSION
});

export function composerModuleRuntimeLabel() {
  return `Composer ${COMPOSER_MODULE_VERSION} · Engine ${COMPOSER_ENGRAVING_ENGINE_VERSION} · Duration ${COMPOSER_DURATION_RENDERING_VERSION}`;
}

export function composerModuleShortLabel() {
  return SCORE_STUDIO_LABEL;
}

export function validateComposerRuntimeModules() {
  const missing = Object.entries(COMPOSER_RUNTIME_MODULES).filter(([, value]) => value == null || value === "");
  return {
    ok: missing.length === 0,
    missing: missing.map(([key]) => key),
    modules: COMPOSER_RUNTIME_MODULES
  };
}
