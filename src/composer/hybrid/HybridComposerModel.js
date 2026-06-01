// src/composer/hybrid/HybridComposerModel.js
// v180 — Hybrid MusicXML + MEI Composer Engine
// Canonical layer: ComposerState -> normalized MusicXML working document -> optional MEI/SVG render.

import {
  COMPOSER_DIVISIONS,
  DURATION_OPTIONS,
  exportComposerToMusicXml,
  getDuration,
  getTimeSignature,
  midiToLabel,
  midiToPitch,
  validateComposerState
} from '../ComposerEngine.js';
import {
  HYBRID_PALETTE_RELIABILITY_VERSION,
  getHybridPaletteReliability,
  validateHybridPaletteCommand
} from './HybridPaletteReliability.js';

export const HYBRID_COMPOSER_VERSION = 'v188-true-staff-hit-test-note-placement';

export const HYBRID_PALETTE_CAPABILITY = Object.freeze({
  notes: { status: 'ready', label: 'Notes', supports: ['pitch', 'duration', 'staff', 'measure', 'beat'] },
  rests: { status: 'ready', label: 'Rests', supports: ['duration', 'staff', 'measure', 'beat'] },
  accidentals: { status: 'ready', label: 'Accidentals', supports: ['sharp', 'flat', 'natural', 'double-sharp', 'double-flat'] },
  durations: { status: 'ready', label: 'Durations', supports: DURATION_OPTIONS.map((d) => d.id) },
  clefs: { status: 'partial', label: 'Clefs', supports: ['G2', 'F4', 'C3', 'C4'] },
  keySignatures: { status: 'partial', label: 'Key signatures', supports: ['-7..7 fifths'] },
  timeSignatures: { status: 'partial', label: 'Time signatures', supports: ['2/4', '3/4', '4/4', '6/8', '9/8', '12/8'] },
  dynamics: { status: 'partial', label: 'Dynamics', supports: ['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff', 'sfz'] },
  articulations: { status: 'partial', label: 'Articulations', supports: ['staccato', 'accent', 'tenuto', 'fermata'] },
  slurTie: { status: 'partial', label: 'Slur / Tie', supports: ['tieStart', 'tieStop', 'slurStart', 'slurStop'] },
  repeats: { status: 'partial', label: 'Barlines / Repeats', supports: ['repeatStart', 'repeatEnd', 'ending'] },
  textLyricsFingering: { status: 'partial', label: 'Text / Lyrics / Fingering', supports: ['lyric', 'fingering', 'chordSymbol'] },
  pedal: { status: 'partial', label: 'Pedal', supports: ['pedalStart', 'pedalStop', 'pedalLine'] }
});

export const HYBRID_PALETTE_COMMAND_VERSION = 'v188-true-staff-hit-test-note-placement';
export const HYBRID_SELECTION_INSPECTOR_VERSION = 'v183-real-selection-inspector-editing';

export const HYBRID_PALETTE_COMMAND_STATUS = Object.freeze({
  ready: ['note','rest','accidental','clef','key','time','barline','repeat','dynamic','articulation','tempoText','expression','fingering','lyric','notehead','tie','slur','pedal','pedal-line','rehearsal'],
  partial: ['graceNote','cueNote','slashNote','ghostNote','dottedRest','hiddenRest','multiMeasureRest','ornament','tremolo','arpeggio','glissando','hairpin-crescendo','hairpin-diminuendo','ottava-8va','ottava-8vb','trill-line','volta-1','line'],
  disabled: ['layoutBreak']
});

export function cloneHybridState(state) {
  return JSON.parse(JSON.stringify(state || {}));
}

export function durationTicks(durationId = 'quarter') {
  return getDuration(durationId)?.ticks || getDuration('quarter').ticks;
}

