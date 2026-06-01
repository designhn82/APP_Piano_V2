// src/composer/ComposerProSuiteTools.js
// Score Studio Pro v55-v60 helpers: selection edit, multi-voice, auto notation, songbook manager and performance export.

import { cloneComposerState, createEventId, getDuration, midiToLabel, normalizeComposerState } from "./ComposerEngine.js";

export const SCORE_STUDIO_PRO_SUITE_VERSION = 60;
export const CUSTOM_SONGBOOK_STORAGE_KEY = "piano.scoreStudio.customSongbook.v59";

export function getSelectedEvent(state, selection = {}) {
  const mi = Number(selection.measureIndex ?? 0);
  const st = Number(selection.staff ?? 1) === 2 ? 2 : 1;
  const ei = Number(selection.eventIndex);
  if (!Number.isInteger(ei) || ei < 0) return null;
  return state?.measures?.[mi]?.events?.[st]?.[ei] || null;
}

export function updateSelectedEvent(state, selection = {}, updater) {
  const next = cloneComposerState(state);
  const mi = Number(selection.measureIndex ?? 0);
  const st = Number(selection.staff ?? 1) === 2 ? 2 : 1;
  const ei = Number(selection.eventIndex);
  const ev = next.measures?.[mi]?.events?.[st]?.[ei];
  if (!ev) return normalizeComposerState(next);
  const updated = typeof updater === "function" ? updater({ ...ev, pitches: Array.isArray(ev.pitches) ? [...ev.pitches] : undefined, notation: { ...(ev.notation || {}) } }) : updater;
  next.measures[mi].events[st][ei] = { ...ev, ...updated };
  return normalizeComposerState(next);
}

export function setSelectedPitch(state, selection, midi) {
  return updateSelectedEvent(state, selection, (ev) => {
    if (ev.rest) return ev;
    return { ...ev, pitches: [Math.max(0, Math.min(127, Number(midi) || 60))] };
  });
}

export function nudgeSelectedPitch(state, selection, semitones = 1) {
  return updateSelectedEvent(state, selection, (ev) => {
    if (ev.rest) return ev;
    return { ...ev, pitches: (ev.pitches || []).map((p) => Math.max(0, Math.min(127, Number(p) + semitones))) };
  });
}

export function setSelectedVoice(state, selection, voice = 1) {
  return updateSelectedEvent(state, selection, (ev) => ({ ...ev, voice: Math.max(1, Math.min(4, Number(voice) || 1)) }));
}

export function duplicateSelectedEvent(state, selection = {}) {
  const next = cloneComposerState(state);
  const mi = Number(selection.measureIndex ?? 0);
  const st = Number(selection.staff ?? 1) === 2 ? 2 : 1;
  const ei = Number(selection.eventIndex);
  const ev = next.measures?.[mi]?.events?.[st]?.[ei];
  if (!ev) return { state: normalizeComposerState(next), selection };
  const clone = JSON.parse(JSON.stringify(ev));
  clone.id = createEventId(ev.rest ? "rest" : "note");
  next.measures[mi].events[st].splice(ei + 1, 0, clone);
  return { state: normalizeComposerState(next), selection: { ...selection, eventIndex: ei + 1 } };
}

export function pasteEventAfterSelection(state, selection = {}, eventPayload) {
  const next = cloneComposerState(state);
  const mi = Number(selection.measureIndex ?? 0);
  const st = Number(selection.staff ?? 1) === 2 ? 2 : 1;
  const list = next.measures?.[mi]?.events?.[st];
  if (!Array.isArray(list) || !eventPayload) return { state: normalizeComposerState(next), selection };
  const ei = Number.isInteger(Number(selection.eventIndex)) ? Number(selection.eventIndex) : list.length - 1;
  const clone = JSON.parse(JSON.stringify(eventPayload));
  clone.id = createEventId(clone.rest ? "rest" : "note");
  list.splice(Math.max(0, ei + 1), 0, clone);
  return { state: normalizeComposerState(next), selection: { ...selection, staff: st, measureIndex: mi, eventIndex: Math.max(0, ei + 1) } };
}

export function applyAutoBeamToMeasure(state, measureIndex = 0, staff = 1) {
  const next = cloneComposerState(state);
  const mi = Number(measureIndex || 0);
  const st = Number(staff) === 2 ? 2 : 1;
  const list = next.measures?.[mi]?.events?.[st] || [];
  let group = [];
  function flush() {
    if (!group.length) return;
    group.forEach((idx, pos) => {
      const ev = list[idx];
      ev.notation = { ...(ev.notation || {}) };
      ev.notation.beam = group.length === 1 ? "" : pos === 0 ? "begin" : pos === group.length - 1 ? "end" : "continue";
    });
    group = [];
  }
  list.forEach((ev, idx) => {
    const isBeamable = !ev.rest && ["eighth", "16th", "32nd", "64th"].includes(ev.durationId);
    if (isBeamable) group.push(idx); else flush();
    if (group.length >= 4) flush();
  });
  flush();
  return normalizeComposerState(next);
}

