import React, { useMemo, useRef, useState } from "react";
import { AUDIO_TO_SCORE_VERSION, TRANSCRIPTION_STAGE } from "./TranscriptionTypes.js";
import { readAudioToScoreFile } from "./AudioFileImportEngine.js";
import { analyzeAudioToScoreDraft } from "./PitchOnsetTranscriptionEngine.js";
import { refineTranscriptionDraft, buildTranscriptionReviewSummary } from "./TranscriptionReviewEngine.js";
import { transcriptionDraftToMusicXml, downloadTranscriptionMusicXml } from "./TranscriptionToMusicXml.js";
import { transcriptionDraftToScoreModel } from "./TranscriptionToScoreModel.js";
import TranscriptionPianoRoll from "./TranscriptionPianoRoll.jsx";

export default function AudioToScorePanel({ open = false, onClose = () => {}, onApplyMusicXml = () => {}, onStatus = () => {} }) {
  const fileRef = useRef(null);
  const [stage, setStage] = useState(TRANSCRIPTION_STAGE.IDLE);
  const [imported, setImported] = useState(null);
  const [draft, setDraft] = useState(null);
  const [error, setError] = useState("");
  const [quantize, setQuantize] = useState("1/16");
  const [splitMidi, setSplitMidi] = useState(60);
  const [busy, setBusy] = useState(false);
  const summary = useMemo(() => buildTranscriptionReviewSummary(draft || {}), [draft]);

  if (!open) return null;

  async function handleFile(file) {
    setError("");
    setBusy(true);
    try {
      const next = await readAudioToScoreFile(file);
      setImported(next);
      setDraft(null);
      setStage(TRANSCRIPTION_STAGE.FILE_READY);
      onStatus(`Audio To Score: đã nạp ${next.descriptor.name}`);
    } catch (err) {
      setError(err.message || String(err));
      setStage(TRANSCRIPTION_STAGE.ERROR);
    } finally {
      setBusy(false);
    }
  }

  async function analyze() {
    if (!imported) return;
    setBusy(true);
    setStage(TRANSCRIPTION_STAGE.ANALYZING);
    try {
      const raw = await analyzeAudioToScoreDraft(imported, { quantize });
      const refined = refineTranscriptionDraft(raw, { quantize, handSplitMidi: splitMidi, quantizeStrength: 1 });
      setDraft(refined);
      setStage(TRANSCRIPTION_STAGE.DRAFT_READY);
      onStatus(`Audio To Score: tạo draft ${refined.noteEvents.length} note events.`);
    } catch (err) {
      setError(err.message || String(err));
      setStage(TRANSCRIPTION_STAGE.ERROR);
    } finally {
      setBusy(false);
    }
  }

  function refine() {
    if (!draft) return;
    const refined = refineTranscriptionDraft(draft, { quantize, handSplitMidi: splitMidi, quantizeStrength: 1 });
    setDraft(refined);
    onStatus(`Audio To Score: quantize ${quantize}, split C${Math.floor(splitMidi / 12) - 1}.`);
  }

  function applyToScore() {
    if (!draft) return;
    const xml = transcriptionDraftToMusicXml(draft);
    const scoreModel = transcriptionDraftToScoreModel(draft);
    setStage(TRANSCRIPTION_STAGE.EXPORTED);
    onApplyMusicXml({ xml, title: draft.title || "Audio transcription draft", scoreModel, draft });
  }

  function downloadXml() {
    if (!draft) return;
    downloadTranscriptionMusicXml(draft);
  }

  return (
    <div className="audio-score-modal-v176" role="dialog" aria-modal="true" aria-label="Audio to Score module">
      <div className="audio-score-panel-v176">
        <header>
          <div>
            <b>🎧 Audio → Score Studio</b>
            <span>{AUDIO_TO_SCORE_VERSION} · module độc lập, không sửa trực tiếp engraving core.</span>
          </div>
          <button type="button" onClick={onClose}>Đóng</button>
        </header>

        <section className="audio-score-grid-v176">
          <div className="audio-score-card-v176">
            <h3>1. Import MP3/WAV/MP4</h3>
            <input ref={fileRef} hidden type="file" accept="audio/*,video/*,.mp3,.wav,.m4a,.mp4,.webm,.mov,.flac,.ogg" onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
            <button type="button" className="premium-important-btn" onClick={() => fileRef.current?.click()} disabled={busy}>Chọn audio/video</button>
            {imported?.descriptor && (
              <div className="audio-score-file-v176">
                <b>{imported.descriptor.name}</b>
                <span>{imported.descriptor.mediaKind} · {(imported.descriptor.size / 1024 / 1024).toFixed(2)} MB</span>
              </div>
            )}
            <label>Quantize
              <select value={quantize} onChange={(e) => setQuantize(e.target.value)}>
                <option value="1/8">1/8</option>
                <option value="1/16">1/16</option>
                <option value="1/32">1/32</option>
              </select>
            </label>
            <label>Split hands MIDI: {splitMidi}
              <input type="range" min="48" max="72" value={splitMidi} onChange={(e) => setSplitMidi(Number(e.target.value))} />
            </label>
            <button type="button" onClick={analyze} disabled={!imported || busy}>{busy ? "Đang xử lý..." : "Analyze draft"}</button>
            <button type="button" onClick={refine} disabled={!draft || busy}>Re-quantize / split</button>
            {error && <div className="audio-score-error-v176">{error}</div>}
          </div>

          <div className="audio-score-card-v176 audio-score-review-v176">
            <h3>2. Review piano roll</h3>
            <TranscriptionPianoRoll events={draft?.noteEvents || []} />
            <div className="audio-score-summary-v176">
              <span>Stage: {stage}</span>
              <span>Events: {summary.events}</span>
              <span>Chords: {summary.chords}</span>
              <span>Treble/Bass: {summary.treble}/{summary.bass}</span>
              <span>Confidence: {Math.round((summary.averageConfidence || 0) * 100)}%</span>
              <span>Low confidence: {summary.lowConfidence}</span>
            </div>
          </div>
        </section>

        <section className="audio-score-warning-v176">
          <b>Workflow an toàn:</b> v176 chỉ tạo draft để review. Không tự động ghi đè bản nhạc chính. Bấm “Apply to Score Studio” mới gửi MusicXML sang Score Studio.
          {draft?.warnings?.length ? <ul>{draft.warnings.map((w) => <li key={w}>{w}</li>)}</ul> : null}
        </section>

        <footer>
          <button type="button" onClick={downloadXml} disabled={!draft}>Tải MusicXML draft</button>
          <button type="button" className="premium-important-btn" onClick={applyToScore} disabled={!draft}>Apply to Score Studio</button>
        </footer>
      </div>
    </div>
  );
}