export function normalizeHybridDurationId(value = 'quarter') {
  const raw = String(value || 'quarter');
  const alias = {
    thirtysecond: 'thirty-second',
    'thirtysecond': 'thirty-second',
    sixtyfourth: 'sixty-fourth',
    'sixtyfourth': 'sixty-fourth',
    'whole-dotted': 'dotted-whole',
    'half-dotted': 'dotted-half',
    'quarter-dotted': 'dotted-quarter'
  };
  const id = alias[raw] || raw;
  return getDuration(id)?.id || getDuration(raw)?.id || 'quarter';
}

export function selectedOrLastEventIndex(state, measureIndex = 0, staff = 1, eventIndex = null) {
  const events = staffEvents(state, measureIndex, staff);
  if (Number.isInteger(eventIndex) && eventIndex >= 0 && eventIndex < events.length) return eventIndex;
  for (let i = events.length - 1; i >= 0; i -= 1) {
    if (events[i]) return i;
  }
  return -1;
}

function safeText(value = '', max = 120) {
  return String(value ?? '').slice(0, max);
}

function parseTempoBpm(tool = {}) {
  const raw = String(tool.value || tool.symbol || tool.label || '𝅘𝅥 = 90');
  const match = raw.match(/(\d{2,3})/);
  return match ? Math.max(20, Math.min(320, Number(match[1]))) : undefined;
}

function clefPatch(value, staff = 1) {
  const v = String(value || (staff === 2 ? 'F4' : 'G2')).toUpperCase();
  const clean = ['G2','F4','C3','C4','G1','G3','F3','C1'].includes(v) ? v : (v.includes('F') ? 'F4' : v.includes('C4') || v.includes('TENOR') ? 'C4' : v.includes('C1') ? 'C1' : v.includes('C') ? 'C3' : 'G2');
  return Number(staff) === 2 ? { clef2: clean } : { clef1: clean };
}

function keyPatch(value) {
  const n = Math.max(-7, Math.min(7, Number(value || 0)));
  return { keyFifths: Number.isFinite(n) ? n : 0 };
}

function timePatch(value) {
  const raw = String(value || '4/4');
  const normalized = raw === 'common' ? '4/4' : raw === 'cut' ? '2/2' : raw;
  return { timeSignature: ['2/4','3/4','4/4','6/8','9/8','12/8'].includes(normalized) ? normalized : '4/4' };
}

function barlineRepeatPatch(tool = {}) {
  const type = String(tool.type || 'barline');
  const value = String(tool.value || tool.rawId || tool.id || 'regular');
  if (type === 'repeat') {
    if (/start/i.test(value) || value === 'repeatStart') return { repeatStart: true };
    if (/end/i.test(value) || value === 'repeatEnd') return { repeatEnd: true, repeatTimes: Number(tool.times || 2) };
    if (/dacapo|dc/i.test(value)) return { dacapo: true };
    if (/dalsegno|ds/i.test(value)) return { dalsegno: true };
    if (/segno/i.test(value)) return { segno: true };
    if (/coda/i.test(value)) return { coda: true };
    if (/fine/i.test(value)) return { fine: true };
  }
  if (type === 'ending' || /volta/i.test(value)) return { endingStart: true, endingNumber: safeText(tool.value || '1', 16) };
  return { barStyle: value || 'regular' };
}

export function hybridPaletteToolStatus(tool = {}, context = {}, state = null) {
  return getHybridPaletteReliability(tool, context, state).status;
}

export function hybridPaletteToolReliability(tool = {}, context = {}, state = null) {
  return getHybridPaletteReliability(tool, context, state);
}

