import {
  addEventToComposer,
  addMeasure,
  applyNotationToLastEvent,
  cloneComposerState,
  deleteLastEvent,
  exportComposerToMusicXml,
  getDuration,
  midiToLabel,
  removeLastMeasure
} from "./ComposerEngine.js";

export const COMPOSER_COMMAND_VERSION = 75;

function staffKey(staff) {
  return Number(staff) === 2 ? 2 : 1;
}

export function getSelectedComposerEvent(state, selection = {}) {
  const mi = Number(selection.measureIndex ?? 0);
  const staff = staffKey(selection.staff);
  const events = state?.measures?.[mi]?.events?.[staff] || [];
  const ei = Number(selection.eventIndex);
  if (!Number.isInteger(ei) || ei < 0 || ei >= events.length) return null;
  return events[ei] || null;
}

export function updateSelectedComposerEvent(state, selection = {}, updater = (ev) => ev) {
  const next = cloneComposerState(state);
  const mi = Number(selection.measureIndex ?? 0);
  const staff = staffKey(selection.staff);
  const events = next?.measures?.[mi]?.events?.[staff];
  const ei = Number(selection.eventIndex);
  if (!Array.isArray(events) || !Number.isInteger(ei) || ei < 0 || ei >= events.length) return next;
  events[ei] = updater({ ...events[ei], notation: { ...(events[ei].notation || {}) } });
  return next;
}

export function deleteSelectedComposerEvent(state, selection = {}) {
  const next = cloneComposerState(state);
  const mi = Number(selection.measureIndex ?? 0);
  const staff = staffKey(selection.staff);
  const events = next?.measures?.[mi]?.events?.[staff];
  const ei = Number(selection.eventIndex);
  if (!Array.isArray(events) || !Number.isInteger(ei) || ei < 0 || ei >= events.length) return next;
  events.splice(ei, 1);
  return next;
}

export function transposeSelectedComposerEvent(state, selection = {}, semitone = 1) {
  return updateSelectedComposerEvent(state, selection, (ev) => {
    if (ev.rest) return ev;
    const nextPitches = (ev.pitches || []).map((p) => Math.max(21, Math.min(108, Number(p) + semitone)));
    return { ...ev, pitches: Array.from(new Set(nextPitches)).sort((a, b) => a - b) };
  });
}

export function copyComposerMeasure(state, selection = {}) {
  const mi = Number(selection.measureIndex ?? 0);
  const measure = state?.measures?.[mi];
  return measure ? cloneComposerState({ measures: [measure] }).measures[0] : null;
}

export function pasteComposerMeasure(state, selection = {}, clipboard = null) {
  if (!clipboard) return state;
  const next = cloneComposerState(state);
  const mi = Math.max(0, Math.min(next.measures.length - 1, Number(selection.measureIndex ?? 0)));
  next.measures[mi] = {
    ...cloneComposerState({ measures: [clipboard] }).measures[0],
    number: mi + 1
  };
  next.measures = next.measures.map((m, i) => ({ ...m, number: i + 1 }));
  return next;
}

export function executeComposerCommand(commandId, context = {}) {
  const state = context.state;
  const selection = context.selection || { measureIndex: 0, staff: 1, eventIndex: null };
  const measureIndex = Number(context.measureIndex ?? selection.measureIndex ?? 0);
  const staff = staffKey(context.staff ?? selection.staff);
  const durationId = context.durationId || "quarter";
  const pitch = Number(context.pitch || 60);
  const notation = context.notation || {};

  switch (commandId) {
    case "note.add":
      return {
        state: addEventToComposer(state, { measureIndex, staff, pitch, durationId, rest: false, notation }),
        status: `Đã thêm ${midiToLabel(pitch)} · ${getDuration(durationId).label}`,
        selection: { measureIndex, staff, eventIndex: null }
      };
    case "rest.add":
      return {
        state: addEventToComposer(state, { measureIndex, staff, durationId, rest: true, notation }),
        status: `Đã thêm dấu nghỉ ${getDuration(durationId).label}`,
        selection: { measureIndex, staff, eventIndex: null }
      };
    case "note.delete":
      if (Number.isInteger(Number(selection.eventIndex))) {
        return { state: deleteSelectedComposerEvent(state, selection), status: "Đã xóa nốt đang chọn", selection: { ...selection, eventIndex: null } };
      }
      return { state: deleteLastEvent(state, { measureIndex, staff }), status: "Đã xóa nốt cuối trong ô đang chọn", selection };
    case "note.transpose.up":
      return { state: transposeSelectedComposerEvent(state, selection, 1), status: "Đã nâng cao độ nốt đang chọn +1 semitone", selection };
    case "note.transpose.down":
      return { state: transposeSelectedComposerEvent(state, selection, -1), status: "Đã hạ cao độ nốt đang chọn -1 semitone", selection };
    case "notation.apply":
      return { state: applyNotationToLastEvent(state, { measureIndex, staff, notation }), status: "Đã áp dụng ký hiệu vào nốt/hợp âm cuối", selection };
    case "measure.add":
      return { state: addMeasure(state), status: "Đã thêm ô nhịp", selection };
    case "measure.removeLast":
      return { state: removeLastMeasure(state), status: "Đã xóa ô nhịp cuối", selection: { ...selection, measureIndex: Math.max(0, measureIndex - 1) } };
    case "measure.copy":
      return { state, status: "Đã copy ô nhịp", selection, clipboard: copyComposerMeasure(state, selection) };
    case "measure.paste":
      return { state: pasteComposerMeasure(state, selection, context.clipboard), status: "Đã paste ô nhịp", selection };
    case "xml.export":
      return { state, status: "Đã chuẩn bị MusicXML export", selection, xml: exportComposerToMusicXml(state) };
    default:
      return { state, status: `Command chưa hỗ trợ: ${commandId}`, selection };
  }
}