export function toggleSelectedGrace(state, selection = {}) {
  return updateSelectedEvent(state, selection, (ev) => ({ ...ev, notation: { ...(ev.notation || {}), grace: !ev.notation?.grace } }));
}

export function markSelectedTuplet(state, selection = {}, durationId = "eighth-triplet") {
  const dur = getDuration(durationId);
  return updateSelectedEvent(state, selection, (ev) => ({ ...ev, duration: dur.ticks, durationId: dur.id }));
}

export function applyLyricChordToSelected(state, selection = {}, { lyric = "", chordSymbol = "" } = {}) {
  return updateSelectedEvent(state, selection, (ev) => ({
    ...ev,
    notation: {
      ...(ev.notation || {}),
      ...(lyric !== undefined ? { lyric: String(lyric).slice(0, 80) } : {}),
      ...(chordSymbol !== undefined ? { chordSymbol: String(chordSymbol).slice(0, 24) } : {})
    }
  }));
}

export function applyLyricsToMeasure(state, selection = {}, lyricText = "") {
  const next = cloneComposerState(state);
  const words = String(lyricText || "").split(/\s+/).filter(Boolean);
  const mi = Number(selection.measureIndex ?? 0);
  const st = Number(selection.staff ?? 1) === 2 ? 2 : 1;
  const list = next.measures?.[mi]?.events?.[st] || [];
  let wi = 0;
  for (const ev of list) {
    if (ev.rest) continue;
    ev.notation = { ...(ev.notation || {}), lyric: words[wi] || "" };
    wi += 1;
  }
  return normalizeComposerState(next);
}

export function summarizeScoreStudio(state = {}) {
  let noteCount = 0, restCount = 0, lyricCount = 0, chordCount = 0, maxVoice = 1;
  for (const m of state.measures || []) {
    for (const st of [1, 2]) {
      for (const ev of m.events?.[st] || []) {
        maxVoice = Math.max(maxVoice, Number(ev.voice || (st === 2 ? 2 : 1)) || 1);
        if (ev.rest) restCount += 1;
        else noteCount += ev.pitches?.length || 0;
        if (ev.notation?.lyric) lyricCount += 1;
        if (ev.notation?.chordSymbol) chordCount += 1;
      }
    }
  }
  return { noteCount, restCount, lyricCount, chordCount, maxVoice, measures: state.measures?.length || 0 };
}

export function loadCustomSongbook() {
  try { return JSON.parse(localStorage.getItem(CUSTOM_SONGBOOK_STORAGE_KEY) || "[]"); } catch { return []; }
}
export function saveCustomSongbook(list = []) {
  localStorage.setItem(CUSTOM_SONGBOOK_STORAGE_KEY, JSON.stringify(Array.isArray(list) ? list.slice(0, 200) : []));
}
export function addStateToCustomSongbook(list, state, xml, tags = "") {
  const item = { id: `custom_${Date.now()}_${Math.random().toString(16).slice(2)}`, title: state.title || "Bản tự soạn", composer: state.composer || "", tags, createdAt: new Date().toISOString(), state, xml };
  return [item, ...(Array.isArray(list) ? list : [])].slice(0, 200);
}

export function downloadJson(data, filename = "score-studio.json") {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}

export function makePerformancePackage({ state, xml, title = "performance" } = {}) {
  return { version: 60, kind: "score-studio-performance-package", title, exportedAt: new Date().toISOString(), stateSummary: summarizeScoreStudio(state), state, musicxml: xml };
}

export function makeKeyboardShortcutHelp() {
  return ["Delete: xóa nốt", "←/→: chọn nốt trước/sau", "↑/↓: đổi cao độ", "Ctrl+C/V: copy/paste nốt", "Ctrl+D: duplicate", "1-7: đổi trường độ", "R: thêm nghỉ", "Space: phát trên khuông"].join(" · ");
}

export function selectionLabel(state, selection) {
  const ev = getSelectedEvent(state, selection);
  if (!ev) return "Chưa chọn nốt";
  const name = ev.rest ? "Nghỉ" : (ev.pitches || []).map(midiToLabel).join("+");
  return `${name} · voice ${ev.voice || (selection.staff === 2 ? 2 : 1)} · ${ev.durationId || ev.duration}`;
}
