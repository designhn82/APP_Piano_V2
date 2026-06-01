import React from "react";

export default function TranscriptionPianoRoll({ events = [] }) {
  const maxTick = Math.max(1920, ...events.map((ev) => Number(ev.startTick || 0) + Number(ev.durationTicks || 0)));
  const pitches = events.flatMap((ev) => ev.pitches || [60]);
  const minPitch = Math.min(36, ...pitches);
  const maxPitch = Math.max(84, ...pitches);
  const pitchRange = Math.max(1, maxPitch - minPitch + 1);
  return (
    <div className="transcription-pianoroll-v176" aria-label="Audio transcription piano roll preview">
      {events.map((ev) => {
        const x = (Number(ev.startTick || 0) / maxTick) * 100;
        const w = Math.max(0.8, (Number(ev.durationTicks || 120) / maxTick) * 100);
        const pitch = (ev.pitches || [60])[0];
        const y = 100 - (((pitch - minPitch) / pitchRange) * 92 + 4);
        return <span key={ev.id} className={`tr-note-v176 staff-${ev.staff || 1}`} style={{ left: `${x}%`, width: `${w}%`, top: `${y}%` }} title={`${ev.midiName || pitch} · ${Math.round((ev.confidence || 0) * 100)}%`} />;
      })}
      {!events.length && <em>Chưa có nốt nhận diện. Hãy import file rồi bấm Analyze.</em>}
    </div>
  );
}