export function hybridCommandFromPaletteTool(tool = {}, context = {}) {
  const type = String(tool?.type || 'unknown');
  const base = {
    measureIndex: context.measureIndex ?? 0,
    staff: context.staff ?? 1,
    eventIndex: Number.isInteger(context.eventIndex) ? context.eventIndex : null,
    insertIndex: Number.isInteger(context.insertIndex) ? context.insertIndex : null,
    pitch: Number.isFinite(Number(context.pitch)) ? Number(context.pitch) : 60,
    beatRatio: context.beatRatio,
    tick: Number.isFinite(Number(context.tick)) ? Number(context.tick) : null,
    tool,
    source: context.source || `palette-v182-${type}`
  };
  if (type === 'note') return { ...base, type: 'note.insert', durationId: normalizeHybridDurationId(tool.value || context.durationId || 'quarter') };
  if (type === 'rest') return { ...base, type: 'rest.insert', durationId: normalizeHybridDurationId(tool.value || context.durationId || 'quarter') };
  if (type === 'dottedRest') return { ...base, type: 'rest.insert', durationId: normalizeHybridDurationId(tool.value || 'dotted-quarter'), notation: { dottedRest: true } };
  if (type === 'hiddenRest') return { ...base, type: 'rest.insert', durationId: normalizeHybridDurationId(context.durationId || 'quarter'), printObject: false, notation: { hiddenRest: true } };
  if (type === 'graceNote' || type === 'cueNote' || type === 'slashNote' || type === 'ghostNote') {
    const notationMap = { graceNote: { grace: true }, cueNote: { cue: true }, slashNote: { notehead: 'slash' }, ghostNote: { notehead: 'normal', parenthesesAccidental: true, ghost: true } };
    return { ...base, type: 'note.insert', durationId: normalizeHybridDurationId(tool.value || context.durationId || 'eighth'), notation: notationMap[type] || {} };
  }
  if (type === 'clef') return { ...base, type: 'measure.patch', patch: clefPatch(tool.value, base.staff) };
  if (type === 'key') return { ...base, type: 'measure.patch', patch: keyPatch(tool.value) };
  if (type === 'time') return { ...base, type: 'measure.patch', patch: timePatch(tool.value) };
  if (type === 'barline' || type === 'repeat' || type === 'ending') return { ...base, type: 'measure.patch', patch: barlineRepeatPatch(tool) };
  if (type === 'multiMeasureRest') return { ...base, type: 'measure.patch', patch: { multiMeasureRest: true, multiMeasureRestCount: Number(tool.count || 4) } };
  if (type === 'rehearsal') return { ...base, type: 'measure.patch', patch: { rehearsalMark: safeText(tool.symbol || tool.value || 'A', 16) } };
  if (type === 'dynamic') return { ...base, type: 'event.attach', notation: { dynamic: safeText(tool.value || tool.symbol || 'mf', 16) } };
  if (type === 'articulation') return { ...base, type: 'event.attach', notation: { articulation: safeText(tool.value || tool.rawId || 'staccato', 40) } };
  if (type === 'ornament') return { ...base, type: 'event.attach', notation: { ornament: safeText(tool.value || tool.rawId || 'trill', 40) } };
  if (type === 'tremolo') return { ...base, type: 'event.attach', notation: { tremolo: safeText(tool.value || tool.rawId || 'tremolo-1', 40) } };
  if (type === 'arpeggio') return { ...base, type: 'event.attach', notation: { arpeggio: safeText(tool.value || tool.rawId || 'arpeggio-up', 40) } };
  if (type === 'glissando') return { ...base, type: 'event.attach', notation: { glissando: safeText(tool.value || tool.rawId || 'glissando', 40) } };
  if (type === 'accidental') return { ...base, type: 'event.attach', notation: { accidental: safeText(tool.value || tool.symbol || 'sharp', 40) } };
  if (type === 'notehead') return { ...base, type: 'event.attach', notation: { notehead: safeText(tool.value || 'normal', 40) } };
  if (type === 'tie') return { ...base, type: 'event.attach', notation: { tieStart: true } };
  if (type === 'slur') return { ...base, type: 'event.attach', notation: { slurStart: true } };
  if (type === 'fingering') return { ...base, type: 'event.attach', notation: { fingering: safeText(tool.value || tool.symbol || '1', 12) } };
  if (type === 'lyric') return { ...base, type: 'event.attach', notation: { lyric: safeText(tool.value || tool.symbol || 'la', 80) } };
  if (type === 'tempoText' || type === 'tempo') return { ...base, type: 'direction.append', direction: { type: 'tempo', label: safeText(tool.label || 'Tempo', 80), value: safeText(tool.value || tool.symbol || '𝅘𝅥 = 90', 80), tempoText: safeText(tool.symbol || tool.value || '𝅘𝅥 = 90', 80), tempoBpm: parseTempoBpm(tool), placement: 'above' } };
  if (type === 'expression') return { ...base, type: 'direction.append', direction: { type: 'expression', label: safeText(tool.label || 'Expression', 80), value: safeText(tool.value || tool.symbol || 'dolce', 120), expressionText: safeText(tool.value || tool.symbol || 'dolce', 120), placement: 'above' } };
  if (type === 'pedal' || type === 'pedal-line') return { ...base, type: 'direction.append', direction: { type: 'pedal', label: safeText(tool.label || 'Pedal', 80), value: safeText(tool.value || tool.symbol || 'Ped.', 80), placement: 'below' } };
  if (type === 'hairpin-crescendo' || type === 'hairpin-diminuendo' || type === 'ottava-8va' || type === 'ottava-8vb' || type === 'ottava-15ma' || type === 'ottava-15mb' || type === 'trill-line' || type === 'glissando-line' || type === 'volta-1' || type === 'volta-2' || type === 'volta-open' || type === 'pedal-change' || type === 'line') {
    return { ...base, type: 'line.append', line: { type, value: safeText(tool.value || tool.symbol || type, 80), start: { measureIndex: base.measureIndex, staff: base.staff, eventIndex: base.eventIndex }, end: { measureIndex: base.measureIndex, staff: base.staff, eventIndex: base.eventIndex }, placement: base.staff === 2 ? 'below' : 'above' } };
  }
  return { ...base, type: 'palette.unsupported', status: hybridPaletteToolStatus(tool), reason: `Palette command chưa hỗ trợ thật: ${type}` };
}

