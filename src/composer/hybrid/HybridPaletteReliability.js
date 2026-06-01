// src/composer/hybrid/HybridPaletteReliability.js
// v187 — Full Palette Reliability Pack
// One source of truth for whether a visible palette tool can apply safely.

export const HYBRID_PALETTE_RELIABILITY_VERSION = 'v187-full-palette-reliability-pack';

const READY_TYPES = new Set([
  'note','rest','graceNote','cueNote','slashNote','ghostNote','dottedRest','hiddenRest','multiMeasureRest',
  'notehead','clef','key','time','accidental','dynamic','articulation','ornament','tremolo','arpeggio','glissando',
  'slur','tie','hairpin-crescendo','hairpin-diminuendo','pedal-line','pedal','ottava-8va','ottava-8vb','ottava-15ma','ottava-15mb',
  'trill-line','glissando-line','volta-1','volta-2','volta-open','barline','repeat','ending','tempoText','tempo','expression',
  'fingering','lyric','rehearsal','pedal-change'
]);

const PARTIAL_TYPES = new Set([
  'line'
]);

const DISABLED_TYPES = new Set([
  'layoutBreak'
]);

const SAFE_CLEFS = new Set(['G2','G1','G3','F4','F3','C1','C3','C4']);
const PARTIAL_ACCIDENTALS = new Set(['quarter-sharp','quarter-flat','three-quarter-sharp','three-quarter-flat']);
const LINE_TYPES = new Set([
  'slur','tie','hairpin-crescendo','hairpin-diminuendo','pedal-line','pedal-change',
  'ottava-8va','ottava-8vb','ottava-15ma','ottava-15mb','trill-line','glissando-line','volta-1','volta-2','volta-open','line'
]);

function t(tool = {}) {
  return String(tool?.type || 'unknown');
}

function value(tool = {}) {
  return String(tool?.value ?? tool?.rawId ?? tool?.id ?? '');
}

function eventCount(state, measureIndex = 0, staff = 1) {
  return state?.measures?.[measureIndex]?.events?.[staff]?.length || 0;
}

function hasEventTarget(state, context = {}) {
  const measureIndex = Number.isFinite(Number(context.measureIndex)) ? Number(context.measureIndex) : 0;
  const staff = Number(context.staff) === 2 ? 2 : 1;
  if (Number.isInteger(context.eventIndex) && context.eventIndex >= 0) return true;
  return eventCount(state, measureIndex, staff) > 0;
}

