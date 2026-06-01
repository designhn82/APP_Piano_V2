import React, { useMemo } from "react";
import { buildPlaybackSemanticPlan, COMPOSER_PLAYBACK_SEMANTICS_VERSION } from "./ComposerPlaybackSemantics.js";






import {
  buildComposerPageLayout,
  COMPOSER_PAGE_LAYOUT_ENGINE_VERSION,
  COMPOSER_TRANSACTION_ENGINE_VERSION,
  fieldsForSelectedEvent,
  inspectorSummary,
  COMPOSER_INSPECTOR_SCHEMA_VERSION,
  analyzePianoVoices,
  COMPOSER_MULTI_VOICE_PIANO_VERSION,
  DEFAULT_PLUGIN_REGISTRY,
  COMPOSER_PLUGIN_SYSTEM_VERSION,
  buildMobileComposerUxState,
  COMPOSER_MOBILE_UX_VERSION
} from "./ComposerProfessionalEngines.js";
import { getSelectedComposerEvent } from "./ComposerCommandSystem.js";

export default function ComposerProfessionalRoadmapPanel({ state, selection, layout, onStatus }) {
  const safeState = state || { measures: [] };
  const safeLayout = layout || { systems: [] };
  const playback = useMemo(() => buildPlaybackSemanticPlan(safeState) || {}, [safeState]);
  const page = useMemo(() => buildComposerPageLayout(safeState, safeLayout) || {}, [safeState, safeLayout]);
  const voice = useMemo(() => analyzePianoVoices(safeState) || {}, [safeState]);
  const selectedEvent = useMemo(() => getSelectedComposerEvent(safeState, selection), [safeState, selection]);
  const inspector = useMemo(() => inspectorSummary(selectedEvent) || {}, [selectedEvent]);
  const playbackEvents = Array.isArray(playback.events) ? playback.events : [];
  const metronomeEvents = Array.isArray(playback.metronome) ? playback.metronome : [];
  const pages = Array.isArray(page.pages) ? page.pages : [];
  const systems = Array.isArray(safeLayout.systems) ? safeLayout.systems : [];
  const voiceStats = voice.stats || { chords: 0, crossStaffCandidates: 0 };
  const voiceWarnings = Array.isArray(voice.warnings) ? voice.warnings : [];
  const ux = useMemo(() => buildMobileComposerUxState({
    width: typeof window !== "undefined" ? window.innerWidth : 1280,
    height: typeof window !== "undefined" ? window.innerHeight : 800,
    pointer: typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)")?.matches ? "coarse" : "fine"
  }), []);
  const pluginCount = DEFAULT_PLUGIN_REGISTRY?.plugins?.size || 0;

  const cards = [
    { phase: 122, title: "Playback Semantics Pro", version: COMPOSER_PLAYBACK_SEMANTICS_VERSION, metric: `${playbackEvents.length} note events · ${metronomeEvents.length} metronome`, status: playback.summary || "Playback plan safe" },
    { phase: 123, title: "Layout / Print / Page Engine", version: COMPOSER_PAGE_LAYOUT_ENGINE_VERSION, metric: `${pages.length} trang · ${systems.length} system`, status: page.page?.label || "Layout safe" },
    { phase: 124, title: "Undo / Redo Transaction Engine", version: COMPOSER_TRANSACTION_ENGINE_VERSION, metric: "Transaction do/undo/redo", status: "InsertNote/DeleteNote/MovePitch/ChangeDuration/ApplySymbol/Measure/XML" },
    { phase: 125, title: "Professional Inspector", version: COMPOSER_INSPECTOR_SCHEMA_VERSION, metric: `${inspector.fields} fields · ${inspector.kind}`, status: "pitch/duration/voice/staff/notation/playback/print/style" },
    { phase: 126, title: "Multi-voice / Piano Notation", version: COMPOSER_MULTI_VOICE_PIANO_VERSION, metric: `${voiceStats.chords} chords · ${voiceStats.crossStaffCandidates} cross-staff candidates`, status: voice.ok ? "Voice analysis OK" : voiceWarnings.slice(0, 2).join(" · ") || "Voice analysis safe" },
    { phase: 127, title: "Plugin / Automation System", version: COMPOSER_PLUGIN_SYSTEM_VERSION, metric: `${pluginCount} plugins`, status: "auto fingering · harmony analysis · MIDI cleanup hooks" },
    { phase: 128, title: "Tablet / Mobile Composer UX", version: COMPOSER_MOBILE_UX_VERSION, metric: `${ux.profile} · toolbar ${ux.toolbarSize}px`, status: `${ux.paletteMode} · ${ux.splitView}` }
  ];

  return (
    <div className="composer-pro-card composer-roadmap-v128">
      <div className="composer-pro-head">
        <b>🚀 Professional Composer Core v122–v128</b>
        <span>Playback semantics, page layout, transaction, inspector schema, multi-voice piano, plugins và mobile UX.</span>
      </div>
      <div className="roadmap-grid-v128">
        {cards.map((card) => (
          <button key={card.phase} type="button" onClick={() => onStatus?.(`Giai đoạn ${card.phase}: ${card.status}`)}>
            <b>GĐ {card.phase} · {card.title}</b>
            <span>v{card.version} · {card.metric}</span>
            <small>{card.status}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