export function measureCapacityTicks(state, measureIndex = 0) {
  const measure = state?.measures?.[measureIndex] || {};
  const sig = measure?.structure?.timeSignature || state?.timeSignature || '4/4';
  return getTimeSignature(sig).measureTicks;
}

export function staffEvents(state, measureIndex = 0, staff = 1) {
  return state?.measures?.[measureIndex]?.events?.[staff] || [];
}

export function usedTicks(state, measureIndex = 0, staff = 1) {
  return staffEvents(state, measureIndex, staff).reduce((sum, ev) => sum + durationTicks(ev.durationId || ev.duration), 0);
}

export function validateHybridComposerState(state) {
  const base = validateComposerState(state);
  const measureReports = (state?.measures || []).map((measure, measureIndex) => {
    const capacity = measureCapacityTicks(state, measureIndex);
    const staves = [1, 2].map((staff) => {
      const used = usedTicks(state, measureIndex, staff);
      return {
        staff,
        used,
        capacity,
        remaining: capacity - used,
        status: used === capacity ? 'complete' : used < capacity ? 'incomplete' : 'overflow'
      };
    });
    return { measureIndex, number: measure?.number || measureIndex + 1, capacity, staves };
  });
  const hardIssues = measureReports.flatMap((m) => m.staves
    .filter((s) => s.status === 'overflow')
    .map((s) => ({ severity: 'error', code: 'MEASURE_OVERFLOW', message: `Ô ${m.number} staff ${s.staff} thừa ${Math.abs(s.remaining)} ticks`, measureIndex: m.measureIndex, staff: s.staff })));
  return {
    version: HYBRID_COMPOSER_VERSION,
    ok: base.ok !== false && hardIssues.length === 0,
    base,
    measureReports,
    hardIssues,
    summary: hardIssues.length ? `Hybrid score còn ${hardIssues.length} lỗi hard` : 'Hybrid score model OK'
  };
}

