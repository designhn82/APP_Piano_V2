// src/composer/hybrid/HybridComposerUiPolish.js
// v186 — Professional Composer UI Polish

import { hybridPaletteToolStatus } from './HybridComposerModel.js';
import { makeHybridMusicXmlCompatibilityStamp } from './HybridMusicXmlRoundTrip.js';
import { buildHybridPlaybackTimelineFromEditedScore } from './HybridPlaybackFromEditedScore.js';

export const HYBRID_COMPOSER_UI_POLISH_VERSION = 'v186-professional-composer-ui-polish';

export function buildHybridComposerUiHealth(state = {}, activeTool = null, selection = {}) {
  const xml = makeHybridMusicXmlCompatibilityStamp(state);
  const playback = buildHybridPlaybackTimelineFromEditedScore(state);
  const toolStatus = activeTool ? hybridPaletteToolStatus(activeTool) : 'idle';
  const selected = Number.isInteger(selection?.eventIndex) ? 'event' : 'measure';
  return {
    version: HYBRID_COMPOSER_UI_POLISH_VERSION,
    xml,
    playback: {
      noteOnCount: playback.noteOnCount,
      durationMs: playback.durationMs,
      summary: playback.summary
    },
    toolStatus,
    selected,
    badges: [
      { id: 'xml', label: xml.ok ? 'MusicXML OK' : 'MusicXML lỗi', tone: xml.ok ? 'ok' : 'warn' },
      { id: 'playback', label: `${playback.noteOnCount} nốt playback`, tone: 'ok' },
      { id: 'selection', label: selected === 'event' ? 'Đang chọn ký hiệu' : 'Đang chọn ô nhịp', tone: 'neutral' },
      { id: 'palette', label: activeTool ? `Palette ${toolStatus}` : 'Palette sẵn sàng', tone: toolStatus === 'disabled' ? 'warn' : 'ok' }
    ],
    compact: true
  };
}

export function composerUiPolishClassNames({ workspaceMode = false, advanced = false } = {}) {
  return [
    'composer-ui-polish-v186',
    workspaceMode ? 'workspace' : 'standalone',
    advanced ? 'advanced' : 'clean'
  ].join(' ');
}
