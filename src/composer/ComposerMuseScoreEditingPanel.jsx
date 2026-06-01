import React, { useEffect, useMemo, useState } from 'react';
import {
  COMPOSER_MUSESCORE_EDITING_CORE_VERSION,
  applySmartBeamGroups,
  deleteSelectionRange,
  dragSelectedNotePitch,
  setSelectionSlurTie,
  copySelectionPayload,
  createComposerEditingSummary,
  pasteSelectionPayload,
  transposeSelectionByKey
} from './ComposerMuseScoreEditingCore.js';

export default function ComposerMuseScoreEditingPanel({ state, selection, onCommit, onStatus }) {
  const [range, setRange] = useState({ startMeasure: 0, endMeasure: 0, staff: 'both' });
  const [clipboard, setClipboard] = useState(null);
  const [dragPitch, setDragPitch] = useState(60);
  const maxMeasure = Math.max(0, (state?.measures?.length || 1) - 1);
  const summary = useMemo(() => createComposerEditingSummary(state, range), [state, range.startMeasure, range.endMeasure, range.staff]);
  const currentMeasure = Number.isInteger(selection?.measureIndex) ? selection.measureIndex : range.startMeasure;

  function updateRange(patch) {
    setRange((old) => ({ ...old, ...patch }));
  }
  function copyRange() {
    const payload = copySelectionPayload(state, range);
    setClipboard(payload);
    onStatus?.(`Đã copy ${payload.measures.length} ô nhịp vào clipboard v68`);
  }
  function pasteRange() {
    if (!clipboard) return;
    onCommit?.(pasteSelectionPayload(state, clipboard, currentMeasure));
    onStatus?.(`Đã paste vào ô ${currentMeasure + 1}`);
  }
  function transpose(semitones) {
    onCommit?.(transposeSelectionByKey(state, semitones, range));
    onStatus?.(`Đã transpose vùng chọn ${semitones > 0 ? '+' : ''}${semitones} semitone`);
  }
  function smartBeam() {
    const result = applySmartBeamGroups(state, currentMeasure, range.staff === '2' ? 2 : 1);
    onCommit?.(result.state);
    onStatus?.(`Auto beam v68: ${result.groups.length} nốt trong ô ${currentMeasure + 1}`);
  }

  function deleteRange() {
    onCommit?.(deleteSelectionRange(state, range));
    onStatus?.(`Đã xóa vùng chọn ô ${range.startMeasure + 1}–${range.endMeasure + 1}`);
  }
  function applyDragPitch() {
    onCommit?.(dragSelectedNotePitch(state, selection, dragPitch));
    onStatus?.(`Drag pitch: đã đổi nốt đang chọn sang MIDI ${dragPitch}`);
  }
  function bindSlurTie(type) {
    onCommit?.(setSelectionSlurTie(state, range, { [type]: true }));
    onStatus?.(`Đã áp ${type} cho vùng chọn`);
  }
  useEffect(() => {
    function onKey(e) {
      if (!e.ctrlKey && !e.metaKey && e.key === 'Delete') { e.preventDefault(); deleteRange(); }
      if (!e.ctrlKey && !e.metaKey && e.key === 'ArrowUp') { e.preventDefault(); transpose(1); }
      if (!e.ctrlKey && !e.metaKey && e.key === 'ArrowDown') { e.preventDefault(); transpose(-1); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') { e.preventDefault(); copyRange(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') { e.preventDefault(); pasteRange(); }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state, range.startMeasure, range.endMeasure, range.staff, clipboard, selection, dragPitch]);

  return (
    <div className="composer-pro-card musescore-editing-panel">
      <div className="composer-pro-head">
        <b>True Visual Editing Core v{COMPOSER_MUSESCORE_EDITING_CORE_VERSION}</b>
        <span>Click chọn nốt, drag pitch, drag slur/tie, box select, copy/paste phrase, multi-measure selection và keyboard shortcuts chuẩn.</span>
      </div>
      <div className="composer-pro-grid compact">
        <label>Ô đầu
          <input type="number" min="1" max={maxMeasure + 1} value={range.startMeasure + 1} onChange={(e) => updateRange({ startMeasure: Math.max(0, Number(e.target.value) - 1) })} />
        </label>
        <label>Ô cuối
          <input type="number" min="1" max={maxMeasure + 1} value={range.endMeasure + 1} onChange={(e) => updateRange({ endMeasure: Math.max(0, Number(e.target.value) - 1) })} />
        </label>
        <label>Staff
          <select value={range.staff} onChange={(e) => updateRange({ staff: e.target.value })}>
            <option value="both">Hai tay</option>
            <option value="1">Tay phải</option>
            <option value="2">Tay trái</option>
          </select>
        </label>
      </div>
      <div className="composer-pro-status-grid">
        <span>Sự kiện chọn</span><b>{summary.selectedEvents}</b>
        <span>Số ô</span><b>{summary.selectedMeasures}</b>
        <span>Quãng nốt</span><b>{summary.pitchRange}</b>
      </div>
      <div className="composer-pro-actions">
        <button onClick={copyRange}>Copy vùng</button>
        <button onClick={pasteRange} disabled={!clipboard}>Paste vào ô đang chọn</button>
        <button onClick={() => transpose(1)}>Transpose +1</button>
        <button onClick={() => transpose(-1)}>Transpose -1</button>
        <button onClick={() => transpose(12)}>+ Octave</button>
        <button onClick={() => transpose(-12)}>- Octave</button>
        <button className="premium-important-btn" onClick={smartBeam}>Auto Beam ô hiện tại</button>
        <button className="danger-icon" onClick={deleteRange}>Xóa vùng chọn</button>
        <button onClick={() => bindSlurTie('slur')}>Drag Slur vùng</button>
        <button onClick={() => bindSlurTie('tie')}>Drag Tie vùng</button>
      </div>
      <div className="composer-pro-grid compact">
        <label>Drag pitch MIDI<input type="range" min="21" max="108" value={dragPitch} onChange={(e) => setDragPitch(Number(e.target.value))} /></label>
        <b>{dragPitch}</b>
        <button onClick={applyDragPitch}>Áp pitch vào nốt đang chọn</button>
        <span>Shortcuts: Delete, ↑/↓, Ctrl+C, Ctrl+V</span>
      </div>
    </div>
  );
}