export function normalizeHybridCommand(command = {}) {
  const type = String(command.type || command.kind || 'note.insert');
  const measureIndex = Math.max(0, Number(command.measureIndex || 0));
  const staff = Number(command.staff) === 2 ? 2 : 1;
  const durationId = normalizeHybridDurationId(command.durationId || command.duration || 'quarter');
  const pitch = Number.isFinite(Number(command.pitch ?? command.midi)) ? Math.max(0, Math.min(127, Number(command.pitch ?? command.midi))) : 60;
  const beatRatio = Math.max(0, Math.min(1, Number(command.beatRatio ?? 1)));
  const tick = Number.isFinite(Number(command.tick)) ? Math.max(0, Number(command.tick)) : null;
  return {
    ...command,
    type,
    measureIndex,
    staff,
    durationId,
    pitch,
    beatRatio,
    tick,
    source: command.source || 'hybrid-command'
  };
}

export function applyHybridComposerCommand(state, rawCommand = {}) {
  const command = normalizeHybridCommand(rawCommand);
  if (command.tool) {
    const preflight = validateHybridPaletteCommand(command.tool, command, state);
    if (!preflight.ok) {
      return { ok: false, state, command, preflight, error: preflight.message || 'Palette command không đủ an toàn để áp dụng' };
    }
  }
  const next = cloneHybridState(state);
  const measure = next.measures?.[command.measureIndex];
  if (!measure) return { ok: false, state, command, error: `Không tìm thấy ô nhịp ${command.measureIndex + 1}` };
  measure.events ||= { 1: [], 2: [] };
  measure.events[1] ||= [];
  measure.events[2] ||= [];
  const events = measure.events[command.staff];
  const capacity = measureCapacityTicks(next, command.measureIndex);
  const currentUsed = usedTicks(next, command.measureIndex, command.staff);
  const addTicks = durationTicks(command.durationId);
  if ((command.type === 'note.insert' || command.type === 'rest.insert') && currentUsed + addTicks > capacity && command.allowOverflow !== true) {
    return { ok: false, state, command, error: `Ô ${command.measureIndex + 1} staff ${command.staff} không đủ phách cho ${command.durationId}` };
  }
  if (command.type === 'note.insert') {
    const pitchData = midiToPitch(command.pitch);
    const ev = {
      id: command.id || `hybrid_note_${Date.now()}_${Math.random().toString(16).slice(2)}`,
      type: 'note',
      rest: false,
      durationId: command.durationId,
      duration: addTicks,
      ticks: addTicks,
      ...(Number.isFinite(command.tick) ? { tick: command.tick } : {}),
      pitches: Array.isArray(command.pitches) && command.pitches.length ? command.pitches.map(Number) : [command.pitch],
      pitch: pitchData,
      label: midiToLabel(command.pitch),
      notation: { ...(command.notation || {}) },
      printObject: command.printObject === false ? false : undefined,
      hybrid: { version: HYBRID_COMPOSER_VERSION, beatRatio: command.beatRatio, tick: command.tick, source: command.source }
    };
    const insertIndex = Number.isInteger(command.insertIndex) ? Math.max(0, Math.min(events.length, command.insertIndex)) : events.length;
    events.splice(insertIndex, 0, ev);
    return { ok: true, state: next, command, event: ev, action: 'note.insert' };
  }
  if (command.type === 'rest.insert') {
    const ev = {
      id: command.id || `hybrid_rest_${Date.now()}_${Math.random().toString(16).slice(2)}`,
      type: 'rest',
      rest: true,
      durationId: command.durationId,
      duration: addTicks,
      ticks: addTicks,
      ...(Number.isFinite(command.tick) ? { tick: command.tick } : {}),
      notation: { ...(command.notation || {}) },
      printObject: command.printObject === false ? false : undefined,
      hybrid: { version: HYBRID_COMPOSER_VERSION, beatRatio: command.beatRatio, tick: command.tick, source: command.source }
    };
    const insertIndex = Number.isInteger(command.insertIndex) ? Math.max(0, Math.min(events.length, command.insertIndex)) : events.length;
    events.splice(insertIndex, 0, ev);
    return { ok: true, state: next, command, event: ev, action: 'rest.insert' };
  }
  if (command.type === 'event.delete') {
    const idx = Number(command.eventIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= events.length) return { ok: false, state, command, error: 'Không có event để xóa' };
    const [event] = events.splice(idx, 1);
    return { ok: true, state: next, command, event, action: 'event.delete' };
  }
  if (command.type === 'event.update') {
    const idx = Number(command.eventIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= events.length) return { ok: false, state, command, error: 'Không có event để sửa' };
    const old = events[idx];
    events[idx] = { ...old, ...(command.patch || {}), notation: { ...(old.notation || {}), ...(command.patch?.notation || {}) } };
    return { ok: true, state: next, command, event: events[idx], action: 'event.update' };
  }
  if (command.type === 'event.attach') {
    const idx = selectedOrLastEventIndex(next, command.measureIndex, command.staff, Number.isInteger(command.eventIndex) ? command.eventIndex : null);
    if (idx < 0) return { ok: false, state, command, error: 'Cần có nốt/nghỉ để gắn ký hiệu palette' };
    const old = events[idx];
    events[idx] = {
      ...old,
      notation: { ...(old.notation || {}), ...(command.notation || {}) },
      hybrid: { ...(old.hybrid || {}), version: HYBRID_COMPOSER_VERSION, lastPaletteCommand: command.source }
    };
    return { ok: true, state: next, command: { ...command, eventIndex: idx }, event: events[idx], action: 'event.attach' };
  }
  if (command.type === 'measure.patch') {
    measure.structure = { ...(measure.structure || {}), ...(command.patch || {}) };
    return { ok: true, state: next, command, event: null, action: 'measure.patch', patch: command.patch };
  }
  if (command.type === 'direction.append') {
    measure.structure ||= {};
    measure.structure.paletteDirections ||= [];
    const direction = {
      id: command.id || `hybrid_dir_${Date.now()}_${Math.random().toString(16).slice(2)}`,
      type: safeText(command.direction?.type || 'direction', 40),
      value: safeText(command.direction?.value || command.direction?.label || '', 160),
      label: safeText(command.direction?.label || command.direction?.value || '', 160),
      symbol: safeText(command.direction?.symbol || command.direction?.value || '', 80),
      staff: command.staff,
      beatRatio: command.beatRatio || 0,
      placement: command.direction?.placement || (command.staff === 2 ? 'below' : 'above'),
      tempoBpm: command.direction?.tempoBpm,
      tempoText: command.direction?.tempoText,
      expressionText: command.direction?.expressionText
    };
    measure.structure.paletteDirections.push(direction);
    return { ok: true, state: next, command, event: direction, action: 'direction.append' };
  }
  if (command.type === 'line.append') {
    measure.structure ||= {};
    measure.structure.lineObjects ||= [];
    const line = {
      id: command.id || `hybrid_line_${Date.now()}_${Math.random().toString(16).slice(2)}`,
      type: safeText(command.line?.type || 'line', 32),
      value: safeText(command.line?.value || '', 80),
      start: { ...(command.line?.start || {}), measureIndex: command.measureIndex, staff: command.staff },
      end: { ...(command.line?.end || {}), measureIndex: command.measureIndex, staff: command.staff },
      placement: command.line?.placement || (command.staff === 2 ? 'below' : 'above'),
      metadata: { source: command.source || 'palette-v182-line' }
    };
    measure.structure.lineObjects.push(line);
    return { ok: true, state: next, command, event: line, action: 'line.append' };
  }
  if (command.type === 'palette.unsupported') {
    return { ok: false, state, command, error: command.reason || 'Palette command chưa hỗ trợ' };
  }
  return { ok: false, state, command, error: `Hybrid command chưa hỗ trợ: ${command.type}` };
}


