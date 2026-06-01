import React, { useEffect, useMemo, useRef, useState } from "react";
import { DURATION_OPTIONS, midiToLabel } from "./ComposerEngine.js";
import {
  SCORE_STUDIO_PRO_SUITE_VERSION,
  addStateToCustomSongbook,
  applyAutoBeamToMeasure,
  applyLyricChordToSelected,
  applyLyricsToMeasure,
  downloadJson,
  duplicateSelectedEvent,
  getSelectedEvent,
  loadCustomSongbook,
  makeKeyboardShortcutHelp,
  makePerformancePackage,
  markSelectedTuplet,
  nudgeSelectedPitch,
  pasteEventAfterSelection,
  saveCustomSongbook,
  selectionLabel,
  setSelectedVoice,
  summarizeScoreStudio,
  toggleSelectedGrace
} from "./ComposerProSuiteTools.js";
import { changeSelectedDuration, deleteSelectedComposerEvent, moveSelectedComposerEvent } from "./ComposerMeasureEditor.js";

export default function ScoreStudioProSuitePanel({
  state,
  xml,
  selection,
  onCommit,
  onSelectionChange,
  onStatus,
  onPlayXml,
  onOpenXml,
  onSaveXml,
  onStartPractice
}) {
  const [eventClipboard, setEventClipboard] = useState(null);
  const [lyricsText, setLyricsText] = useState("");
  const [chordText, setChordText] = useState("");
  const [songbook, setSongbook] = useState(() => loadCustomSongbook());
  const [tags, setTags] = useState("practice, custom");
  const [recordingStatus, setRecordingStatus] = useState("Chưa ghi màn hình");
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const selectedEvent = useMemo(() => getSelectedEvent(state, selection), [state, selection]);
  const summary = useMemo(() => summarizeScoreStudio(state), [state]);
  const shortcutHelp = useMemo(() => makeKeyboardShortcutHelp(), []);
  const durationIds = useMemo(() => DURATION_OPTIONS.map((d) => d.id), []);

  function commit(next, message, nextSelection = null) {
    onCommit?.(next);
    if (nextSelection) onSelectionChange?.(nextSelection);
    if (message) onStatus?.(message);
  }

  useEffect(() => {
    function onKeyDown(e) {
      const target = e.target;
      const tag = target?.tagName?.toLowerCase?.();
      if (["input", "textarea", "select"].includes(tag)) return;
      const hasSelected = !!getSelectedEvent(state, selection);
      if ((e.key === "Delete" || e.key === "Backspace") && hasSelected) {
        e.preventDefault();
        commit(deleteSelectedComposerEvent(state, selection), "Đã xóa nốt bằng phím Delete", { ...selection, eventIndex: null });
      } else if (e.key === "ArrowUp" && hasSelected) {
        e.preventDefault(); commit(nudgeSelectedPitch(state, selection, 1), "Đã nâng cao độ bằng phím ↑");
      } else if (e.key === "ArrowDown" && hasSelected) {
        e.preventDefault(); commit(nudgeSelectedPitch(state, selection, -1), "Đã hạ cao độ bằng phím ↓");
      } else if (e.key === "ArrowLeft" && hasSelected) {
        e.preventDefault(); const res = moveSelectedComposerEvent(state, selection, -1); commit(res.state, "Đã chuyển chọn sang trái", res.selection);
      } else if (e.key === "ArrowRight" && hasSelected) {
        e.preventDefault(); const res = moveSelectedComposerEvent(state, selection, 1); commit(res.state, "Đã chuyển chọn sang phải", res.selection);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "c" && hasSelected) {
        e.preventDefault(); setEventClipboard(JSON.parse(JSON.stringify(getSelectedEvent(state, selection)))); onStatus?.("Đã copy nốt đang chọn");
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v" && eventClipboard) {
        e.preventDefault(); const res = pasteEventAfterSelection(state, selection, eventClipboard); commit(res.state, "Đã paste nốt", res.selection);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d" && hasSelected) {
        e.preventDefault(); const res = duplicateSelectedEvent(state, selection); commit(res.state, "Đã duplicate nốt", res.selection);
      } else if (/^[1-7]$/.test(e.key) && hasSelected) {
        const map = { 1: "whole", 2: "half", 3: "quarter", 4: "eighth", 5: "sixteenth", 6: "thirty-second", 7: "sixty-fourth" };
        e.preventDefault(); commit(changeSelectedDuration(state, selection, map[e.key]), `Đã đổi trường độ: ${map[e.key]}`);
      } else if (e.code === "Space") {
        e.preventDefault(); onPlayXml?.({ xml, title: state.title, state });
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [state, selection, eventClipboard, xml]);

  function saveToCustomSongbook() {
    const next = addStateToCustomSongbook(songbook, state, xml, tags);
    setSongbook(next); saveCustomSongbook(next);
    onStatus?.("Đã lưu bản soạn vào Songbook cá nhân");
  }

  async function importCustomSongbook(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const list = Array.isArray(data) ? data : Array.isArray(data.items) ? data.items : [];
      const merged = [...list, ...songbook].slice(0, 200);
      setSongbook(merged); saveCustomSongbook(merged);
      onStatus?.(`Đã nhập ${list.length} bài vào Songbook cá nhân`);
    } catch (err) {
      alert(`Không nhập được songbook: ${err?.message || err}`);
    }
  }

  async function startScreenRecording() {
    try {
      if (!navigator.mediaDevices?.getDisplayMedia) {
        setRecordingStatus("Trình duyệt không hỗ trợ ghi màn hình"); return;
      }
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      chunksRef.current = [];
      const rec = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm" });
      recorderRef.current = rec;
      rec.ondataavailable = (e) => { if (e.data?.size) chunksRef.current.push(e.data); };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "video/webm" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = `${state.title || "score-studio-performance"}.webm`; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
        stream.getTracks().forEach((t) => t.stop());
        setRecordingStatus("Đã xuất video WebM");
      };
      rec.start();
      setRecordingStatus("Đang ghi màn hình/âm thanh tab...");
      onPlayXml?.({ xml, title: state.title, state });
    } catch (err) {
      setRecordingStatus(`Không thể ghi: ${err?.message || err}`);
    }
  }

  function stopScreenRecording() {
    try { recorderRef.current?.stop?.(); } catch {}
  }

  return (
    <div className="score-studio-suite side-section">
      <div className="score-studio-suite-head">
        <div>
          <b>Score Studio Pro Suite v{SCORE_STUDIO_PRO_SUITE_VERSION}</b>
          <span>Selection/Edit · Multi-voice · Beam/Tuplet/Grace · Lyrics/Chord · Songbook Manager · Performance Export</span>
        </div>
        <em>{summary.measures} ô · {summary.noteCount} nốt · voice max {summary.maxVoice}</em>
      </div>

      <details open className="score-studio-block"><summary>55 · Selection / Edit Mode</summary>
        <div className="mini-status">{selectionLabel(state, selection)}</div>
        <div className="studio-button-grid">
          <button disabled={!selectedEvent} onClick={() => commit(nudgeSelectedPitch(state, selection, 1), "Nâng cao độ nốt chọn")}>↑ Cao độ</button>
          <button disabled={!selectedEvent} onClick={() => commit(nudgeSelectedPitch(state, selection, -1), "Hạ cao độ nốt chọn")}>↓ Cao độ</button>
          <button disabled={!selectedEvent} onClick={() => { setEventClipboard(JSON.parse(JSON.stringify(selectedEvent))); onStatus?.("Đã copy nốt đang chọn"); }}>Copy nốt</button>
          <button disabled={!eventClipboard} onClick={() => { const res = pasteEventAfterSelection(state, selection, eventClipboard); commit(res.state, "Đã paste nốt", res.selection); }}>Paste nốt</button>
          <button disabled={!selectedEvent} onClick={() => { const res = duplicateSelectedEvent(state, selection); commit(res.state, "Đã duplicate nốt", res.selection); }}>Duplicate</button>
          <button className="danger-icon" disabled={!selectedEvent} onClick={() => commit(deleteSelectedComposerEvent(state, selection), "Đã xóa nốt đang chọn", { ...selection, eventIndex: null })}>Delete</button>
        </div>
        <small>{shortcutHelp}</small>
      </details>

      <details className="score-studio-block"><summary>56 · Multi-voice</summary>
        <div className="studio-button-grid">
          {[1, 2, 3, 4].map((v) => <button key={v} disabled={!selectedEvent} onClick={() => commit(setSelectedVoice(state, selection, v), `Đã chuyển nốt chọn sang voice ${v}`)}>Voice {v}</button>)}
        </div>
        <small>Voice 1/3 thường dùng tay phải, voice 2/4 thường dùng tay trái. Export MusicXML giữ voice để sau này nâng layout nhiều bè.</small>
      </details>

      <details className="score-studio-block"><summary>57 · Beam / Tuplet / Grace</summary>
        <div className="studio-button-grid">
          <button onClick={() => commit(applyAutoBeamToMeasure(state, selection.measureIndex, selection.staff), "Đã auto beam ô đang chọn")}>Auto beam ô</button>
          <button disabled={!selectedEvent} onClick={() => commit(markSelectedTuplet(state, selection, "eighth-triplet"), "Đã chuyển nốt chọn thành móc đơn liên ba")}>Triplet 1/8</button>
          <button disabled={!selectedEvent} onClick={() => commit(markSelectedTuplet(state, selection, "sixteenth-triplet"), "Đã chuyển nốt chọn thành móc kép liên ba")}>Triplet 1/16</button>
          <button disabled={!selectedEvent} onClick={() => commit(toggleSelectedGrace(state, selection), "Đã bật/tắt grace note")}>Grace on/off</button>
        </div>
      </details>

      <details className="score-studio-block"><summary>58 · Lyrics + Chord Symbol Editor</summary>
        <div className="composer-notation-grid">
          <label>Lyric<input value={lyricsText} onChange={(e) => setLyricsText(e.target.value)} placeholder="quê hương..." /></label>
          <label>Chord<input value={chordText} onChange={(e) => setChordText(e.target.value)} placeholder="C, Am, G7..." /></label>
        </div>
        <div className="studio-button-grid">
          <button disabled={!selectedEvent} onClick={() => commit(applyLyricChordToSelected(state, selection, { lyric: lyricsText, chordSymbol: chordText }), "Đã gán lời/hợp âm vào nốt chọn")}>Áp dụng vào nốt</button>
          <button onClick={() => commit(applyLyricsToMeasure(state, selection, lyricsText), "Đã rải lời theo các nốt trong ô")}>Rải lời vào ô</button>
        </div>
        <small>{summary.lyricCount} lyric · {summary.chordCount} chord symbol trong bản hiện tại.</small>
      </details>

      <details className="score-studio-block"><summary>59 · Songbook Manager</summary>
        <label>Tag<input value={tags} onChange={(e) => setTags(e.target.value)} /></label>
        <div className="studio-button-grid">
          <button className="premium-important-btn" onClick={saveToCustomSongbook}>Lưu vào Songbook cá nhân</button>
          <button onClick={() => downloadJson({ version: 59, items: songbook }, "score-studio-songbook-backup.json")}>Xuất backup</button>
          <label className="composer-import-file-btn compact">Nhập backup<input type="file" accept=".json" onChange={(e) => importCustomSongbook(e.target.files?.[0]).finally(() => { e.target.value = ""; })} /></label>
        </div>
        <div className="songbook-manager-list">{songbook.slice(0, 5).map((it) => <button key={it.id} onClick={() => { onOpenXml?.({ xml: it.xml, title: it.title, state: it.state }); onStatus?.(`Đã mở ${it.title} từ Songbook cá nhân`); }}>{it.title}</button>)}</div>
      </details>

      <details className="score-studio-block"><summary>60 · Performance Export / Recording</summary>
        <div className="studio-button-grid">
          <button onClick={() => downloadJson(makePerformancePackage({ state, xml, title: state.title }), `${state.title || "score-studio"}-performance-package.json`)}>Tải performance package</button>
          <button className="play premium-important-btn" onClick={() => onPlayXml?.({ xml, title: state.title, state })}>Phát để ghi</button>
          <button onClick={startScreenRecording}>Ghi màn hình WebM</button>
          <button onClick={stopScreenRecording}>Dừng ghi</button>
        </div>
        <div className="mini-status">{recordingStatus}</div>
      </details>
    </div>
  );
}