export function getHybridPaletteReliability(tool = {}, context = {}, state = null) {
  const type = t(tool);
  const v = value(tool);
  const warnings = [];
  const errors = [];

  if (DISABLED_TYPES.has(type)) {
    return {
      version: HYBRID_PALETTE_RELIABILITY_VERSION,
      status: 'disabled',
      canApply: false,
      type,
      reason: 'Layout/page/frame tools are hidden from the real command path until the page-layout editor exists.',
      errors: ['LAYOUT_TOOL_DISABLED'],
      warnings
    };
  }

  if (type === 'clef' && !SAFE_CLEFS.has(String(v).toUpperCase())) {
    return {
      version: HYBRID_PALETTE_RELIABILITY_VERSION,
      status: 'disabled',
      canApply: false,
      type,
      reason: `Clef ${v || '(empty)'} is not mapped to the piano staff renderer yet.`,
      errors: ['UNSAFE_CLEF_VALUE'],
      warnings
    };
  }

  if (type === 'accidental' && PARTIAL_ACCIDENTALS.has(v)) {
    warnings.push('Microtonal accidental is stored in the score model, but playback transposition is not enabled yet.');
    return {
      version: HYBRID_PALETTE_RELIABILITY_VERSION,
      status: 'partial',
      canApply: true,
      type,
      reason: 'Partial: symbolic MusicXML/export support, no microtonal playback offset yet.',
      errors,
      warnings
    };
  }

  if (LINE_TYPES.has(type)) {
    const isTieOrSlur = type === 'tie' || type === 'slur';
    if (isTieOrSlur && state && !hasEventTarget(state, context)) {
      return {
        version: HYBRID_PALETTE_RELIABILITY_VERSION,
        status: 'partial',
        canApply: false,
        type,
        reason: 'Cần chọn hoặc nhập một nốt trước khi gắn tie/slur.',
        errors: ['NEEDS_NOTE_TARGET'],
        warnings
      };
    }
    return {
      version: HYBRID_PALETTE_RELIABILITY_VERSION,
      status: READY_TYPES.has(type) ? 'ready' : 'partial',
      canApply: true,
      type,
      reason: 'Line object is represented as a score object and can be refined in later range-editing stages.',
      errors,
      warnings
    };
  }

  if (['dynamic','articulation','ornament','tremolo','arpeggio','glissando','notehead','fingering','lyric'].includes(type)) {
    if (state && !hasEventTarget(state, context)) {
      return {
        version: HYBRID_PALETTE_RELIABILITY_VERSION,
        status: 'ready',
        canApply: false,
        type,
        reason: 'Cần có note/rest đang chọn hoặc note/rest gần nhất để gắn ký hiệu này.',
        errors: ['NEEDS_EVENT_TARGET'],
        warnings
      };
    }
  }

  if (READY_TYPES.has(type)) {
    return {
      version: HYBRID_PALETTE_RELIABILITY_VERSION,
      status: 'ready',
      canApply: true,
      type,
      reason: 'Ready command path: validate → applyHybridComposerCommand → score model → MusicXML.',
      errors,
      warnings
    };
  }

  if (PARTIAL_TYPES.has(type)) {
    return {
      version: HYBRID_PALETTE_RELIABILITY_VERSION,
      status: 'partial',
      canApply: true,
      type,
      reason: 'Generic line command is stored safely, but exact semantic rendering may be limited.',
      errors,
      warnings
    };
  }

  return {
    version: HYBRID_PALETTE_RELIABILITY_VERSION,
    status: 'disabled',
    canApply: false,
    type,
    reason: `Palette type '${type}' is not mapped to a safe command yet.`,
    errors: ['UNMAPPED_PALETTE_TYPE'],
    warnings
  };
}

export function hybridPaletteReliabilityStatus(tool = {}, context = {}, state = null) {
  return getHybridPaletteReliability(tool, context, state).status;
}

export function validateHybridPaletteCommand(tool = {}, context = {}, state = null) {
  const reliability = getHybridPaletteReliability(tool, context, state);
  return {
    version: HYBRID_PALETTE_RELIABILITY_VERSION,
    ok: reliability.canApply,
    reliability,
    status: reliability.status,
    errors: reliability.errors || [],
    warnings: reliability.warnings || [],
    message: reliability.reason
  };
}

export function summarizeHybridPaletteReliability(groups = []) {
  const items = groups.flatMap((g) => (g.items || []).map((tool) => ({ groupId: g.id, groupLabel: g.label, tool })));
  const byStatus = { ready: 0, partial: 0, disabled: 0 };
  const unmapped = [];
  for (const item of items) {
    const r = getHybridPaletteReliability(item.tool);
    byStatus[r.status] = (byStatus[r.status] || 0) + 1;
    if (r.errors?.includes('UNMAPPED_PALETTE_TYPE')) unmapped.push(item);
  }
  return {
    version: HYBRID_PALETTE_RELIABILITY_VERSION,
    total: items.length,
    ready: byStatus.ready || 0,
    partial: byStatus.partial || 0,
    disabled: byStatus.disabled || 0,
    unmapped,
    ok: unmapped.length === 0,
    summary: `Palette v187: ${byStatus.ready || 0} ready, ${byStatus.partial || 0} partial, ${byStatus.disabled || 0} disabled / ${items.length}`
  };
}