export function normalizeHybridSelection(state, selection = {}) {
  const measures = Array.isArray(state?.measures) ? state.measures : [];
  const maxMeasure = Math.max(0, measures.length - 1);
  const measureIndex = Math.max(0, Math.min(maxMeasure, Number(selection?.measureIndex ?? 0)));
  const staff = Number(selection?.staff) === 2 ? 2 : 1;
  const measure = measures[measureIndex] || null;
  const events = measure?.events?.[staff] || [];
  const rawIndex = selection?.eventIndex === null || selection?.eventIndex === undefined || selection?.eventIndex === '' ? NaN : Number(selection?.eventIndex);
  const hasEventIndex = Number.isInteger(rawIndex) && rawIndex >= 0 && rawIndex < events.length;
  const eventIndex = hasEventIndex ? rawIndex : null;
  const event = hasEventIndex ? events[eventIndex] : null;
  const id = selection?.id || event?.id || null;
  return {
    type: event ? 'event' : 'measure',
    kind: event ? (event.rest ? 'rest' : 'note') : 'measure',
    measureIndex,
    staff,
    eventIndex,
    id,
    path: event ? `measures.${measureIndex}.events.${staff}.${eventIndex}` : `measures.${measureIndex}.structure`,
    isEvent: Boolean(event),
    isMeasure: !event,
    raw: selection || {}
  };
}

export function getHybridSelectedObject(state, selection = {}) {
  const sel = normalizeHybridSelection(state, selection);
  const measure = state?.measures?.[sel.measureIndex] || null;
  const events = measure?.events?.[sel.staff] || [];
  const event = sel.eventIndex == null ? null : events[sel.eventIndex] || null;
  return {
    version: HYBRID_SELECTION_INSPECTOR_VERSION,
    selection: sel,
    kind: event ? (event.rest ? 'rest' : 'note') : 'measure',
    object: event || measure || null,
    event,
    measure,
    structure: measure?.structure || {},
    canEdit: Boolean(event || measure),
    canDelete: Boolean(event),
    label: event
      ? event.rest
        ? `Rest · ${event.durationId || 'quarter'} · ô ${sel.measureIndex + 1}`
        : `${(event.pitches || []).map(midiToLabel).join('+') || event.label || 'Note'} · ${event.durationId || 'quarter'} · ô ${sel.measureIndex + 1}`
      : `Measure ${sel.measureIndex + 1} · staff ${sel.staff}`
  };
}

export function summarizeHybridSelection(state, selection = {}) {
  const selected = getHybridSelectedObject(state, selection);
  const sel = selected.selection;
  return {
    version: HYBRID_SELECTION_INSPECTOR_VERSION,
    kind: selected.kind,
    measureIndex: sel.measureIndex,
    staff: sel.staff,
    eventIndex: sel.eventIndex,
    id: sel.id,
    canEdit: selected.canEdit,
    canDelete: selected.canDelete,
    label: selected.label,
    summary: selected.event
      ? `Selection v183: ${selected.label}`
      : `Selection v183: ô ${sel.measureIndex + 1} · ${sel.staff === 2 ? 'staff dưới' : 'staff trên'}`
  };
}

function normalizeEventPatch(patch = {}, oldEvent = {}) {
  const out = { ...(patch || {}) };
  if (out.durationId) {
    const d = normalizeHybridDurationId(out.durationId);
    out.durationId = d;
    out.duration = durationTicks(d);
    out.ticks = durationTicks(d);
  }
  if (Array.isArray(out.pitches)) {
    out.pitches = out.pitches.map((p) => Math.max(0, Math.min(127, Number(p) || 60))).sort((a, b) => a - b);
    if (out.pitches.length) {
      out.pitch = midiToPitch(out.pitches[0]);
      out.label = out.pitches.map(midiToLabel).join('+');
    }
  }
  if (out.rest !== undefined) {
    out.rest = Boolean(out.rest);
    out.type = out.rest ? 'rest' : 'note';
    if (out.rest) delete out.pitches;
    else if (!Array.isArray(out.pitches) && !Array.isArray(oldEvent.pitches)) out.pitches = [60];
  }
  if (out.notation) out.notation = { ...(oldEvent.notation || {}), ...(out.notation || {}) };
  out.hybrid = { ...(oldEvent.hybrid || {}), version: HYBRID_SELECTION_INSPECTOR_VERSION, lastInspectorEdit: new Date(0).toISOString() };
  return out;
}

export function applyHybridSelectionEdit(state, selection = {}, patch = {}, options = {}) {
  const sel = normalizeHybridSelection(state, selection);
  if (sel.isEvent) {
    const old = state?.measures?.[sel.measureIndex]?.events?.[sel.staff]?.[sel.eventIndex];
    const eventPatch = normalizeEventPatch(patch, old || {});
    return applyHybridComposerCommand(state, {
      type: 'event.update',
      measureIndex: sel.measureIndex,
      staff: sel.staff,
      eventIndex: sel.eventIndex,
      patch: eventPatch,
      source: options.source || 'inspector-v183-event-update'
    });
  }
  const measurePatch = patch?.structure ? patch.structure : patch;
  return applyHybridComposerCommand(state, {
    type: 'measure.patch',
    measureIndex: sel.measureIndex,
    staff: sel.staff,
    patch: measurePatch,
    source: options.source || 'inspector-v183-measure-update'
  });
}

export function applyHybridSelectionDelete(state, selection = {}, options = {}) {
  const sel = normalizeHybridSelection(state, selection);
  if (!sel.isEvent) return { ok: false, state, selection: sel, error: 'Chỉ xóa trực tiếp được note/rest đang chọn' };
  return applyHybridComposerCommand(state, {
    type: 'event.delete',
    measureIndex: sel.measureIndex,
    staff: sel.staff,
    eventIndex: sel.eventIndex,
    source: options.source || 'inspector-v183-event-delete'
  });
}

export function buildHybridWorkingDocument(state) {
  const validation = validateHybridComposerState(state);
  const musicXml = exportComposerToMusicXml(state);
  return {
    version: HYBRID_COMPOSER_VERSION,
    title: state?.title || 'Untitled',
    composer: state?.composer || '',
    divisions: COMPOSER_DIVISIONS,
    musicXml,
    validation,
    paletteCapability: HYBRID_PALETTE_CAPABILITY,
    paletteReliabilityVersion: HYBRID_PALETTE_RELIABILITY_VERSION,
    renderPolicy: {
      primary: 'verovio-mei-svg',
      fallback: 'existing-score-studio-svg',
      interaction: 'svg-object-map-overlay'
    }
  };
}

export function summarizeHybridComposer(state) {
  const doc = buildHybridWorkingDocument(state);
  const notes = (state?.measures || []).reduce((sum, m) => sum + [1, 2].reduce((s, staff) => s + (m.events?.[staff] || []).filter((ev) => !ev.rest).length, 0), 0);
  const rests = (state?.measures || []).reduce((sum, m) => sum + [1, 2].reduce((s, staff) => s + (m.events?.[staff] || []).filter((ev) => ev.rest).length, 0), 0);
  const readyPalettes = Object.values(HYBRID_PALETTE_CAPABILITY).filter((p) => p.status === 'ready').length;
  const partialPalettes = Object.values(HYBRID_PALETTE_CAPABILITY).filter((p) => p.status === 'partial').length;
  return {
    version: HYBRID_COMPOSER_VERSION,
    ok: doc.validation.ok,
    notes,
    rests,
    measures: state?.measures?.length || 0,
    readyPalettes,
    partialPalettes,
    musicXmlBytes: doc.musicXml.length,
    summary: `Hybrid v187: ${notes} nốt, ${rests} nghỉ, ${readyPalettes} palette ready, ${partialPalettes} palette partial`
  };
}
