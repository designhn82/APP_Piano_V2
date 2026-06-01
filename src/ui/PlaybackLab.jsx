import "./styles.css";
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import OSMD from "opensheetmusicdisplay";
import { STRESS_SCORE_XML } from "../samples/stressScore.js";
import { buildMuseScoreLikePlaybackTimeline } from "../core/timeline/buildTimeline.js";
import { ticksToSeconds, secondsToTicks } from "../core/musicxml/time.js";
import { activeEventAt, activeNotesAt } from "../core/timeline/onsetEvents.js";
import { getVisualActiveNoteState } from "../core/timeline/VisualActiveNoteEngine.js";
import { midiName } from "../core/musicxml/pitch.js";
import { readXmlFile } from "../core/reader.js";
import { PianoAudioEngine } from "../audio/PianoAudioEngine.js";
import WebMidiBridge from "../audio/WebMidiBridge.js";
import { loadScoreSource } from "../sources/ScoreSourceAdapter.js";
import { summarizeMidiImportReport } from "../midi/MidiImportDiagnostics.js";
import { MIDI_CONVERSION_PROFILES, MIDI_CONVERSION_PROFILE_ORDER } from "../midi/MidiConversionProfiles.js";
import { createMidiPracticeReport, findNextPracticeStepIndex, findPreviousPracticeStepIndex } from "../midi/MidiPracticeDiagnostics.js";
import { PlaybackScheduler } from "../audio/PlaybackScheduler.js";
import { runSelfTests } from "../tests/selfTests.js";
import PixiWaterfall from "./PixiWaterfall.jsx?phase=97-restore-v88-effects";
import Phase10PracticeProPanel from "./Phase10PracticeProPanel.jsx";
import Phase12CourseCoachPanel from "./Phase12CourseCoachPanel.jsx";
import Phase13CourseLessonListPro from "./Phase13CourseLessonListPro.jsx";
import CoursePracticeEngine from "../practice/CoursePracticeEngine.jsx";
import PracticeDiagnosticsPanel from "./PracticeDiagnosticsPanel.jsx";
import PracticeReportPanel from "./PracticeReportPanel.jsx";
import VietnameseSongbookPanel from "./VietnameseSongbookPanel.jsx";
import Phase15CourseScoreLoaderPanel from "./Phase15CourseScoreLoaderPanel.jsx";
import ComposerPanel from "../composer/ComposerPanel.jsx";
import ComposerProfessionalPalette from "../composer/ComposerProfessionalPalette.jsx";
import AudioToScorePanel from "../transcription/AudioToScorePanel.jsx";
import { PROFESSIONAL_PALETTE_GROUPS } from "../composer/ComposerPaletteCatalog.js";
import DiagnosticsPanel from "../diagnostics/DiagnosticsPanel.jsx";
import AiPracticeCoachPanel from "./AiPracticeCoachPanel.jsx";
import PanelErrorBoundary from "./PanelErrorBoundary.jsx";
import { loadLessonScore, unloadCourseScore } from "../practice/CourseLessonScoreLoader.js";

import {
  scanXmlFiles,
  importXmlFromUrl,
  groupLibrary,
  searchLibrary
} from "../library/LibraryScanner.js";
import { scanInternetXmlLibraryMulti } from "../library/OnlineXmlCrawler.js";
import { putOnlineScoresXml } from "../library/PianoOnlineLibraryDB.js";
import {
  readScoreLibrary,
  writeScoreLibrary,
  compactScoreRecord,
  storeScorePayload,
  resolveScoreRecord,
  deleteScoreRecord,
  repairScoreLibrary,
  createScoreLibraryBackup,
  importScoreLibraryBackupObject
} from "../library/ScoreLibraryEngine.js";
import {
  loadLibrary,
  saveLibrary,
  upsertLibraryItems,
  removeLibraryItem,
  exportLibraryJson as exportLibraryItemsJson,
  importLibraryJsonText,
  downloadTextFile
} from "../library/LibraryStore.js";
import {
  createEmptyPracticeStats,
  accuracy as practiceAccuracy,
  recordWrongNote,
  buildPracticeReport
} from "../practice/PracticeReport.js";
import { createEnhancedPracticeReport } from "../practice/PracticeScoringEngine.js";
import {
  getMeasureOptions,
  resolveLoopRange,
  expectedPitchesForEvent,
  findNextLoopStepIndex,
  findPreviousLoopStepIndex,
  nextStepOrLoopStart,
  recommendLoopTempo,
  createLoopPracticeReport
} from "../practice/LoopPracticeEngine.js";
import {
  loadPracticeReportHistory,
  savePracticeReportToHistory,
  clearPracticeReportHistory
} from "../practice/PracticeSessionRecorder.js";
import {
  PIANO_COURSE,
  flattenCourse,
  lessonProgressKey,
  buildLessonMusicXml,
  expandLessonExerciseSequence,
  midiToName
} from "../practice/PianoCourse.js";
import { autoSaveCourseReport, autoProgressToast } from "../practice/CourseAutoProgressBridge.js";

const OpenSheetMusicDisplay = OSMD.OpenSheetMusicDisplay || OSMD;

const WHITE_PITCHES = new Set([0, 2, 4, 5, 7, 9, 11]);
const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

const SIDEBAR_TABS = [
  { id: "library", label: "Thư viện", short: "TV" },
  { id: "import", label: "Import", short: "IM" },
  { id: "academy", label: "Academy", short: "AC" },
  { id: "coach", label: "Coach Pro", short: "CP" },
  { id: "practice", label: "Luyện tập", short: "LT" },
  { id: "midi", label: "MIDI Debug", short: "MD" },
  { id: "composer", label: "Score Studio", short: "SS" },
  { id: "qa", label: "QA Center", short: "QA" },
  { id: "ai", label: "AI Coach", short: "AI" },
  { id: "settings", label: "Cài đặt", short: "CD" }
];


// v173.1: Score Studio uses ComposerProfessionalPalette + PROFESSIONAL_PALETTE_GROUPS only.
// The old hard-coded v86 sidebar palette was removed to avoid version mixing.

const SCORE_STUDIO_PALETTE_GROUP_IDS = PROFESSIONAL_PALETTE_GROUPS.map((group) => group.id);
const SCORE_STUDIO_PALETTE_DEFAULT_OPEN = Object.fromEntries(
  SCORE_STUDIO_PALETTE_GROUP_IDS.map((id, index) => [id, index < 3])
);

function buildPaletteOpenState(open) {
  return Object.fromEntries(SCORE_STUDIO_PALETTE_GROUP_IDS.map((id) => [id, Boolean(open)]));
}

const SIDEBAR_TAB_IDS = new Set(SIDEBAR_TABS.map((tab) => tab.id));
const SIDEBAR_TAB_LABELS = Object.fromEntries(SIDEBAR_TABS.map((tab) => [tab.id, tab.label]));

function keyLabel(midi) {
  const name = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${name}${octave}`;
}

function clampMidiWindowStart(start, size) {
  const min = 21;
  const max = Math.max(min, 109 - size);
  return Math.max(min, Math.min(max, Number(start) || min));
}

function recommendedKeyboardStart(pitches = [], current = 48, size = 24) {
  const usable = (pitches || []).filter((p) => Number.isFinite(p));
  if (!usable.length) return clampMidiWindowStart(current, size);
  const center = Math.round(usable.reduce((a, b) => a + b, 0) / usable.length);
  return clampMidiWindowStart(center - Math.floor(size / 2), size);
}

function useViewportProfile() {
  const read = () => {
    if (typeof window === "undefined") {
      return { width: 1440, height: 900, isPhone: false, isTablet: false, isTouch: false, orientation: "landscape" };
    }
    const width = window.innerWidth || 1440;
    const height = window.innerHeight || 900;
    const isTouch = window.matchMedia?.("(pointer: coarse)")?.matches || "ontouchstart" in window;
    const isPhone = width <= 720;
    const isTablet = width > 720 && width <= 1180;
    return { width, height, isPhone, isTablet, isTouch, orientation: width >= height ? "landscape" : "portrait" };
  };
  const [profile, setProfile] = useState(read);
  useEffect(() => {
    const update = () => setProfile(read());
    window.addEventListener("resize", update, { passive: true });
    window.addEventListener("orientationchange", update, { passive: true });
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, []);
  return profile;
}

function PianoKeyboard88({
  activePitches = [],
  previewPitches = [],
  onKeyPress = () => {},
  onKeyRelease = () => {},
  mobileMode = false,
  windowStart = 48,
  windowSize = 24,
  onWindowStartChange = () => {}
}) {
  const active = new Set(activePitches);
  const preview = new Set(previewPitches);
  const start = clampMidiWindowStart(windowStart, windowSize);
  const end = mobileMode ? Math.min(108, start + windowSize - 1) : 108;
  const first = mobileMode ? start : 21;
  const keys = [];
  for (let midi = first; midi <= end; midi += 1) {
    const pc = ((midi % 12) + 12) % 12;
    const isWhite = WHITE_PITCHES.has(pc);
    keys.push({ midi, isWhite, label: keyLabel(midi) });
  }

  const shift = (amount) => onWindowStartChange(clampMidiWindowStart(start + amount, windowSize));
  const fitToNotes = () => onWindowStartChange(recommendedKeyboardStart([...activePitches, ...previewPitches], start, windowSize));

  return (
    <div className={["keyboard-wrap", mobileMode ? "keyboard-wrap-mobile" : ""].join(" ")}>
      {mobileMode && (
        <div className="mobile-octave-strip" aria-label="Mobile octave navigation">
          <button type="button" onClick={() => shift(-12)}>◀ Octave</button>
          <button type="button" onClick={() => shift(-7)}>◀ 5 nốt</button>
          <span>{keyLabel(first)} – {keyLabel(end)}</span>
          <button type="button" onClick={fitToNotes}>Theo nốt</button>
          <button type="button" onClick={() => shift(7)}>5 nốt ▶</button>
          <button type="button" onClick={() => shift(12)}>Octave ▶</button>
        </div>
      )}
      <div className={["keyboard-88", mobileMode ? "keyboard-mobile-window" : ""].join(" ")}>
        {keys.map((k) => (
          <button
            key={k.midi}
            type="button"
            className={[
              "piano-key",
              k.isWhite ? "white-key" : "black-key",
              active.has(k.midi) ? "active-key" : "",
              preview.has(k.midi) ? "preview-key" : ""
            ].join(" ")}
            title={k.label}
            onMouseDown={() => onKeyPress(k.midi)}
            onMouseUp={() => onKeyRelease(k.midi)}
            onMouseLeave={() => onKeyRelease(k.midi)}
            onTouchStart={(e) => { e.preventDefault(); onKeyPress(k.midi); }}
            onTouchEnd={(e) => { e.preventDefault(); onKeyRelease(k.midi); }}
          >
            <span>{k.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
// Memo với custom compare: chỉ re-render khi danh sách phím active/preview thực sự thay đổi
const PianoKeyboard88Memo = React.memo(PianoKeyboard88, (prev, next) => {
  if (prev.mobileMode !== next.mobileMode) return false;
  if (prev.windowStart !== next.windowStart) return false;
  if (prev.windowSize !== next.windowSize) return false;
  if (prev.activePitches.length !== next.activePitches.length) return false;
  if (prev.previewPitches.length !== next.previewPitches.length) return false;
  for (let i = 0; i < prev.activePitches.length; i++) {
    if (prev.activePitches[i] !== next.activePitches[i]) return false;
  }
  for (let i = 0; i < prev.previewPitches.length; i++) {
    if (prev.previewPitches[i] !== next.previewPitches[i]) return false;
  }
  return true; // props unchanged → skip re-render
});

function libraryLetter(name = "") {
  const cleaned = String(name)
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  const match = cleaned.match(/[A-Za-z]/);
  if (!match) return "#";
  return match[0].toUpperCase();
}


function formatLibraryDate(value) {
  if (!value) return "Chưa rõ ngày";
  try {
    return new Date(value).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  } catch (_) {
    return String(value).slice(0, 16);
  }
}

function librarySourceBadge(item = {}) {
  if (item.source === "composer-lite") return "Score Studio";
  if (item.source === "coach-custom") return "Coach Pro";
  if (item.performanceModeAvailable || item.midiPerformanceSummary || item.source === "midi") return "MIDI + XML";
  if (item.source === "online") return "Online XML";
  if (item.storage || item.dbKey) return "MusicXML";
  return "XML";
}

function libraryScoreMeta(item = {}) {
  const bits = [];
  if (item.midiPerformanceSummary?.noteCount) bits.push(`${item.midiPerformanceSummary.noteCount} nốt`);
  else if (item.composerState?.measureCount) bits.push(`${item.composerState.measureCount} ô nhịp`);
  if (item.midiPerformanceSummary?.onsetCount) bits.push(`${item.midiPerformanceSummary.onsetCount} bước`);
  if (item.xmlLength) bits.push(`${Math.round(item.xmlLength / 1024)} KB`);
  if (item.performanceModeAvailable) bits.push("giữ timing gốc");
  return bits.join(" · ") || "Sẵn sàng luyện tập";
}

function groupLibraryByLetter(items) {
  const groups = {};
  for (const item of items) {
    const letter = libraryLetter(item.name);
    if (!groups[letter]) groups[letter] = [];
    groups[letter].push(item);
  }
  return Object.entries(groups)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([letter, values]) => ({
      letter,
      items: values.sort((x, y) => String(x.name).localeCompare(String(y.name)))
    }));
}

function midiToKeyPercent(midi) {
  const clamped = Math.max(21, Math.min(108, midi));
  return ((clamped - 21) / 87) * 100;
}

function classifyTiming(deltaMs) {
  if (deltaMs < -85) return "early";
  if (deltaMs > 110) return "late";
  return "onTime";
}

function chordCompleteness(hit = [], expected = []) {
  const hitSet = new Set(hit);
  const missing = expected.filter((p) => !hitSet.has(p));
  const extra = hit.filter((p) => !expected.includes(p));
  const ratio = expected.length ? Math.round(((expected.length - missing.length) / expected.length) * 100) : 100;
  return { missing, extra, ratio };
}

function uniqueSortedPitches(notes = []) {
  // Hỗ trợ cả 2 dạng dữ liệu:
  // 1) timeline notes: { pitch, rest }
  // 2) lesson exercise notes: number[]
  // Bản v32 chỉ đọc n.pitch nên các bài học có notes dạng số bị rỗng, khiến nút “Nghe” không phát.
  const pitches = [];
  for (const item of notes || []) {
    if (typeof item === "number") {
      if (Number.isFinite(item) && item > 0) pitches.push(item);
      continue;
    }
    if (!item || item.rest) continue;
    const pitch = Number(item.pitch ?? item.midi ?? item.note);
    if (Number.isFinite(pitch) && pitch > 0) pitches.push(pitch);
  }
  return Array.from(new Set(pitches)).sort((a, b) => a - b);
}

function pitchSetContainsAll(hit = [], expected = []) {
  const s = new Set(hit);
  return expected.every((p) => s.has(p));
}

function parsePedalEventsFromXml(xmlText, tl) {
  const events = [];
  if (!xmlText || !tl?.score?.measures?.length) return events;

  try {
    const doc = new DOMParser().parseFromString(xmlText, "application/xml");
    if (doc.querySelector("parsererror")) return events;

    const part = doc.querySelector("part");
    if (!part) return events;

    let currentDivisions = 1;
    const xmlMeasures = Array.from(part.querySelectorAll(":scope > measure"));

    xmlMeasures.forEach((measureEl, measureIndex) => {
      const scoreMeasure = tl.score.measures[measureIndex];
      if (!scoreMeasure) return;

      const attrDiv = measureEl.querySelector(":scope > attributes > divisions");
      if (attrDiv?.textContent) {
        const parsed = Number(attrDiv.textContent.trim());
        if (Number.isFinite(parsed) && parsed > 0) currentDivisions = parsed;
      }

      let cursorDiv = 0;

      Array.from(measureEl.children).forEach((child) => {
        const tag = child.localName;

        if (tag === "backup") {
          const d = Number(child.querySelector("duration")?.textContent || 0);
          cursorDiv = Math.max(0, cursorDiv - d);
          return;
        }

        if (tag === "forward") {
          const d = Number(child.querySelector("duration")?.textContent || 0);
          cursorDiv += Math.max(0, d);
          return;
        }

        if (tag === "note") {
          if (!child.querySelector("chord")) {
            const d = Number(child.querySelector("duration")?.textContent || 0);
            cursorDiv += Math.max(0, d);
          }
          return;
        }

        if (tag === "direction") {
          const offset = Number(child.querySelector(":scope > offset")?.textContent || 0);
          const atDiv = Math.max(0, cursorDiv + (Number.isFinite(offset) ? offset : 0));
          const localTicks = (atDiv / currentDivisions) * 480;

          child.querySelectorAll("pedal").forEach((pedal) => {
            const type = (pedal.getAttribute("type") || "").toLowerCase();
            if (!type) return;

            let on = null;
            if (type === "start" || type === "continue" || type === "change") on = true;
            if (type === "stop" || type === "discontinue") on = false;
            if (on === null) return;

            events.push({
              displayMeasureIndex: scoreMeasure.index ?? measureIndex,
              displayTick: (scoreMeasure.start ?? 0) + localTicks,
              on,
              type,
              measureNumber: scoreMeasure.number ?? scoreMeasure.measureNumber ?? measureIndex + 1
            });
          });
        }
      });
    });

    return events.sort((a, b) => a.displayMeasureIndex - b.displayMeasureIndex || a.displayTick - b.displayTick);
  } catch {
    return events;
  }
}

function pedalStateForPlaybackTick(tick, tl, pedalEvents) {
  if (!pedalEvents?.length || !tl?.playbackMeasures?.length) return false;

  const pm = tl.playbackMeasures.find((m) => tick >= m.start && tick < m.end);
  if (!pm) return false;

  const displayMeasureIndex = pm.displayMeasureIndex;
  if (!Number.isInteger(displayMeasureIndex)) return false;

  const displayMeasure = tl.score?.measures?.[displayMeasureIndex];
  const displayTick = (displayMeasure?.start ?? 0) + Math.max(0, tick - pm.start);

  let state = false;
  for (const ev of pedalEvents) {
    if (ev.displayMeasureIndex > displayMeasureIndex) break;
    if (
      ev.displayMeasureIndex < displayMeasureIndex ||
      (ev.displayMeasureIndex === displayMeasureIndex && ev.displayTick <= displayTick + 1)
    ) {
      state = ev.on;
    }
  }
  return state;
}

function WaterfallRoll({ events = [], currentTick = 0, totalTicks = 1, activePitches = [], practiceMode = false, targetEvent = null }) {
  const windowBefore = 360;
  const windowAfter = 3840;
  const visible = events.filter((ev) => ev.tick >= currentTick - windowBefore && ev.tick <= currentTick + windowAfter);

  return (
    <div className="waterfall-real">
      <div className="waterfall-header">
        <span>{practiceMode ? "Synthesia Practice Mode" : "Waterfall / Piano Roll"}</span>
        <em>{visible.length} events visible</em>
      </div>
      <div className="hit-line" />
      <div className="waterfall-lanes">
        {visible.flatMap((ev, eventIndex) =>
          ev.notes.map((note, noteIndex) => {
            const x = midiToKeyPercent(note.pitch);
            const y = 88 - ((ev.tick - currentTick) / windowAfter) * 82;
            const h = Math.max(10, Math.min(90, ((note.end - note.start) / 960) * 42));
            const isActive = activePitches.includes(note.pitch);
            const isTarget = practiceMode && targetEvent?.tick === ev.tick;
            return (
              <div
                key={`${ev.tick}_${note.pitch}_${eventIndex}_${noteIndex}`}
                className={[
                  "fall-note",
                  isActive ? "fall-active" : "",
                  isTarget ? "fall-target" : "",
                  note.staff === 2 ? "fall-left" : "fall-right"
                ].join(" ")}
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                  height: `${h}px`
                }}
                title={`${keyLabel(note.pitch)} tick ${ev.tick}`}
              >
                <span>{keyLabel(note.pitch)}</span>
              </div>
            );
          })
        )}
      </div>
      <div className="waterfall-key-guides">
        {Array.from({ length: 88 }).map((_, i) => (
          <i key={i} style={{ left: `${(i / 87) * 100}%` }} />
        ))}
      </div>
    </div>
  );
}

const ALL_PIANO_LESSONS = flattenCourse(PIANO_COURSE);

export default function PlaybackLab() {
  const sheetRef = useRef(null);
  const sheetBoxRef = useRef(null);
  const fileRef = useRef(null);
  const coachImportRef = useRef(null);
  const libraryImportRef = useRef(null);
  const osmdRef = useRef(null);
  const audioRef = useRef(null);
  const schedulerRef = useRef(null);
  const startPerfRef = useRef(0);
  const pausedSecRef = useRef(0);
  const audioStartRef = useRef(0);
  const cursorStepRef = useRef(0);
  const lastCursorTargetRef = useRef(-1);
  const lastScrollAtRef = useRef(0);
  const practiceProRef = useRef(null);
  const pendingCourseWaitModeRef = useRef(false);
  const courseWaitTimerRef = useRef(null);
  const practiceStepModeRef = useRef(false);
  const practiceModeSourceRef = useRef("off");  // Ref mirror để tránh stale closure
  const courseEngineActiveRef = useRef(false);   // true khi CoursePracticeEngine đang running (chấm điểm nội bộ)
  const practiceStepIndexRef = useRef(0);        // Ref mirror cho practiceStepIndex tránh stale closure
  const activeLessonIdRef = useRef(null);         // Ref mirror cho activeLessonId
  const quietFrameRef = useRef(null);
  const midiBridgeRef = useRef(null);
  const midiHeldRef = useRef(new Set());
  const midiRecentRef = useRef(new Map());
  const midiNoteOnHandlerRef = useRef(() => {});
  const midiNoteOffHandlerRef = useRef(() => {});
  const lessonPreviewTimersRef = useRef([]);
  
  // BẢN ĐỒ TỌA ĐỘ CURSOR TĨNH TUYỆT ĐỐI CHỐNG LỖI VÒNG LẶP
  const osmdCursorMapRef = useRef([]);

  const [xml, setXml] = useState(() => localStorage.getItem("piano:lastXml") || STRESS_SCORE_XML);
  const [fileName, setFileName] = useState(() => localStorage.getItem("piano:lastFileName") || "MuseScore-like Playback Stress");
  const normalizeSidebarTab = (tab) => SIDEBAR_TAB_IDS.has(tab) ? tab : "library";
const [activeSidebarTab, setActiveSidebarTab] = useState(() => normalizeSidebarTab(localStorage.getItem("piano:sidebarTab") || "library"));
  const sidebarResetTimerRef = useRef([]);
  const sidebarScrollRef = useRef(null);
  const sidebarPanelRef = useRef(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarLastOpenedAt, setSidebarLastOpenedAt] = useState(Date.now());
  const [shellLayoutVersion, setShellLayoutVersion] = useState(0);
  const [courseScoreState, setCourseScoreState] = useState(() => ({ active: false }));
  const [playing, setPlaying] = useState(false);
  const [courseWaitRequestId, setCourseWaitRequestId] = useState(0);
  const [currentTick, setCurrentTick] = useState(0);
  const [volume, setVolume] = useState(0.55);
  const [speed, setSpeed] = useState(1);
  const [audioOn, setAudioOn] = useState(true);
  const [autoScroll, setAutoScroll] = useState(true);
  const [zoom, setZoom] = useState(0.82);
  const [latency, setLatency] = useState(() => Number(localStorage.getItem("piano:latency") || "0.08"));
  
  const [status, setStatus] = useState("Sẵn sàng");
  const [sampleStatus, setSampleStatus] = useState("Chưa tải sample");
  const [cursorStatus, setCursorStatus] = useState("Cursor chưa render");
  const [saveStatus, setSaveStatus] = useState(() => localStorage.getItem("piano:lastXml") ? "Đã có bản lưu" : "Chưa lưu");
  const [lastMidiImportReport, setLastMidiImportReport] = useState(null);
  const [lastMidiPracticeReport, setLastMidiPracticeReport] = useState(null);
  const [midiConversionProfile, setMidiConversionProfile] = useState(() => localStorage.getItem("piano:midiConversionProfile") || "auto");
  const [currentPerformanceTimeline, setCurrentPerformanceTimeline] = useState(null);
  const [playbackAudioMode, setPlaybackAudioMode] = useState("notation");
  const [composerAutoPlayRequest, setComposerAutoPlayRequest] = useState(null);
  const [composerPaletteDrop, setComposerPaletteDrop] = useState(null);
  const [scoreStudioDropStatus, setScoreStudioDropStatus] = useState("Kéo/thả ký hiệu vào khuông nhạc.");
  const [audioToScoreOpen, setAudioToScoreOpen] = useState(false);
  const [scoreStudioPaletteOpen, setScoreStudioPaletteOpen] = useState(() => SCORE_STUDIO_PALETTE_DEFAULT_OPEN);
  const [scoreStudioPaletteCollapseCommand, setScoreStudioPaletteCollapseCommand] = useState(null);
  const [pwaInstallPrompt, setPwaInstallPrompt] = useState(null);
  const [pwaInstallStatus, setPwaInstallStatus] = useState(() => window.matchMedia?.("(display-mode: standalone)")?.matches ? "Đã chạy như app" : "Có thể cài ra màn hình chính nếu trình duyệt hỗ trợ");
  const viewport = useViewportProfile();
  const isTouchPracticeLayout = viewport.isPhone || (viewport.isTablet && viewport.isTouch);
  const mobileKeyboardSize = viewport.isPhone ? 19 : 31;
  const [mobileKeyboardStart, setMobileKeyboardStart] = useState(48);
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const [mobilePerfMode, setMobilePerfMode] = useState(() => localStorage.getItem("piano:mobilePerfMode") || "auto");
  const [mobileAudioArmed, setMobileAudioArmed] = useState(false);
  const [scoreLibrary, setScoreLibrary] = useState(() => readScoreLibrary());
  const [libraryIntegrityStatus, setLibraryIntegrityStatus] = useState("Thư viện chưa kiểm tra");
  const [log, setLog] = useState([]);
  const [showDebug, setShowDebug] = useState(false);
  const [showPanels, setShowPanels] = useState(false);
  const [openLetters, setOpenLetters] = useState({});
  const [practiceNotes, setPracticeNotes] = useState([]);
  const [midiStatus, setMidiStatus] = useState("MIDI chưa kết nối");
  const [micStatus, setMicStatus] = useState("Micro chưa bật");
  const [inputMode, setInputMode] = useState("none");
  const [practiceStepMode, setPracticeStepMode] = useState(false);
  const [practiceModeSource, setPracticeModeSource] = useState("off");
  const [practiceStepIndex, setPracticeStepIndex] = useState(0);
  const [practiceHitSet, setPracticeHitSet] = useState([]);
  const [practiceStats, setPracticeStats] = useState(() => createEmptyPracticeStats());
  const [practiceFeedback, setPracticeFeedback] = useState("Chưa bắt đầu luyện tập");
  const [wrongFlashPitches, setWrongFlashPitches] = useState([]);
  const [libraryItems, setLibraryItems] = useState(() => loadLibrary());
  const [libraryQuery, setLibraryQuery] = useState("");
  const [onlineXmlUrl, setOnlineXmlUrl] = useState("");
  const [onlineScanQuery, setOnlineScanQuery] = useState("musicxml piano classical");
  const [onlineScanStatus, setOnlineScanStatus] = useState("");
  const [onlineScanning, setOnlineScanning] = useState(false);
  const libraryBackupImportRef = useRef(null);
  const [showPianoCourse, setShowPianoCourse] = useState(true);
  const [activeLessonId, setActiveLessonId] = useState("basic_01");
  const [lessonDoneMap, setLessonDoneMap] = useState(() => {
    const m = {};
    for (const lesson of ALL_PIANO_LESSONS) {
      m[lesson.id] = localStorage.getItem(lessonProgressKey(lesson.id)) === "1";
    }
    return m;
  });

  const [practiceEvents, setPracticeEvents] = useState([]);
  const [lastPracticeReport, setLastPracticeReport] = useState(null);
  const [practiceReportHistory, setPracticeReportHistory] = useState(() => loadPracticeReportHistory());
  const [loopPracticeEnabled, setLoopPracticeEnabled] = useState(false);
  const [loopStartMeasure, setLoopStartMeasure] = useState("");
  const [loopEndMeasure, setLoopEndMeasure] = useState("");
  const [loopHandMode, setLoopHandMode] = useState("both");
  const [loopAutoTempo, setLoopAutoTempo] = useState(false);
  const [loopRoundCount, setLoopRoundCount] = useState(0);
  const [loopCorrectRounds, setLoopCorrectRounds] = useState(0);
  const [loopWrongInRound, setLoopWrongInRound] = useState(0);
  const [loopStatus, setLoopStatus] = useState("Loop Measure chưa bật");
  const [lastPracticeProReport, setLastPracticeProReport] = useState(null);
  const [autoProgressState, setAutoProgressState] = useState(() => ({ enabled: true }));
  const [sustain, setSustain] = useState(false);
  const [autoPedal, setAutoPedal] = useState(true);
  const [pendingAutoPlay, setPendingAutoPlay] = useState(false);
  const [pendingCoachCustomWait, setPendingCoachCustomWait] = useState(false);
  const [lessonPreviewPlaybackId, setLessonPreviewPlaybackId] = useState(null);
  const micRef = useRef(null);
  const activePracticeRef = useRef(new Set());
  const practiceHitRef = useRef(new Set());
  const practiceInputLockRef = useRef(false);
  const practiceEventsAccRef = useRef([]); // tích lũy events qua ref, flush khi cần (tránh setState hot-path)
  const loopRangeRef = useRef(null);
  const loopHandModeRef = useRef("both");
  const loopEnabledRef = useRef(false);
  const loopWrongInRoundRef = useRef(0);
  const loopCorrectRoundsRef = useRef(0);
  const pedalStateRef = useRef(false);
  const shiftPedalPreviousRef = useRef(false);

  const addLog = (x) => setLog((list) => [x, ...list].slice(0, 16));

  function releaseAllVisualNotes(reason = "reset") {
    try {
      activePracticeRef.current = new Set();
      practiceHitRef.current = new Set();
      midiHeldRef.current?.clear?.();
      midiRecentRef.current?.clear?.();
      setPracticeNotes([]);
      setPracticeHitSet([]);
      setWrongFlashPitches([]);
      applySustain(false, reason);
      audioRef.current?.panic?.();
      schedulerRef.current?.clear?.();
    } catch (e) {
      addLog?.(`VISUAL RELEASE WARNING: ${e.message || e}`);
    }
  }

  // ===== TDZ SAFE CORE: audio/timeline must be initialized before callbacks that may close over tl =====
  if (!audioRef.current) {
    audioRef.current = new PianoAudioEngine(addLog, setSampleStatus);
    schedulerRef.current = new PlaybackScheduler(audioRef.current);
  }

  const timeline = useMemo(() => {
    try {
      return { ok: true, data: buildMuseScoreLikePlaybackTimeline(xml), error: "" };
    } catch (e) {
      return { ok: false, data: buildMuseScoreLikePlaybackTimeline(STRESS_SCORE_XML), error: e.message || String(e) };
    }
  }, [xml]);

  const tests = useMemo(() => runSelfTests(), []);
  const tl = timeline.data;
  const hasPerformanceTimeline = !!(currentPerformanceTimeline?.onsetEvents?.length);
  const playbackAudioTimeline = playbackAudioMode === "performance" && hasPerformanceTimeline ? currentPerformanceTimeline : tl;
  const loopMeasureOptions = useMemo(() => getMeasureOptions(tl), [tl]);
  const loopRange = useMemo(() => resolveLoopRange(tl, {
    enabled: loopPracticeEnabled,
    startMeasure: loopStartMeasure || loopMeasureOptions[0]?.value || "",
    endMeasure: loopEndMeasure || loopMeasureOptions[loopMeasureOptions.length - 1]?.value || ""
  }), [tl, loopPracticeEnabled, loopStartMeasure, loopEndMeasure, loopMeasureOptions]);
  const activeLoopReport = useMemo(() => createLoopPracticeReport({
    timeline: tl,
    loopRange,
    handMode: loopHandMode,
    rounds: loopRoundCount,
    correctRounds: loopCorrectRounds,
    wrongInRound: loopWrongInRound
  }), [tl, loopRange, loopHandMode, loopRoundCount, loopCorrectRounds, loopWrongInRound]);
  const filteredLibraryItems = useMemo(() => searchLibrary(libraryItems, libraryQuery), [libraryItems, libraryQuery]);
  const groupedLibraryItems = useMemo(() => groupLibrary(filteredLibraryItems), [filteredLibraryItems]);
  const pedalEvents = useMemo(() => parsePedalEventsFromXml(xml, tl), [xml, tl]);

  // Lọc ra các Event Audio THỰC SỰ có nốt nhạc để ngăn chặn "Bóng ma" chạy lặp vô tận khi bài đã hết nốt.
  const lastValidTick = useMemo(() => {
    let lastTick = 0;
    for (const ev of tl.onsetEvents) {
      if (ev.notes.length > 0) lastTick = ev.tick;
    }
    return lastTick;
  }, [tl]);

  const audioLastValidTick = useMemo(() => {
    const audioTl = playbackAudioTimeline || tl;
    let lastTick = 0;
    for (const ev of audioTl.onsetEvents || []) {
      if (ev.notes?.length > 0) lastTick = ev.tick;
    }
    return lastTick;
  }, [playbackAudioTimeline, tl]);

  // ===== END TDZ SAFE CORE =====


  function toggleLessonDone(id) {
    setLessonDoneMap((old) => {
      const nextValue = !old[id];
      const next = { ...old, [id]: nextValue };
      localStorage.setItem(lessonProgressKey(id), nextValue ? "1" : "0");
      return next;
    });
  }

  function loadCourseLessonScore(lesson, options = {}) {
    if (!lesson) return;

    const lessonXml = buildLessonMusicXml(lesson);
    practiceProRef.current?.stop?.();
    releaseAllVisualNotes("load course lesson");
    setPlaying(false);
    setPracticeStepMode(false);
    practiceStepModeRef.current = false;
    setPracticeModeSource(options?.autoWait ? "course-pending" : "course");
    setAudioOn(true);
    pausedSecRef.current = 0;
    startPerfRef.current = performance.now() / 1000;
    if (audioRef.current?.ctx) audioStartRef.current = audioRef.current.ctx.currentTime;
    schedulerRef.current?.clear?.();
    audioRef.current?.panic?.();
    practiceInputLockRef.current = false;
    activePracticeRef.current = new Set();
    practiceHitRef.current = new Set();
    setPracticeHitSet([]);
    setPracticeNotes([]);
    setCurrentTick(0);
    syncOsmdCursor(0, true);
    setFileName(`🎓 ${lesson.title}`);
    setCurrentPerformanceTimeline(null);
    setPlaybackAudioMode("notation");
    setXml(lessonXml);
    setSaveStatus("Đang học bài luyện tập - không dùng bản nhạc thư viện");
    if (courseWaitTimerRef.current) {
      clearTimeout(courseWaitTimerRef.current);
      courseWaitTimerRef.current = null;
    }

    if (options?.autoWait) {
      pendingCourseWaitModeRef.current = true;
      // Bắt buộc tăng request id kể cả khi chọn lại đúng bài cũ.
      // Nếu XML/fileName không đổi, useEffect theo xml sẽ không chạy; id này đảm bảo Wait Mode vẫn được mở.
      setCourseWaitRequestId((v) => v + 1);
    } else {
      pendingCourseWaitModeRef.current = false;
      setPracticeModeSource("course");
    }
    addLog(`COURSE SCORE LOAD: ${lesson.title}${options?.autoWait ? " + AUTO WAIT" : ""}`);
  }

  function finishCourseLessonVisual() {
    try {
      let safeTlForFinish = null;
      try {
        safeTlForFinish = buildMuseScoreLikePlaybackTimeline(xml);
      } catch {
        safeTlForFinish = buildMuseScoreLikePlaybackTimeline(STRESS_SCORE_XML);
      }
      let safeLastValidTick = 0;
      for (const ev of safeTlForFinish.onsetEvents || []) {
        if (ev.notes?.length > 0) safeLastValidTick = ev.tick;
      }
      const endTick = Math.max(safeTlForFinish.totalTicks || 0, (safeLastValidTick || 0) + 480);
      pendingCourseWaitModeRef.current = false;
      if (courseWaitTimerRef.current) {
        clearTimeout(courseWaitTimerRef.current);
        courseWaitTimerRef.current = null;
      }
      setPlaying(false);
      setPracticeStepMode(false);
      setPracticeModeSource("off");
      practiceInputLockRef.current = false;
      schedulerRef.current?.clear?.();
      audioRef.current?.panic?.();
      if (Number.isFinite(endTick) && endTick > 0) {
        setCurrentTick(endTick);
        pausedSecRef.current = ticksToSeconds(Math.min(endTick, safeTlForFinish.totalTicks || endTick), safeTlForFinish.tempos || tl.tempos) / speed;
        requestAnimationFrame(() => syncOsmdCursor(endTick, true));
      }
      activePracticeRef.current = new Set();
      practiceHitRef.current = new Set();
      setPracticeHitSet([]);
      setPracticeNotes([]);

      const report = createAndStorePracticeReport(practiceEventsAccRef.current, practiceStats, "course");

      if (practiceModeSourceRef.current === "course" && activeLessonIdRef.current) {
        try {
          const saved = autoSaveCourseReport({
            course: PIANO_COURSE,
            lessonId: activeLessonIdRef.current,
            report,
            state: autoProgressState
          });
          if (saved?.state) setAutoProgressState(saved.state);
          setLessonDoneMap((old) => ({ ...old, [activeLessonIdRef.current]: true }));
          localStorage.setItem(lessonProgressKey(activeLessonIdRef.current), "1");
          if (saved?.ok) addLog(autoProgressToast(saved));
        } catch (e) {
          addLog(`COURSE AUTO SAVE ERROR: ${e.message || e}`);
        }
      }

      setPracticeFeedback("Đã hoàn thành và tự chấm điểm bài luyện tập");
      addLog("COURSE FINISH VISUAL CLEAR");
    } catch (e) {
      addLog(`COURSE FINISH VISUAL ERROR: ${e.message || e}`);
    }
  }

  function applySustain(on, source = "manual") {
    const next = Boolean(on);
    pedalStateRef.current = next;
    setSustain(next);
    audioRef.current?.setSustain?.(next);
    if (source !== "frame") addLog(`SUSTAIN ${next ? "ON" : "OFF"} ${source}`);
  }

  function updateAutoPedal(realTick, timelineData, pedalEventsData) {
    if (!autoPedal || practiceStepMode) return;
    const next = pedalStateForPlaybackTick(realTick, timelineData, pedalEventsData);
    if (next !== pedalStateRef.current) {
      applySustain(next, "auto XML");
    }
  }

  const handleLatencyChange = (e) => {
    const val = Number(e.target.value);
    setLatency(val);
    localStorage.setItem("piano:latency", val);
  };

  function compactScoreItem(item, maxXmlChars = 420000) {
    return compactScoreRecord(item, { maxXmlChars });
  }

  function persistScoreLibrary(nextLibrary, options = {}) {
    const maxItems = options.maxItems || 500;
    let saved = [];
    try {
      saved = writeScoreLibrary(nextLibrary, { ...options, maxItems });
      setScoreLibrary(saved);
      setLibraryIntegrityStatus(`Thư viện ổn: ${saved.length} bản`);
      return saved;
    } catch (e) {
      try {
        const reduced = (nextLibrary || [])
          .map((item) => compactScoreRecord({ ...item, xml: item.dbKey ? "" : item.xml }, { ...options, maxXmlChars: Math.min(options.maxXmlChars || 120000, 120000) }))
          .filter(Boolean)
          .slice(0, Math.min(80, maxItems));
        saved = writeScoreLibrary(reduced, { maxItems: Math.min(80, maxItems), maxXmlChars: 120000 });
        setScoreLibrary(saved);
        setSaveStatus("Đã tự dọn thư viện vì trình duyệt gần hết dung lượng lưu trữ");
        setLibraryIntegrityStatus(`Quota safe mode: giữ ${saved.length} bản`);
        addLog(`LIBRARY QUOTA SAFE MODE: kept ${saved.length}`);
        return saved;
      } catch (err) {
        setLibraryIntegrityStatus(`Lỗi lưu thư viện: ${err.message || err}`);
        addLog(`LIBRARY SAVE ERROR: ${err.message || err}`);
        return scoreLibrary || [];
      }
    }
  }

  async function repairLibraryNow() {
    try {
      setLibraryIntegrityStatus("Đang kiểm tra/repair thư viện...");
      const result = await repairScoreLibrary(scoreLibrary);
      setScoreLibrary(result.items);
      setLibraryIntegrityStatus(result.warnings.length ? `Đã repair ${result.repairedCount} bản • ${result.warnings.length} cảnh báo` : `Thư viện ổn: ${result.repairedCount} bản`);
      setSaveStatus(result.warnings.length ? `Đã repair thư viện, có ${result.warnings.length} cảnh báo` : "Thư viện XML/MIDI ổn định");
      addLog(`LIBRARY REPAIR: ${result.repairedCount} items / warnings ${result.warnings.length}`);
      if (result.warnings.length) console.warn("Library repair warnings", result.warnings);
      return result;
    } catch (e) {
      setLibraryIntegrityStatus(`Lỗi repair: ${e.message || e}`);
      addLog(`LIBRARY REPAIR ERROR: ${e.message || e}`);
      return null;
    }
  }

  async function exportScoreLibraryBackup() {
    try {
      setLibraryIntegrityStatus("Đang tạo backup đầy đủ...");
      const backup = await createScoreLibraryBackup(scoreLibrary);
      downloadTextFile(`piano_full_library_backup_${Date.now()}.json`, JSON.stringify(backup, null, 2));
      setLibraryIntegrityStatus(`Đã xuất backup: ${backup.count} bản${backup.warnings?.length ? `, ${backup.warnings.length} cảnh báo` : ""}`);
      addLog(`LIBRARY FULL BACKUP: ${backup.count} scores`);
    } catch (e) {
      setLibraryIntegrityStatus(`Lỗi xuất backup: ${e.message || e}`);
      addLog(`LIBRARY BACKUP ERROR: ${e.message || e}`);
    }
  }

  async function importScoreLibraryBackupFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      setLibraryIntegrityStatus("Đang nhập backup đầy đủ...");
      const parsed = JSON.parse(await file.text());
      const result = await importScoreLibraryBackupObject(parsed, scoreLibrary);
      setScoreLibrary(result.items);
      setLibraryIntegrityStatus(`Đã nhập backup: ${result.imported} bản${result.warnings?.length ? `, ${result.warnings.length} cảnh báo` : ""}`);
      setSaveStatus(`Đã nhập backup thư viện: ${result.imported} bản`);
      addLog(`LIBRARY FULL RESTORE: ${result.imported} scores`);
      setOpenLetters((prev) => ({ ...(prev || {}), A: true }));
    } catch (e2) {
      setLibraryIntegrityStatus(`Lỗi nhập backup: ${e2.message || e2}`);
      addLog(`LIBRARY RESTORE ERROR: ${e2.message || e2}`);
      alert("Lỗi nhập backup thư viện. Hãy kiểm tra file JSON.");
    } finally {
      e.target.value = "";
    }
  }



  // V9: hợp nhất thư viện cũ piano.practice.library.v3 vào thư viện XML/MIDI chính.
  // Trước đây dự án có hai store nên người dùng nhập file nhưng không thấy trong menu hiện tại.
  useEffect(() => {
    try {
      if (!Array.isArray(libraryItems) || !libraryItems.length) return;
      const legacyItems = libraryItems
        .map((item) => compactScoreItem({
          id: item.id,
          name: item.title || item.name,
          xml: item.xmlText || item.xml,
          xmlLength: item.size || item.xmlText?.length || item.xml?.length || 0,
          savedAt: item.updatedAt || item.createdAt || new Date().toISOString(),
          source: item.source || "legacy-library",
          url: item.url || ""
        }))
        .filter(Boolean);
      if (!legacyItems.length) return;
      const existingKeys = new Set((scoreLibrary || []).map((item) => `${item.name}::${item.dbKey || item.xmlLength || item.xml?.length || 0}`));
      const missing = legacyItems.filter((item) => !existingKeys.has(`${item.name}::${item.dbKey || item.xmlLength || item.xml?.length || 0}`));
      if (!missing.length) return;
      const saved = persistScoreLibrary([...missing, ...scoreLibrary], { maxItems: 500, maxXmlChars: 420000 });
      setSaveStatus(`Đã hợp nhất ${missing.length} bản từ thư viện cũ vào Thư viện XML/MIDI. Tổng: ${saved.length}`);
      setOpenLetters((prev) => {
        const copy = { ...(prev || {}) };
        for (const item of missing) copy[libraryLetter(item.name)] = true;
        return copy;
      });
      addLog(`V9 LIBRARY MIGRATION: ${missing.length} legacy scores merged`);
    } catch (e) {
      addLog(`V9 LIBRARY MIGRATION WARNING: ${e.message || e}`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function textLooksNonPiano(name = "", xmlText = "") {
    const hay = `${name} ${xmlText.slice(0, 6000)}`.toLowerCase();
    const bad = [
      "violin", "violon", "viola", "cello", "violoncello", "contrabass", "double bass",
      "flute", "clarinet", "saxophone", "trumpet", "trombone", "horn", "oboe", "bassoon",
      "string quartet", "quartet", "orchestra", "choir", "chorus", "guitar", "ukulele",
      "drum", "percussion", "vocal", "voice", "soprano", "alto", "tenor", "baritone"
    ];
    return bad.some((w) => hay.includes(w));
  }

  function textLooksPiano(name = "", xmlText = "") {
    const hay = `${name} ${xmlText.slice(0, 12000)}`.toLowerCase();
    const good = [
      "piano", "pianoforte", "keyboard", "klavier", "clavier", "fortepiano",
      "right hand", "left hand", "treble", "bass clef", "grand staff", "grandstaff",
      "score-part id=\"p1\"", "part-name>piano", "instrument-name>piano"
    ];
    const hasGrandStaff = /<staves>\s*2\s*<\/staves>/i.test(xmlText) || (/<clef[^>]*>\s*<sign>G<\/sign>/i.test(xmlText) && /<clef[^>]*>\s*<sign>F<\/sign>/i.test(xmlText));
    return good.some((w) => hay.includes(w)) || hasGrandStaff;
  }

  function isLikelyPianoMusicXml(item) {
    const xmlText = String(item?.xmlText || item?.xml || item?.content || "");
    const name = String(item?.title || item?.name || item?.filename || "");
    if (!xmlText || !xmlText.includes("<score-partwise")) return { ok: false, reason: "không phải MusicXML partwise" };
    if (textLooksNonPiano(name, xmlText)) return { ok: false, reason: "phát hiện nhạc cụ khác piano" };
    if (!textLooksPiano(name, xmlText)) return { ok: false, reason: "chưa xác định là bản piano" };
    const noteCount = (xmlText.match(/<note[\s>]/g) || []).length;
    if (noteCount < 4) return { ok: false, reason: "quá ít nốt" };
    return { ok: true, reason: "piano" };
  }

  function scoreItemFromOnline(item, index = 0) {
    const xmlText = String(item?.xmlText || item?.xml || item?.content || "");
    const rawName = item.title || item.name || item.filename || `Online Piano ${index + 1}`;
    const check = isLikelyPianoMusicXml(item);
    if (!check.ok) return null;
    const id = `online_piano_${Date.now()}_${index}_${Math.random().toString(16).slice(2)}`;
    return {
      id,
      name: rawName.replace(/\.(mxl|xml|musicxml)$/i, "") + " [piano online]",
      xml: xmlText,
      savedAt: new Date().toISOString(),
      source: "online",
      url: item.url || item.downloadUrl || item.htmlUrl || "",
      pianoCheck: check.reason,
      xmlLength: xmlText.length
    };
  }

  function saveCurrentScore() {
    try {
      const id = `${Date.now()}_${Math.random().toString(16).slice(2)}`;
      const item = {
        id,
        name: fileName || "Untitled Score",
        xml,
        savedAt: new Date().toISOString()
      };

      const next = [item, ...scoreLibrary.filter((x) => x.name !== item.name)].slice(0, 50);
      persistScoreLibrary(next);

      localStorage.setItem("piano:lastXml", xml);
      localStorage.setItem("piano:lastFileName", fileName);
      openLetterForName(item.name);
      setSaveStatus(`Đã lưu vào thư viện: ${item.name}`);
      addLog(`ĐÃ LƯU VÀO THƯ VIỆN: ${item.name}`);
    } catch (e) {
      setSaveStatus("Lưu thất bại");
      addLog(`LỖI LƯU: ${e.message || e}`);
    }
  }

  async function loadLibraryScore(id, options = {}) {
    const item = scoreLibrary.find((x) => x.id === id);
    if (!item) return;

    try {
      stop();
      if (item.dbKey) setSaveStatus(`Đang mở từ IndexedDB: ${item.name}`);
      const resolved = await resolveScoreRecord(item);
      const perfTl = resolved.performanceTimeline || null;
      setCurrentPerformanceTimeline(perfTl);
      setPlaybackAudioMode(perfTl?.onsetEvents?.length ? "performance" : "notation");
      setLastMidiImportReport(resolved.midiImportReport || null);
      setLastMidiPracticeReport(resolved.midiPracticeReport || null);
      setXml(resolved.xmlText);
      setFileName(item.name);
      localStorage.setItem("piano:lastXml", resolved.xmlText.length < 450000 ? resolved.xmlText : "");
      localStorage.setItem("piano:lastFileName", item.name);
      openLetterForName(item.name);
      setSaveStatus(options.autoPlay ? `Đã mở và chuẩn bị phát: ${item.name}` : `Đã mở: ${item.name}`);
      setLibraryIntegrityStatus(`Đã mở từ ${item.storage || (item.dbKey ? "IndexedDB" : "localStorage")}`);
      addLog(options.autoPlay ? `PHÁT TỪ THƯ VIỆN: ${item.name}` : `MỞ TỪ THƯ VIỆN: ${item.name}`);
      if (options.autoPlay) setPendingAutoPlay(true);
    } catch (e) {
      setSaveStatus(`Lỗi mở thư viện: ${e.message || e}`);
      setLibraryIntegrityStatus(`Lỗi mở: ${e.message || e}`);
      addLog(`LIBRARY OPEN ERROR: ${e.message || e}`);
    }
  }

  async function deleteLibraryScore(id) {
    const item = scoreLibrary.find((x) => x.id === id);
    try {
      if (item?.dbKey) await deleteScoreRecord(item);
    } catch (e) {
      addLog(`IDB DELETE WARNING: ${e.message || e}`);
    }
    const next = scoreLibrary.filter((x) => x.id !== id);
    persistScoreLibrary(next, { maxItems: 500 });
    setSaveStatus(item ? `Đã xóa: ${item.name}` : "Đã xóa");
    setLibraryIntegrityStatus(item ? `Đã xóa sạch metadata/payload: ${item.name}` : "Đã xóa");
    addLog(item ? `XÓA KHỎI THƯ VIỆN: ${item.name}` : "XÓA KHỎI THƯ VIỆN");
  }

  async function downloadLibraryScore(item) {
    try {
      const resolved = await resolveScoreRecord(item);
      downloadXml(item.name, resolved.xmlText);
    } catch (e) {
      setSaveStatus(`Lỗi tải bản nhạc: ${e.message || e}`);
      addLog(`DOWNLOAD LIBRARY ERROR: ${e.message || e}`);
    }
  }


  function clearSavedScore() {
    try {
      localStorage.removeItem("piano:lastXml");
      localStorage.removeItem("piano:lastFileName");
      setSaveStatus("Đã xóa bản mở gần nhất");
      addLog("ĐÃ XÓA BẢN MỞ GẦN NHẤT");
    } catch (e) {
      setSaveStatus("Xóa thất bại");
      addLog(`LỖI XÓA: ${e.message || e}`);
    }
  }

  function downloadXml(name, content) {
    const blob = new Blob([content], { type: "application/vnd.recordare.musicxml+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safe = (name || "score.musicxml").replace(/\.(mxl|xml|musicxml)$/i, "");
    a.href = url;
    a.download = `${safe || "score"}.musicxml`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    addLog(`ĐÃ TẢI XUỐNG: ${safe || "score"}.musicxml`);
  }

  function downloadCurrentXml() {
    downloadXml(fileName, xml);
  }

  function exportScoreLibraryJson() {
    downloadTextFile("piano-score-library-metadata.json", JSON.stringify({ exportedAt: new Date().toISOString(), type: "metadata-only", scores: scoreLibrary }, null, 2));
    setLibraryIntegrityStatus("Đã xuất metadata. Dùng 'Xuất backup đủ' để kèm toàn bộ XML/MIDI.");
    addLog("ĐÃ XUẤT METADATA THƯ VIỆN JSON");
  }

  const timelineActiveEvent = useMemo(() => activeEventAt(tl.onsetEvents, currentTick), [tl.onsetEvents, currentTick]);
  const practiceTargetEvent = useMemo(() => tl.onsetEvents[Math.min(practiceStepIndex, Math.max(0, tl.onsetEvents.length - 1))] || null, [tl.onsetEvents, practiceStepIndex]);
  const practiceTargetEventRef = useRef(null);
  // Sync ref ngay khi memo thay đổi (không chờ useEffect để tránh 1 frame stale)
  practiceTargetEventRef.current = practiceTargetEvent;
  const activeEvent = practiceStepMode ? practiceTargetEvent : timelineActiveEvent;

  // v40: VisualActiveNoteEngine là nguồn duy nhất quyết định phím xanh/waterfall glow.
  // Phát preview/course lesson chỉ dùng nốt đang phát thật; Wait Mode không cộng target notes vào active keys.
  const visualState = useMemo(() => {
    const visualTimeline = playbackAudioMode === "performance" && hasPerformanceTimeline ? currentPerformanceTimeline : tl;
    return getVisualActiveNoteState({
      mode: lessonPreviewPlaybackId ? "lesson-preview" : (practiceStepMode ? "practice" : playing ? "playback" : "stopped"),
      playing,
      practiceStepMode,
      playbackTimeline: visualTimeline,
      currentTick,
      practiceTargetEvent,
      liveInputPitches: practiceNotes,
      wrongFlashPitches
    });
  }, [lessonPreviewPlaybackId, practiceStepMode, playing, playbackAudioMode, hasPerformanceTimeline, currentPerformanceTimeline, tl, currentTick, practiceTargetEvent, practiceNotes, wrongFlashPitches]);

  const visualActiveNotes = visualState.activeNotes || [];
  const activeNotes = useMemo(() => visualActiveNotes?.map((n) => `${midiName(n.pitch)}(P${(n.partIndex ?? 0) + 1}/S${n.staff})`) || [], [visualActiveNotes]);
  const activePitches = useMemo(() => visualState.activePitches || [], [visualState]);
  const groupedLibrary = useMemo(() => groupLibraryByLetter(scoreLibrary), [scoreLibrary]);
  const expectedPracticePitches = useMemo(() => {
    if (!practiceTargetEvent) return [];
    return expectedPitchesForEvent(practiceTargetEvent, loopPracticeEnabled ? loopHandMode : "both");
  }, [practiceTargetEvent, loopPracticeEnabled, loopHandMode]);

  const previewPitches = useMemo(() => {
    if (practiceStepMode && practiceTargetEvent) return expectedPracticePitches;
    return visualState.previewPitches || [];
  }, [visualState, practiceStepMode, practiceTargetEvent, expectedPracticePitches]);

  const livePracticeImportReport = useMemo(() => {
    if (!lastMidiImportReport && !hasPerformanceTimeline && !lastMidiPracticeReport) return null;
    if (lastMidiPracticeReport && !hasPerformanceTimeline) return lastMidiPracticeReport;
    return createMidiPracticeReport({
      notationTimeline: tl,
      performanceTimeline: currentPerformanceTimeline,
      importReport: lastMidiImportReport
    });
  }, [tl, currentPerformanceTimeline, hasPerformanceTimeline, lastMidiImportReport, lastMidiPracticeReport]);


  // Giới hạn số events gửi cho PixiWaterfall khi bản nhạc có quá nhiều note
  const waterfallEvents = useMemo(() => {
    const wfTl = practiceStepMode ? tl : (playbackAudioMode === "performance" && hasPerformanceTimeline ? currentPerformanceTimeline : tl);
    const events = wfTl?.onsetEvents || [];
    if (events.length <= 1800) return events;
    const centerTick = practiceStepMode && practiceTargetEvent ? practiceTargetEvent.tick : currentTick;
    return events.filter((ev) => Math.abs((ev.tick || 0) - centerTick) < 7200).slice(0, 1800);
  }, [tl, currentPerformanceTimeline, hasPerformanceTimeline, playbackAudioMode, currentTick, practiceStepMode, practiceTargetEvent]);

  // Sync practiceStepModeRef so RAF loop and callbacks can read current value without stale closure
  useEffect(() => {
    practiceStepModeRef.current = practiceStepMode;
  }, [practiceStepMode]);

  // Sync practiceModeSourceRef và activeLessonIdRef để tránh stale closure trong finishCourseLessonVisual
  useEffect(() => {
    practiceModeSourceRef.current = practiceModeSource;
  }, [practiceModeSource]);

  useEffect(() => {
    activeLessonIdRef.current = activeLessonId;
  }, [activeLessonId]);

  useEffect(() => {
    practiceStepIndexRef.current = practiceStepIndex;
  }, [practiceStepIndex]);

  useEffect(() => {
    loopRangeRef.current = loopRange;
    loopHandModeRef.current = loopHandMode;
    loopEnabledRef.current = loopPracticeEnabled;
  }, [loopRange, loopHandMode, loopPracticeEnabled]);

  useEffect(() => {
    loopWrongInRoundRef.current = loopWrongInRound;
  }, [loopWrongInRound]);

  useEffect(() => {
    loopCorrectRoundsRef.current = loopCorrectRounds;
  }, [loopCorrectRounds]);

  useEffect(() => {
    if (!loopMeasureOptions.length) return;
    if (!loopStartMeasure) setLoopStartMeasure(loopMeasureOptions[0].value);
    if (!loopEndMeasure) setLoopEndMeasure(loopMeasureOptions[loopMeasureOptions.length - 1].value);
  }, [loopMeasureOptions, loopStartMeasure, loopEndMeasure]);

  // Khi bấm "Bắt đầu luyện" trong CoursePracticeEngine:
  // 1) Nạp MusicXML riêng của bài học.
  // 2) Tự mở Wait Mode sau khi timeline/OSMD đã đổi sang bài học.
  // 3) Vẫn chạy được khi bấm lại cùng một bài, vì courseWaitRequestId luôn tăng.
  useEffect(() => {
    if (!pendingCourseWaitModeRef.current) return;
    if (!fileName?.startsWith("🎓")) return;
    if (!tl?.onsetEvents?.length) return;

    if (courseWaitTimerRef.current) {
      cancelAnimationFrame(courseWaitTimerRef.current);
      courseWaitTimerRef.current = null;
    }

    courseWaitTimerRef.current = requestAnimationFrame(() => {
      courseWaitTimerRef.current = null;
      setPlaying(false);
      schedulerRef.current?.clear?.();
      audioRef.current?.panic?.();
      if (!pendingCourseWaitModeRef.current) return;
      pendingCourseWaitModeRef.current = false;
      startPracticeStepMode("course");
      addLog("COURSE AUTO WAIT MODE ON");
    });

    return () => {
      if (courseWaitTimerRef.current) {
        clearTimeout(courseWaitTimerRef.current);
        courseWaitTimerRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [xml, fileName, tl?.totalTicks, courseWaitRequestId]);

  function toggleLetter(letter) {
    setOpenLetters((old) => ({ ...old, [letter]: !old[letter] }));
  }

  function openLetterForName(name) {
    const letter = libraryLetter(name);
    setOpenLetters((old) => ({ ...old, [letter]: true }));
  }

  function persistLibrary(nextItems) {
    setLibraryItems(nextItems);
    saveLibrary(nextItems);
  }

  async function importLocalXmlFiles(fileList) {
    const items = await scanXmlFiles(fileList);
    const next = upsertLibraryItems(libraryItems, items);
    persistLibrary(next);
    addLog(`LIBRARY IMPORT LOCAL: ${items.length}`);
  }

  async function importOnlineXml() {
    try {
      const item = await importXmlFromUrl(onlineXmlUrl);
      const scoreItem = scoreItemFromOnline(item, 0);
      if (!scoreItem) throw new Error("Không phải bản piano MusicXML hợp lệ hoặc bị lọc vì nhạc cụ khác");
      const [dbMeta] = await putOnlineScoresXml([scoreItem]);
      const metaItem = compactScoreItem({ ...dbMeta, source: "online", name: scoreItem.name, url: scoreItem.url });
      const nextScores = persistScoreLibrary([metaItem, ...scoreLibrary.filter((x) => x.name !== metaItem.name)], { maxItems: 500 });
      setOnlineXmlUrl("");
      openLetterForName(metaItem.name);
      setOnlineScanStatus(`Đã nhập URL piano vào Thư viện: ${metaItem.name}. Tổng: ${nextScores.length}`);
      addLog(`LIBRARY IMPORT URL → INDEXEDDB: ${metaItem.name}`);
    } catch (e) {
      setOnlineScanStatus(`Lỗi nhập URL: ${e.message || e}`);
      addLog(`URL XML lỗi: ${e.message || e}`);
    }
  }

  async function scanOnlineXmlAuto() {
    if (onlineScanning) return;

    setOnlineScanning(true);
    setOnlineScanStatus("Đang quét chọn lọc bản nhạc PIANO... Dùng IndexedDB để lưu nhiều hơn localStorage.");
    addLog("ONLINE PIANO XML SCAN START");

    try {
      const seed = onlineScanQuery || "musicxml piano classical beginner";
      const queries = [
        `${seed} piano solo musicxml`,
        "piano solo musicxml beginner public domain",
        "klavier piano musicxml classical",
        "piano method beginner musicxml",
        "bach mozart beethoven piano musicxml public domain"
      ];

      const items = await scanInternetXmlLibraryMulti({
        queries,
        maxReposPerQuery: 6,
        maxFiles: 160,
        onProgress: (msg) => setOnlineScanStatus(`${msg} • đang lọc chỉ piano`)
      });

      const accepted = [];
      const rejectReasons = {};
      const seen = new Set();
      for (let i = 0; i < items.length; i += 1) {
        const check = isLikelyPianoMusicXml(items[i]);
        if (!check.ok) {
          rejectReasons[check.reason] = (rejectReasons[check.reason] || 0) + 1;
          continue;
        }
        const scoreItem = scoreItemFromOnline(items[i], i);
        if (!scoreItem) continue;
        const key = `${scoreItem.name.toLowerCase()}::${scoreItem.xml.length}`;
        if (seen.has(key)) continue;
        seen.add(key);
        accepted.push(scoreItem);
      }

      if (!accepted.length) {
        const reasons = Object.entries(rejectReasons).map(([k, v]) => `${k}: ${v}`).join("; ");
        setOnlineScanStatus(`Quét được ${items.length} kết quả nhưng chưa có bản piano hợp lệ. ${reasons || "Hãy đổi từ khóa."}`);
        addLog(`ONLINE PIANO SCAN NO MATCH: raw ${items.length}`);
        return;
      }

      const toStore = accepted.slice(0, 80);
      const dbMetas = await putOnlineScoresXml(toStore);
      const metaItems = dbMetas.map((m, i) => compactScoreItem({
        ...m,
        id: m.id,
        dbKey: m.dbKey,
        name: toStore[i]?.name || m.name,
        url: toStore[i]?.url || m.url,
        source: "online",
        xmlLength: toStore[i]?.xmlLength || m.xmlLength
      })).filter(Boolean);

      const incomingNames = new Set(metaItems.map((x) => x.name));
      const mergedScores = [...metaItems, ...scoreLibrary.filter((x) => !incomingNames.has(x.name))];
      const savedScores = persistScoreLibrary(mergedScores, { maxItems: 500, maxXmlChars: 420000 });

      setOpenLetters((prev) => {
        const copy = { ...(prev || {}) };
        for (const item of metaItems) copy[libraryLetter(item.name)] = true;
        return copy;
      });

      const rejected = items.length - accepted.length;
      setOnlineScanStatus(`Đã lưu ${metaItems.length}/${accepted.length} bản PIANO vào Thư viện bằng IndexedDB. Lọc bỏ ${rejected} file không phải piano/không hợp lệ. Tổng thư viện: ${savedScores.length}`);
      setSaveStatus(`Đã thêm ${metaItems.length} bản piano online vào Thư viện`);
      addLog(`ONLINE PIANO SCAN DONE: saved ${metaItems.length}, accepted ${accepted.length}, raw ${items.length}`);
    } catch (e) {
      const msg = String(e.message || e);
      if (msg.includes("quota") || msg.includes("exceeded")) {
        setOnlineScanStatus("Trình duyệt vẫn báo hết quota. Hãy xóa bớt dữ liệu website localhost trong Chrome rồi quét lại; bản mới đã chuyển sang IndexedDB để tăng dung lượng.");
      } else {
        setOnlineScanStatus(`Lỗi quét online: ${msg}`);
      }
      addLog(`ONLINE PIANO SCAN ERROR: ${msg}`);
    } finally {
      setOnlineScanning(false);
    }
  }

  function openLibraryItem(item) {
    if (!item?.xmlText) {
      addLog("Không có nội dung XML trong item");
      return;
    }
    setPracticeModeSource("off");
    setXml(item.xmlText);
    setFileName(item.title || item.name || "Library score");
    pausedSecRef.current = 0;
    setCurrentTick(0);
    addLog(`OPEN LIBRARY: ${item.title || item.name}`);
  }

  function deleteLibraryItem(id) {
    persistLibrary(removeLibraryItem(libraryItems, id));
  }

  function exportLibrary() {
    downloadTextFile("piano_xml_library.json", exportLibraryItemsJson(libraryItems));
  }

  async function importLibraryJsonFile(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const items = importLibraryJsonText(text);
      const next = upsertLibraryItems(libraryItems, items);
      persistLibrary(next);
      addLog(`IMPORT LIBRARY JSON: ${items.length}`);
    } catch (e) {
      addLog(`Import JSON lỗi: ${e.message || e}`);
    }
  }

  function createAndStorePracticeReport(events = practiceEventsAccRef.current, stats = practiceStats, mode = practiceModeSourceRef.current || practiceModeSource || "library") {
    const report = createEnhancedPracticeReport({
      title: fileName,
      stats,
      events,
      timeline: tl,
      mode
    });
    setLastPracticeReport(report);
    setLastPracticeProReport(report);
    try {
      const compact = savePracticeReportToHistory(report);
      setPracticeReportHistory(loadPracticeReportHistory());
      if (compact) addLog(`PRACTICE REPORT SAVED: ${compact.score}/100`);
    } catch (e) {
      addLog(`PRACTICE REPORT SAVE ERROR: ${e.message || e}`);
    }
    return report;
  }

  function exportPracticeReport() {
    const events = practiceEventsAccRef.current.length ? practiceEventsAccRef.current : practiceEvents;
    const report = createAndStorePracticeReport(events, practiceStats);
    downloadTextFile(`practice_report_v20_${Date.now()}.json`, JSON.stringify(report, null, 2));
  }

  function clearPracticeHistoryV20() {
    clearPracticeReportHistory();
    setPracticeReportHistory([]);
    addLog("PRACTICE REPORT HISTORY CLEARED");
  }

  function resetPracticeStats() {
    practiceHitRef.current = new Set();
    practiceEventsAccRef.current = [];
    setPracticeHitSet([]);
    setWrongFlashPitches([]);
    setPracticeEvents([]);
    setLastPracticeReport(null);
    setPracticeStats(createEmptyPracticeStats());
    setPracticeFeedback("Sẵn sàng luyện tập");
  }

  function markPracticeCorrect(expected, targetTick) {
    const now = performance.now();
    targetTick = targetTick ?? practiceTargetEventRef.current?.tick ?? currentTick;
    const targetMs = 0;
    const deltaMs = 0;
    const timing = classifyTiming(deltaMs);

    setPracticeStats((s) => {
      const streak = s.streak + 1;
      return {
        ...s,
        correct: s.correct + 1,
        attempts: s.attempts + 1,
        streak,
        bestStreak: Math.max(s.bestStreak, streak),
        [timing]: (s[timing] || 0) + 1
      };
    });

    // Tích lũy qua ref thay vì setState để tránh re-render mỗi nốt đúng
    practiceEventsAccRef.current.push({
      type: "correct",
      at: new Date().toISOString(),
      tick: targetTick,
      expected,
      timing,
      deltaMs
    });

    setPracticeFeedback(`✅ Đúng: ${expected.map(midiName).join(" + ")} | Timing: ${timing}`);
  }

  function markPracticeWrong(midi, expected) {
    if (loopEnabledRef.current && practiceStepModeRef.current) {
      loopWrongInRoundRef.current += 1;
      setLoopWrongInRound(loopWrongInRoundRef.current);
      setLoopStatus(`Loop: còn lỗi trong vòng này (${loopWrongInRoundRef.current})`);
    }
    const measureNumber = currentMeasure ?? "?";
    const completeness = chordCompleteness(Array.from(practiceHitRef.current), expected);

    setPracticeStats((s) => {
      const withWrong = recordWrongNote(s, midi, measureNumber);
      return {
        ...withWrong,
        wrong: withWrong.wrong + 1,
        attempts: withWrong.attempts + 1,
        streak: 0
      };
    });

    // Tích lũy qua ref thay vì setState để tránh re-render mỗi nốt sai
    practiceEventsAccRef.current.push({
      type: "wrong",
      at: new Date().toISOString(),
      tick: practiceTargetEvent?.tick ?? currentTick,
      midi,
      expected,
      measureNumber,
      missing: completeness.missing,
      chordCompleteness: completeness.ratio
    });

    setWrongFlashPitches([midi]);
    setPracticeFeedback(`❌ Sai ${midiName(midi)} | Cần: ${expected.map(midiName).join(" + ")} | Thiếu: ${completeness.missing.map(midiName).join(" + ") || "không"}`);
    setTimeout(() => setWrongFlashPitches([]), 260);
  }

  function currentPracticeAccuracy() {
    return practiceAccuracy(practiceStats);
  }

  function setPracticeStep(nextIndex, reason = "", skipSeek = false) {
    const maxIndex = Math.max(0, tl.onsetEvents.length - 1);
    const range = loopRangeRef.current || loopRange;
    const hand = loopEnabledRef.current ? loopHandModeRef.current : "both";
    let rawIndex = Math.max(0, Math.min(nextIndex, maxIndex));
    if (loopEnabledRef.current && range?.enabled) {
      rawIndex = Math.max(range.startIndex || 0, Math.min(rawIndex, range.endIndex ?? maxIndex));
    }
    const safeIndex = loopEnabledRef.current && range?.enabled
      ? findNextLoopStepIndex(tl, rawIndex, range, hand)
      : findNextPracticeStepIndex(tl, rawIndex);
    practiceStepIndexRef.current = safeIndex;  // Cập nhật ref ngay lập tức (không chờ React re-render)
    setPracticeStepIndex(safeIndex);
    practiceHitRef.current = new Set();
    setPracticeHitSet([]);
    const nextTick = tl.onsetEvents[safeIndex]?.tick ?? tl.totalTicks;
    if (!skipSeek) {
      // Full seek: cập nhật cả audio timeline lẫn cursor
      pausedSecRef.current = ticksToSeconds(nextTick, tl.tempos) / speed;
      startPerfRef.current = performance.now() / 1000 - pausedSecRef.current;
      if (audioRef.current.ctx) audioStartRef.current = audioRef.current.ctx.currentTime - pausedSecRef.current;
      schedulerRef.current.clear();
      setCurrentTick(nextTick);
    } else {
      // skipSeek: chỉ cập nhật currentTick để OSMD cursor luôn đi tiếp đúng vị trí
      setCurrentTick(nextTick);
    }
    // Luôn sync OSMD cursor dù skipSeek hay không
    requestAnimationFrame(() => syncOsmdCursor(nextTick, true));
  }

  function registerPracticeNote(midi, source = "keyboard") {
    activePracticeRef.current.add(midi);
    setPracticeNotes(Array.from(activePracticeRef.current));
    // Không addLog trong hot-path để tránh setState → re-render mỗi keystroke
  }

  function releasePracticeNote(midi) {
    activePracticeRef.current.delete(midi);
    setPracticeNotes(Array.from(activePracticeRef.current));
  }

  function startPracticeStepMode(source = "library") {
    const modeSource = source === "course" || source === "library" ? source : "library";
    setPlaying(false);
    audioRef.current.panic();
    schedulerRef.current.clear();
    practiceStepModeRef.current = true;     // Cập nhật ref NGAY (không chờ setState)
    practiceModeSourceRef.current = modeSource; // Cập nhật ref NGAY
    practiceStepIndexRef.current = 0;       // Reset index ref NGAY
    setPracticeStepMode(true);
    setPracticeModeSource(modeSource);
    resetPracticeStats();
    practiceHitRef.current = new Set();
    practiceInputLockRef.current = false;
    const range = loopRangeRef.current || loopRange;
    const hand = loopEnabledRef.current ? loopHandModeRef.current : "both";
    const firstPlayableIndex = loopEnabledRef.current && range?.enabled
      ? findNextLoopStepIndex(tl, range.startIndex || 0, range, hand)
      : findNextPracticeStepIndex(tl, 0);
    practiceStepIndexRef.current = firstPlayableIndex;
    setPracticeStepIndex(firstPlayableIndex);
    setLoopRoundCount(0);
    setLoopCorrectRounds(0);
    loopCorrectRoundsRef.current = 0;
    setLoopWrongInRound(0);
    loopWrongInRoundRef.current = 0;
    if (loopEnabledRef.current && range?.enabled) {
      setLoopStatus(`Loop Measure: ô ${range.startMeasure}–${range.endMeasure}, ${range.playableStepCount} bước, ${hand === "right" ? "tay phải" : hand === "left" ? "tay trái" : "hai tay"}`);
    }
    const firstTick = tl.onsetEvents[firstPlayableIndex]?.tick || 0;
    // Cập nhật audio timeline cho vị trí đầu bài
    pausedSecRef.current = ticksToSeconds(firstTick, tl.tempos) / speed;
    startPerfRef.current = performance.now() / 1000 - pausedSecRef.current;
    if (audioRef.current?.ctx) audioStartRef.current = audioRef.current.ctx.currentTime - pausedSecRef.current;
    schedulerRef.current.clear();
    setCurrentTick(firstTick);
    requestAnimationFrame(() => syncOsmdCursor(firstTick, true));
    setPracticeFeedback(modeSource === "course" ? "🎓 Course Wait Mode: đánh đúng để bài học tự đi tiếp" : "🎹 Wait Mode XML: đánh đúng đủ nốt/hợp âm để đi tiếp");
    addLog(`PRACTICE ENGINE V2 ON: ${modeSource}`);
  }

  function stopPracticeStepMode() {
    const finishedMode = practiceModeSourceRef.current || practiceModeSource || "library";
    practiceStepModeRef.current = false;    // Reset ref NGAY
    practiceModeSourceRef.current = "off"; // Reset ref NGAY
    courseEngineActiveRef.current = false;  // Reset engine active flag
    setPracticeStepMode(false);
    setPracticeModeSource("off");
    practiceHitRef.current = new Set();
    setPracticeHitSet([]);
    setWrongFlashPitches([]);
    setPracticeFeedback("Đã tắt luyện tập");
    const events = practiceEventsAccRef.current;
    practiceEventsAccRef.current = [];
    setPracticeEvents(events); // flush về state chỉ khi stop
    createAndStorePracticeReport(events, practiceStats, finishedMode);
    if (loopEnabledRef.current) {
      setLoopStatus(`Loop đã dừng: ${loopRoundCount} vòng, đúng liên tiếp ${loopCorrectRounds}`);
    }
  }

  function advancePracticeIfCorrect(midi) {
    const targetEv = practiceTargetEventRef.current;
    if (!practiceStepModeRef.current || !targetEv || practiceInputLockRef.current) return;

    const expected = expectedPitchesForEvent(targetEv, loopEnabledRef.current ? loopHandModeRef.current : "both");
    if (!expected.length) {
      setPracticeStep(practiceStepIndexRef.current + 1, "SKIP REST EVENT");
      return;
    }

    if (!expected.includes(midi)) {
      markPracticeWrong(midi, expected);
      return;
    }

    practiceHitRef.current.add(midi);
    const nextHits = Array.from(practiceHitRef.current).sort((a, b) => a - b);
    setPracticeHitSet(nextHits);

    if (!pitchSetContainsAll(nextHits, expected)) {
      const comp = chordCompleteness(nextHits, expected);
      setPracticeStats((s) => ({ ...s, missingChord: (s.missingChord || 0) + 1 }));
      setPracticeFeedback(`🟡 Hợp âm ${comp.ratio}% | Thiếu: ${comp.missing.map(midiName).join(" + ")}`);
      return;
    }

    markPracticeCorrect(expected, targetEv.tick);
    practiceInputLockRef.current = true;

    const currentStepIndex = practiceStepIndexRef.current;  // Đọc từ ref để tránh stale state
    const range = loopRangeRef.current || loopRange;

    if (loopEnabledRef.current && range?.enabled) {
      const stepResult = nextStepOrLoopStart(tl, currentStepIndex, range, loopHandModeRef.current);
      if (stepResult.loopCompleted) {
        const hadWrong = loopWrongInRoundRef.current > 0;
        const nextRounds = loopRoundCount + 1;
        const nextCorrectRounds = hadWrong ? 0 : loopCorrectRoundsRef.current + 1;
        setLoopRoundCount(nextRounds);
        setLoopCorrectRounds(nextCorrectRounds);
        loopCorrectRoundsRef.current = nextCorrectRounds;
        const tempo = recommendLoopTempo({
          currentSpeed: speed,
          correctRounds: nextCorrectRounds,
          wrongInRound: loopWrongInRoundRef.current,
          autoTempo: loopAutoTempo
        });
        if (tempo.changed) {
          setSpeed(tempo.speed);
          schedulerRef.current.clear();
        }
        setLoopStatus(`Hoàn thành vòng ${nextRounds}: ${hadWrong ? "còn lỗi" : "đúng"}${tempo.changed ? ` · ${tempo.reason} → ${tempo.speed}x` : ""}`);
        setLoopWrongInRound(0);
        loopWrongInRoundRef.current = 0;
      }
      setTimeout(() => {
        setPracticeStep(stepResult.index, stepResult.loopCompleted ? "LOOP → RESTART" : `ĐÚNG → NEXT ${stepResult.index + 1}`, true);
        practiceInputLockRef.current = false;
      }, stepResult.loopCompleted ? 160 : 90);
      return;
    }

    if (currentStepIndex >= tl.onsetEvents.length - 1) {
      setPracticeFeedback("🏁 Hoàn thành bài luyện tập");
      if (practiceModeSourceRef.current === "course") {
        // Course mode: tự động lưu report và dọn visual sau 400ms
        setTimeout(() => {
          practiceInputLockRef.current = false;
          finishCourseLessonVisual();
        }, 400);
      } else {
        setTimeout(() => { practiceInputLockRef.current = false; }, 180);
      }
      return;
    }

    const nextIndex = currentStepIndex + 1;
    setTimeout(() => {
      setPracticeStep(nextIndex, `ĐÚNG → NEXT ${nextIndex + 1}/${tl.onsetEvents.length}`, true);
      practiceInputLockRef.current = false;
    }, 90);
  }

  function resetPracticeToStart() {
    resetPracticeStats();
    setLoopRoundCount(0);
    setLoopCorrectRounds(0);
    loopCorrectRoundsRef.current = 0;
    setLoopWrongInRound(0);
    loopWrongInRoundRef.current = 0;
    const range = loopRangeRef.current || loopRange;
    const startIndex = loopEnabledRef.current && range?.enabled
      ? findNextLoopStepIndex(tl, range.startIndex || 0, range, loopHandModeRef.current)
      : 0;
    setPracticeStep(startIndex, "PRACTICE RESET");
  }

  function practicePrevious() {
    const range = loopRangeRef.current || loopRange;
    const prev = loopEnabledRef.current && range?.enabled
      ? findPreviousLoopStepIndex(tl, practiceStepIndex - 1, range, loopHandModeRef.current)
      : findPreviousPracticeStepIndex(tl, practiceStepIndex - 1);
    setPracticeStep(prev, "PRACTICE PREV");
  }

  function practiceNext() {
    const range = loopRangeRef.current || loopRange;
    const next = loopEnabledRef.current && range?.enabled
      ? nextStepOrLoopStart(tl, practiceStepIndex, range, loopHandModeRef.current).index
      : practiceStepIndex + 1;
    setPracticeStep(next, "PRACTICE NEXT");
  }

  async function playPracticeKey(midi) {
    const ctx = audioRef.current.ensure();
    if (!ctx) return;

    try {
      if (typeof audioRef.current.preloadForPlayback === "function" && !audioRef.current.sampleReadyForPlayback) {
        await audioRef.current.preloadForPlayback();
      }
    } catch {}

    if (typeof audioRef.current.playPracticeNote === "function") {
      audioRef.current.playPracticeNote(midi, 84, { duration: 1.35 });
    } else {
      audioRef.current.play({ pitch: midi, rest: false, velocity: 84, symbols: { practice: true } }, ctx.currentTime + 0.018, 1.35, true, true);
    }

    registerPracticeNote(midi, "phím ảo");
    if (practiceProRef.current?.isRunning?.()) {
      practiceProRef.current.input(midi, "virtual", { play: false });
      return;
    }
    // V9: Course Wait Mode vẫn phải advance cursor/score/waterfall.
    // Chỉ chặn khi CoursePracticeEngine đang chấm điểm nhưng KHÔNG phải nguồn course.
    if (!courseEngineActiveRef.current || practiceModeSourceRef.current === "course") {
      advancePracticeIfCorrect(midi);
    }
  }
  function checkMidiEnvironment() {
    if (!midiBridgeRef.current) {
      midiBridgeRef.current = new WebMidiBridge({ onStatus: setMidiStatus, audioEngine: null });
    }
    const env = midiBridgeRef.current.checkEnvironment();
    setMidiStatus(env.message);
    return env.ok;
  }

  function handleMidiNoteOn({ midi, velocity = 84, source = "MIDI" }) {
    const note = Number(midi);
    if (!Number.isFinite(note)) return;

    const now = performance.now();
    const heldKey = `${source}:${note}`;
    const lastAt = midiRecentRef.current.get(heldKey) || 0;

    // Chặn lỗi double-trigger: Note On lặp, bounce driver, hoặc cùng nốt tới quá sát nhau.
    if (midiHeldRef.current.has(heldKey) || now - lastAt < 85) {
      midiRecentRef.current.set(heldKey, now);
      return;
    }

    midiHeldRef.current.add(heldKey);
    midiRecentRef.current.set(heldKey, now);

    if (practiceStepMode) {
      if (typeof audioRef.current.playPracticeNote === "function") {
        audioRef.current.playPracticeNote(note, velocity || 84, { duration: 1.35 });
      } else {
        const ctx = audioRef.current.ensure();
        audioRef.current.play({ pitch: note, rest: false, velocity: Math.min(velocity || 84, 104), symbols: { practice: true } }, ctx.currentTime + 0.018, 1.35, true, true);
      }
    }

    registerPracticeNote(note, source);
    if (practiceProRef.current?.isRunning?.()) {
      practiceProRef.current.input(note, "midi", { play: false, velocity, source });
      return;
    }
    // V9: Course Wait Mode vẫn phải advance cursor/score/waterfall.
    // Chỉ chặn khi CoursePracticeEngine đang chấm điểm nhưng KHÔNG phải nguồn course.
    if (!courseEngineActiveRef.current || practiceModeSourceRef.current === "course") {
      advancePracticeIfCorrect(note);
    }
  }

  function handleMidiNoteOff({ midi, source = "MIDI" }) {
    const note = Number(midi);
    if (!Number.isFinite(note)) return;
    midiHeldRef.current.delete(`${source}:${note}`);
    releasePracticeNote(note);
  }

  midiNoteOnHandlerRef.current = handleMidiNoteOn;
  midiNoteOffHandlerRef.current = handleMidiNoteOff;

  async function connectMidiInput() {
    try {
      if (!midiBridgeRef.current) {
        midiBridgeRef.current = new WebMidiBridge({
          audioEngine: null,
          onStatus: setMidiStatus,
          onPedal: ({ on, source }) => {
            setAutoPedal(false);
            applySustain(on, `MIDI pedal ${source || ""}`.trim());
          },
          onNoteOn: (ev) => midiNoteOnHandlerRef.current(ev),
          onNoteOff: (ev) => midiNoteOffHandlerRef.current(ev)
        });
      } else {
        midiBridgeRef.current.onNoteOn = (ev) => midiNoteOnHandlerRef.current(ev);
        midiBridgeRef.current.onNoteOff = (ev) => midiNoteOffHandlerRef.current(ev);
        midiBridgeRef.current.onPedal = ({ on, source }) => {
          setAutoPedal(false);
          applySustain(on, `MIDI pedal ${source || ""}`.trim());
        };
        midiBridgeRef.current.audioEngine = null;
        midiBridgeRef.current.onStatus = setMidiStatus;
      }

      midiHeldRef.current.clear();
      midiRecentRef.current.clear();
      const result = await midiBridgeRef.current.connect();
      if (result?.ok) {
        setInputMode("midi");
        addLog(`MIDI CONNECTED: ${result.inputs?.map((x) => x.name).join(", ") || "input"}`);
      }
    } catch (e) {
      setMidiStatus(`MIDI lỗi: ${e.message || e}`);
    }
  }

  function disconnectMidiInput() {
    try {
      midiBridgeRef.current?.disconnect?.();
      midiHeldRef.current.clear();
      midiRecentRef.current.clear();
      activePracticeRef.current = new Set();
      setPracticeNotes([]);
      if (inputMode === "midi") setInputMode("none");
      setMidiStatus("Đã ngắt MIDI");
      addLog("MIDI DISCONNECTED");
    } catch (e) {
      setMidiStatus(`Ngắt MIDI lỗi: ${e.message || e}`);
    }
  }


  async function startMicListening() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = audioRef.current.ensure();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      source.connect(analyser);

      micRef.current = { stream, analyser };
      setInputMode("mic");
      setMicStatus("Micro đang bật - bước sau sẽ thêm nhận diện cao độ/nốt");
      addLog("MIC ON");
    } catch (e) {
      setMicStatus(`Không bật được micro: ${e.message || e}`);
    }
  }

  function stopMicListening() {
    micRef.current?.stream?.getTracks?.().forEach((t) => t.stop());
    micRef.current = null;
    if (inputMode === "mic") setInputMode("none");
    setMicStatus("Micro đã tắt");
    addLog("MIC OFF");
  }
  
  const currentMeasure = useMemo(() => (tl.playbackMeasures.find((m) => currentTick >= m.start && currentTick < m.end) || { measureNumber: "—" }).measureNumber, [tl.playbackMeasures, currentTick]);

  useEffect(() => {
    audioRef.current.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    if (!pendingAutoPlay) return;
    if (!tl?.onsetEvents?.length) return;
    const timer = setTimeout(() => {
      setPendingAutoPlay(false);
      play().catch((e) => addLog?.(`AUTO PLAY ERROR: ${e.message || e}`));
    }, 320);
    return () => clearTimeout(timer);
  }, [pendingAutoPlay, tl.onsetEvents.length, fileName]);


  useEffect(() => {
    if (!pendingCoachCustomWait) return;
    let attempts = 0;
    const timer = setInterval(() => {
      attempts += 1;
      if (!tl?.onsetEvents?.length) {
        if (attempts === 1 || attempts % 5 === 0) addLog?.("COACH CUSTOM WAIT: chờ timeline parse...");
        if (attempts > 24) {
          setPendingCoachCustomWait(false);
          setSaveStatus("Coach đã nạp file nhưng chưa mở được Wait Mode tự động. Hãy bấm Luyện với Coach.");
          addLog?.("COACH CUSTOM WAIT TIMEOUT");
        }
        return;
      }
      clearInterval(timer);
      setPendingCoachCustomWait(false);
      setPlaying(false);
      setLessonPreviewPlaybackId(null);
      schedulerRef.current?.clear?.();
      audioRef.current?.panic?.();
      pausedSecRef.current = 0;
      setCurrentTick(0);
      syncOsmdCursor(0, true);
      startPracticeStepMode("library");
      addLog?.("COACH CUSTOM WAIT MODE ON");
    }, 250);
    return () => clearInterval(timer);
  }, [pendingCoachCustomWait, tl.onsetEvents.length, fileName, xml]);

  useEffect(() => {
    const down = (e) => {
      if (e.repeat) return;
      if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
        shiftPedalPreviousRef.current = pedalStateRef.current;
        setAutoPedal(false);
        applySustain(true, "Shift hold");
      }
    };

    const up = (e) => {
      if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
        applySustain(shiftPedalPreviousRef.current, "Shift release");
      }
    };

    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);

    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  useEffect(() => {
    if (!autoPedal) return;
    pedalStateRef.current = false;
    setSustain(false);
    audioRef.current?.setSustain?.(false);
  }, [xml, autoPedal]);

  useEffect(() => {
    let cancelled = false;
    let retryTimer = null;

    function sheetWidthNow() {
      const host = sheetRef.current;
      if (!host) return 0;
      const rect = host.getBoundingClientRect?.();
      const parentRect = host.parentElement?.getBoundingClientRect?.();
      return Math.max(
        0,
        Math.floor(rect?.width || 0),
        Math.floor(host.clientWidth || 0),
        Math.floor(parentRect?.width || 0)
      );
    }

    async function waitForVisibleSheetWidth(minWidth = 120, maxFrames = 90) {
      for (let i = 0; i < maxFrames; i += 1) {
        if (cancelled) return 0;
        const w = sheetWidthNow();
        if (w >= minWidth) return w;
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      return sheetWidthNow();
    }

    async function render() {
      if (!sheetRef.current) return;

      const width = await waitForVisibleSheetWidth();
      if (cancelled || !sheetRef.current) return;
      if (width < 120) {
        setStatus("Chờ khung bản nhạc có chiều rộng...");
        setCursorStatus("OSMD chờ layout");
        retryTimer = window.setTimeout(render, 180);
        return;
      }

      sheetRef.current.innerHTML = "";
      setStatus("Đang render...");
      setCursorStatus("Đang xây dựng bản đồ Cursor tĩnh...");

      try {
        const osmd = new OpenSheetMusicDisplay(sheetRef.current, {
          autoResize: false,
          drawTitle: true,
          followCursor: false,
          renderSingleHorizontalStaffline: false
        });

        osmd.Zoom = zoom;
        await osmd.load(xml);
        if (cancelled) return;

        await waitForVisibleSheetWidth();
        if (cancelled) return;
        await osmd.render();

        // ---------------------------------------------------------------------
        // [FIX v2] BUILD OSMD CURSOR MAP - MAP THEO displayMeasureIndex
        //
        // Nguyên nhân gốc rễ của lỗi cursor chạy nhanh hơn audio với bài có repeat:
        //   - OSMD cursor chỉ đi tuyến tính 1 lần qua các measure HIỂN THỊ (không lặp lại).
        //   - playbackMeasures có 2×N phần tử (N measure × số vòng lặp).
        //   - Không thể map 1-1 theo playOrderIndex vì OSMD không biết về repeat.
        //
        // Giải pháp đúng:
        //   - Map theo displayMeasureIndex (trường có trong cả OSMD lẫn playbackMeasures).
        //   - Khi sync cursor, lấy pm.displayMeasureIndex từ playbackMeasure hiện tại
        //     để tìm đúng vùng cursor trên màn hình — mọi vòng lặp đều dùng chung
        //     cùng vùng hiển thị đó, cursor chỉ cần đến đúng vị trí trong measure.
        // ---------------------------------------------------------------------
        osmd.cursor?.reset?.();
        const map = [];

        if (osmd.cursor && osmd.cursor.iterator) {
          while (!osmd.cursor.iterator.EndReached) {
            const mIdx = osmd.cursor.iterator.CurrentMeasureIndex;
            const osmdTimestamp =
              osmd.cursor.iterator.CurrentSourceTimestamp?.RealValue ?? (map.length * 0.01);

            map.push({
              globalStepIndex: map.length,
              measureIndex: mIdx,       // display measure index — dùng để tra cứu khi sync
              osmdTimestamp             // timestamp thực tế từ OSMD để nội suy chính xác
            });

            osmd.cursor.next();
          }
          osmd.cursor.reset();
        }
        osmdCursorMapRef.current = map;
        // ---------------------------------------------------------------------

        osmd.cursor?.show?.();
        osmdRef.current = osmd;
        cursorStepRef.current = 0;
        lastCursorTargetRef.current = -1;
        lastScrollAtRef.current = 0;

        setStatus("Render OK");
        setCursorStatus(`Bản đồ Cursor: ${map.length} bước`);

        setTimeout(() => {
          slimOsmdCursor();
          syncOsmdCursor(0, true);
        }, 100);
      } catch (e) {
        setStatus(`Render lỗi: ${e.message || e}`);
        setCursorStatus("Cursor lỗi");
        sheetRef.current.innerHTML = `<div style="color:#b91c1c;padding:16px">${e.message || e}</div>`;
      }
    }

    render();

    const host = sheetRef.current;
    const ro = typeof ResizeObserver !== "undefined" && host
      ? new ResizeObserver(() => {
          if (cancelled) return;
          const w = sheetWidthNow();
          if (w >= 120 && !osmdRef.current) {
            if (retryTimer) window.clearTimeout(retryTimer);
            retryTimer = window.setTimeout(render, 80);
          }
        })
      : null;
    if (ro && host) ro.observe(host);

    return () => {
      cancelled = true;
      if (retryTimer) window.clearTimeout(retryTimer);
      if (ro) ro.disconnect();
    };
  }, [xml, zoom]);

  function findOsmdCursorElement() {
    const osmdCursor = osmdRef.current?.cursor;

    const direct = osmdCursor?.cursorElement || osmdCursor?.CursorElement || osmdCursor?.cursorElementRef;
    if (direct && typeof direct.getBoundingClientRect === "function") {
      const r = direct.getBoundingClientRect();
      if (r && r.width >= 0 && r.height > 0) return direct;
    }

    const root = sheetRef.current;
    if (!root) return null;

    const candidates = Array.from(root.querySelectorAll("svg rect, svg line, svg path, svg g"))
      .filter((el) => {
        const id = (el.getAttribute("id") || "").toLowerCase();
        const cls = (el.getAttribute("class") || "").toLowerCase();
        const style = (el.getAttribute("style") || "").toLowerCase();
        if (!id.includes("cursor") && !cls.includes("cursor") && !style.includes("cursor")) return false;

        const r = el.getBoundingClientRect();
        if (!r || r.height <= 0) return false;
        if (r.width > 160) return false;
        if (r.height < 8 || r.height > 620) return false;
        return true;
      })
      .sort((a, b) => {
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        return ra.width - rb.width || rb.height - ra.height;
      });

    return candidates[0] || null;
  }

  function styleOneCursorNode(el) {
    if (!el || !el.setAttribute) return;
    const tag = el.tagName?.toLowerCase?.() || "";

    el.style.opacity = "0.95";
    el.style.pointerEvents = "none";

    if (tag === "rect") {
      el.setAttribute("width", "0.45");
      el.style.width = "0.45px";
      el.setAttribute("fill", "#22c55e");
      el.style.transformBox = "fill-box";
      el.style.transformOrigin = "center";
      el.style.transform = "scaleX(0.33)";
    }

    if (tag === "line" || tag === "path") {
      el.setAttribute("stroke", "#22c55e");
      el.setAttribute("stroke-width", "0.35");
      el.style.strokeWidth = "0.35px";
      el.style.transformBox = "fill-box";
      el.style.transformOrigin = "center";
      el.style.transform = "scaleX(0.33)";
    }

    if (tag === "g" || tag === "svg") {
      el.style.opacity = "0.95";
    }
  }

  function slimOsmdCursor() {
    const direct = osmdRef.current?.cursor?.cursorElement;
    if (direct) {
      styleOneCursorNode(direct);
      direct.querySelectorAll?.("*")?.forEach(styleOneCursorNode);
    }

    const root = sheetRef.current;
    if (!root) return;

    Array.from(root.querySelectorAll("svg rect, svg line, svg path, svg g")).forEach((el) => {
      const id = (el.getAttribute("id") || "").toLowerCase();
      const cls = (el.getAttribute("class") || "").toLowerCase();
      if (!id.includes("cursor") && !cls.includes("cursor")) return;
      styleOneCursorNode(el);
      el.querySelectorAll?.("*")?.forEach(styleOneCursorNode);
    });
  }

  // ---------------------------------------------------------------------
  // [FIX v2] ĐỘNG CƠ ĐỒNG BỘ CURSOR - MAP THEO displayMeasureIndex
  //
  // OSMD cursor không biết về repeat — nó chỉ render bản nhạc 1 lần tuyến tính.
  // Khi audio đang ở vòng lặp thứ 2, cursor trên màn hình vẫn là cùng vùng
  // hiển thị của measure đó (vì bản nhạc không thay đổi trên màn hình).
  //
  // Vì vậy: tra cứu cursor theo displayMeasureIndex (không theo playOrderIndex),
  // rồi nội suy vị trí trong measure theo osmdTimestamp thực tế.
  // ---------------------------------------------------------------------
  function syncOsmdCursor(tick, forceScroll = false) {
    const osmdMap = osmdCursorMapRef.current;
    const osmd = osmdRef.current;
    if (!osmdMap.length || !osmd?.cursor || !tl.playbackMeasures.length) return;

    // 1. Tìm playbackMeasure chứa tick hiện tại
    const pmIndex = tl.playbackMeasures.findIndex(
      (m) => tick >= m.start && tick < m.end
    );
    if (pmIndex < 0) return;

    const pm = tl.playbackMeasures[pmIndex];

    // 2. Dùng displayMeasureIndex để tìm bước cursor trên màn hình hiển thị.
    //    Mọi vòng lặp đều dùng chung cùng vùng display — cursor chỉ cần
    //    đến đúng vị trí trong measure đó.
    const displayMIdx = pm.displayMeasureIndex;
    const stepsInMeasure = osmdMap.filter((s) => s.measureIndex === displayMIdx);
    if (!stepsInMeasure.length) return;

    // 3. Tính fraction vị trí audio trong measure
    const fraction = Math.max(0, Math.min(1, (tick - pm.start) / pm.duration));

    // 4. Nội suy theo osmdTimestamp thực tế (chính xác với triplet, grace note...)
    const firstTs = stepsInMeasure[0].osmdTimestamp;
    const lastTs  = stepsInMeasure[stepsInMeasure.length - 1].osmdTimestamp;
    const tsRange = lastTs - firstTs;

    let targetGlobalStep;
    if (tsRange < 0.0001) {
      // Measure chỉ có 1 bước duy nhất
      targetGlobalStep = stepsInMeasure[0].globalStepIndex;
    } else {
      const targetTs = firstTs + fraction * tsRange;
      // Tìm bước có timestamp gần nhất với vị trí audio
      let best = stepsInMeasure[0];
      for (const s of stepsInMeasure) {
        if (Math.abs(s.osmdTimestamp - targetTs) < Math.abs(best.osmdTimestamp - targetTs)) {
          best = s;
        }
      }
      targetGlobalStep = best.globalStepIndex;
    }

    // 5. Di chuyển cursor đến đúng bước
    if (targetGlobalStep < cursorStepRef.current) {
      osmd.cursor.reset();
      cursorStepRef.current = 0;
    }

    while (cursorStepRef.current < targetGlobalStep) {
      const iterator = osmd.cursor.iterator || osmd.cursor.Iterator;
      if (iterator && iterator.EndReached) break;
      try { osmd.cursor.next(); } catch { break; }
      cursorStepRef.current += 1;
    }

    osmd.cursor.show();
    slimOsmdCursor();
    lastCursorTargetRef.current = targetGlobalStep;

    if (forceScroll) {
      forceScrollToCursor();
    } else if (autoScroll) {
      scrollOnlyAfterCursorLeavesLine();
    }
  }

  function forceScrollToCursor() {
    const box = sheetBoxRef.current;
    const cursor = findOsmdCursorElement();
    if (!box || !cursor) return;

    const boxRect = box.getBoundingClientRect();
    const cursorRect = cursor.getBoundingClientRect();
    const centerY = cursorRect.top + cursorRect.height / 2;
    const centerX = cursorRect.left + cursorRect.width / 2;

    box.scrollTop += centerY - (boxRect.top + boxRect.height * 0.38);
    box.scrollLeft += centerX - (boxRect.left + boxRect.width * 0.30);
  }

  function scrollOnlyAfterCursorLeavesLine() {
    const now = performance.now();
    if (now - lastScrollAtRef.current < 80) return;

    const box = sheetBoxRef.current;
    const cursor = findOsmdCursorElement();
    if (!box || !cursor) {
      return;
    }

    const boxRect = box.getBoundingClientRect();
    const cursorRect = cursor.getBoundingClientRect();
    const centerY = cursorRect.top + cursorRect.height / 2;
    const centerX = cursorRect.left + cursorRect.width / 2;

    let moved = false;

    if (centerY > boxRect.bottom - 28) {
      const targetY = boxRect.top + boxRect.height * 0.38;
      box.scrollTop += centerY - targetY;
      moved = true;
    }

    if (centerY < boxRect.top + 20) {
      const targetY = boxRect.top + boxRect.height * 0.38;
      box.scrollTop = Math.max(0, box.scrollTop - (targetY - centerY));
      moved = true;
    }

    if (centerX > boxRect.right - 36) {
      box.scrollLeft += centerX - (boxRect.right - 36);
      moved = true;
    }

    if (centerX < boxRect.left + 24) {
      box.scrollLeft = Math.max(0, box.scrollLeft - ((boxRect.left + 24) - centerX));
      moved = true;
    }

    if (moved) {
      lastScrollAtRef.current = now;
    }
  }

  // --- AUDIO-SYNC & LATENCY COMPENSATION ENGINE ---
  useEffect(() => {
    let raf;

    const step = () => {
      let elapsed;
      
      // Lấy thời gian đồng hồ chuẩn từ mạch loa
      if (playing) {
        const audioCtx = audioRef.current?.ctx;
        if (audioCtx && audioCtx.state === "running") {
          elapsed = (audioCtx.currentTime - audioStartRef.current) * speed;
        } else {
          elapsed = (performance.now() / 1000 - startPerfRef.current) * speed;
        }
      } else {
        elapsed = pausedSecRef.current * speed;
      }

      // Wait Mode: dừng scheduler + tick update, chỉ giữ rAF sống
      if (practiceStepModeRef.current && !playing) {
        raf = requestAnimationFrame(step);
        return;
      }

      // Scheduler quạt nốt phát âm thanh
      if (!practiceStepModeRef.current) {
        const audioEngine = audioRef.current;
        const audioReady =
          !playing ||
          !audioOn ||
          audioEngine.sampleReadyForPlayback ||
          (audioEngine.samples && audioEngine.samples.size > 0) ||
          (audioEngine.proBuffers && audioEngine.proBuffers.size > 0) ||
          audioEngine.proMode;

        if (audioReady) {
          schedulerRef.current.schedule({
            elapsedSeconds: elapsed / speed, 
            speed,
            tempos: playbackAudioTimeline.tempos || tl.tempos,
            events: playbackAudioTimeline.onsetEvents || tl.onsetEvents,
            audioStartSeconds: audioStartRef.current,
            playing,
            audioOn
          });
        }
      }

      // Cursor bù trễ hình (Tránh chạy trước âm thanh)
      let visualElapsed = elapsed - (latency * speed);
      if (visualElapsed < 0) visualElapsed = 0;
      const visualTick = Math.min(secondsToTicks(visualElapsed, tl.tempos), tl.totalTicks);

      // Update tick và OSMD cursor (RAF chỉ đến đây khi không phải wait mode)
      setCurrentTick(visualTick);
      syncOsmdCursor(visualTick, false);

      const realAudioTick = secondsToTicks(elapsed, playbackAudioTimeline.tempos || tl.tempos);
      
      // CHỐT CHẶN BÓNG MA: Dừng cả bộ ngay sau nốt đánh cuối cùng của timeline audio đang chọn.
      const stopTick = audioLastValidTick > 0 ? audioLastValidTick + 480 : (playbackAudioTimeline.totalTicks || tl.totalTicks);
      
      if (playing && realAudioTick >= stopTick) {
        pausedSecRef.current = ticksToSeconds(stopTick, playbackAudioTimeline.tempos || tl.tempos) / speed;
        setPlaying(false);
        setLessonPreviewPlaybackId(null);
        audioRef.current.panic();
        addLog("END");
      }

      raf = requestAnimationFrame(step);
    };

    step();
    return () => cancelAnimationFrame(raf);
  }, [playing, tl, playbackAudioTimeline, speed, audioOn, autoScroll, practiceStepMode, latency, audioLastValidTick]);

  function seek(v) {
    const tick = Math.max(0, Math.min(Number(v), tl.totalTicks));
    const sec = ticksToSeconds(tick, tl.tempos) / speed;
    pausedSecRef.current = sec;
    startPerfRef.current = performance.now() / 1000 - sec;

    if (audioRef.current.ctx) audioStartRef.current = audioRef.current.ctx.currentTime - sec;

    schedulerRef.current.clear();
    audioRef.current.panic();
    setCurrentTick(tick);
    syncOsmdCursor(tick, true);
    if (autoPedal) updateAutoPedal(tick, tl, pedalEvents);
  }

  async function play() {
    if (practiceStepMode) stopPracticeStepMode();
    releaseAllVisualNotes("play");

    const ctx = audioRef.current.ensure();
    if (!ctx) return;

    setStatus("Đang chuẩn bị âm thanh...");
    addLog("AUDIO PRELOAD START");

    try {
      if (typeof audioRef.current.preloadForPlayback === "function") {
        await audioRef.current.preloadForPlayback();
      } else if (audioRef.current.samples.size === 0 && typeof audioRef.current.loadOne === "function") {
        await audioRef.current.loadOne(60);
      }
    } catch (e) {
      addLog(`PRELOAD CẢNH BÁO: ${e.message || e}`);
    }

    if (!audioRef.current.proMode && audioRef.current.samples.size < 6) {
      audioRef.current.loadSamples();
    } else if (audioRef.current.proMode && audioRef.current.proBuffers.size < 6) {
      audioRef.current.loadSamples();
    }

    let sec = pausedSecRef.current;
    if (secondsToTicks(sec * speed, tl.tempos) >= tl.totalTicks - 10) sec = 0;

    pausedSecRef.current = sec;
    startPerfRef.current = performance.now() / 1000 - sec;
    audioStartRef.current = ctx.currentTime - sec;

    schedulerRef.current.clear();
    setCurrentTick(secondsToTicks(sec * speed, tl.tempos));
    setPlaying(true);
    setStatus("Đang phát");
    addLog("PLAY AFTER AUDIO READY");
  }


  useEffect(() => {
    if (!composerAutoPlayRequest) return;
    if (!timeline.ok || !tl?.onsetEvents?.length) return;
    const timer = setTimeout(() => {
      play();
      setComposerAutoPlayRequest(null);
    }, 180);
    return () => clearTimeout(timer);
  }, [composerAutoPlayRequest, timeline.ok, tl]);
  function pause() {
    pausedSecRef.current = performance.now() / 1000 - startPerfRef.current;
    setPlaying(false);
    releaseAllVisualNotes("pause");
    addLog("PAUSE");
  }

  function stop() {
    setLessonPreviewPlaybackId(null);
    setPlaying(false);
    releaseAllVisualNotes("stop");
    seek(0);
    addLog("STOP");
  }

  async function testTone() {
    const ctx = audioRef.current.ensure();
    if (!ctx) return;

    try {
      if (typeof audioRef.current.preloadForPlayback === "function") {
        await audioRef.current.preloadForPlayback();
      }
    } catch {}

    audioRef.current.play({ pitch: 60, rest: false, velocity: 104 }, ctx.currentTime + 0.05, 1.0, true, true);
    addLog("TEST C4");
  }

  async function importCoachCustomPracticeFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const source = await loadScoreSource(file, { splitPoint: 60, profile: midiConversionProfile });
      const text = source.xml;
      if (!text) throw new Error("Không tạo được MusicXML từ file đã chọn");

      stop();
      practiceProRef.current?.stop?.();
      releaseAllVisualNotes("coach custom import");
      setPracticeStepMode(false);
      practiceStepModeRef.current = false;
      setPracticeModeSource("library-pending");
      setAudioOn(true);
      schedulerRef.current?.clear?.();
      audioRef.current?.panic?.();
      activePracticeRef.current = new Set();
      practiceHitRef.current = new Set();
      setPracticeHitSet([]);
      setPracticeNotes([]);
      setCurrentTick(0);
      pausedSecRef.current = 0;

      const baseItem = {
        id: `coach_${Date.now()}_${Math.random().toString(16).slice(2)}`,
        name: source.title || file.name,
        xml: text,
        xmlLength: text.length,
        savedAt: new Date().toISOString(),
        autoSaved: true,
        source: "coach-custom",
        originalName: source.originalName || file.name,
        midiStats: source.stats || null,
        midiConversionProfile: source.stats?.conversionProfile || midiConversionProfile,
        midiAutoFixPlan: source.stats?.autoFixPlan || null,
        midiImportReport: source.importReport || null,
        midiPracticeReport: source.practiceReport || null,
        midiPerformanceSummary: source.performanceTimeline ? {
          totalTicks: source.performanceTimeline.totalTicks,
          onsetCount: source.performanceTimeline.onsetEvents?.length || 0,
          noteCount: source.performanceTimeline.playbackNotes?.length || source.performanceTimeline.notes?.length || 0,
          tempoChanges: source.performanceTimeline.tempos?.length || 0,
          originalTiming: source.type === "midi"
        } : null,
        performanceModeAvailable: !!source.performanceTimeline,
        warnings: source.warnings || []
      };

      const storedItem = await storeScorePayload({
        ...baseItem,
        xml: text,
        performanceTimeline: source.performanceTimeline || null,
        performanceModeAvailable: !!source.performanceTimeline
      }, { forceIndexedDb: source.type === "midi" || text.length > 220000 });

      const next = [storedItem, ...scoreLibrary.filter((x) => x.name !== storedItem.name)].slice(0, 160);
      persistScoreLibrary(next);
      setOpenLetters((old) => ({ ...old, [libraryLetter(storedItem.name)]: true }));

      setFileName(`🎯 Coach: ${source.title || file.name}`);
      setXml(text);
      localStorage.setItem("piano:lastXml", text.length < 450000 ? text : "");
      localStorage.setItem("piano:lastFileName", `🎯 Coach: ${source.title || file.name}`);
      setLastMidiImportReport(source.importReport || null);
      setLastMidiPracticeReport(source.practiceReport || null);
      setCurrentPerformanceTimeline(source.performanceTimeline || null);
      setPlaybackAudioMode(source.performanceTimeline?.onsetEvents?.length ? "notation" : "notation");
      setPendingCoachCustomWait(true);
      setSaveStatus(`Coach đã nạp: ${source.title || file.name}. Đang mở Wait Mode để luyện bài yêu thích.`);
      addLog(`COACH CUSTOM IMPORT: ${file.name}${source.type === "midi" ? " → MIDI converted" : ""}`);
      if (source.importReport) addLog(`COACH CUSTOM MIDI REPORT: ${summarizeMidiImportReport(source.importReport)}`);
    } catch (err) {
      console.error(err);
      setSaveStatus(`Lỗi Coach import: ${err.message || err}`);
      addLog(`COACH CUSTOM IMPORT ERROR: ${err.message || err}`);
      alert("Không nạp được bản nhạc cho Coach. Hãy chọn XML/MusicXML/MXL/MIDI hợp lệ.");
    } finally {
      e.target.value = "";
    }
  }

  async function importLibraryJson(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      const result = await importScoreLibraryBackupObject(parsed, scoreLibrary);
      setScoreLibrary(result.items);
      setLibraryIntegrityStatus(`Đã nhập JSON: ${result.imported} bản${result.warnings?.length ? `, ${result.warnings.length} cảnh báo` : ""}`);
      setSaveStatus(`Đã nhập ${result.imported} bản từ JSON/backup`);
      addLog(`IMPORT JSON/BACKUP: ${result.imported} scores`);
      if (!result.imported) alert("File JSON không có bản nhạc hợp lệ.");
    } catch (err) {
      console.error(err);
      setSaveStatus(`Lỗi nhập JSON: ${err.message || err}`);
      setLibraryIntegrityStatus(`Lỗi nhập JSON: ${err.message || err}`);
      addLog(`IMPORT JSON ERROR: ${err.message || err}`);
      alert("Lỗi nhập thư viện JSON. Hãy kiểm tra định dạng file.");
    } finally {
      e.target.value = "";
    }
  }


  async function upload(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    let firstText = null;
    let firstName = null;
    const newItems = [];
    let midiConverted = 0;
    let firstMidiReport = null;
    let firstMidiPracticeReport = null;
    let firstPerformanceTimeline = null;

    for (const file of files) {
      try {
        const source = await loadScoreSource(file, { splitPoint: 60, profile: midiConversionProfile });
        const text = source.xml;
        if (!text) throw new Error("Không tạo được MusicXML từ file đã chọn");

        if (!firstText) {
          firstText = text;
          firstName = source.title || file.name;
        }

        const baseItem = {
          id: `${Date.now()}_${Math.random().toString(16).slice(2)}`,
          name: source.title || file.name,
          xml: text,
          xmlLength: text.length,
          savedAt: new Date().toISOString(),
          autoSaved: true,
          source: source.source || source.type || "local",
          originalName: source.originalName || file.name,
          midiStats: source.stats || null,
          midiConversionProfile: source.stats?.conversionProfile || midiConversionProfile,
          midiAutoFixPlan: source.stats?.autoFixPlan || null,
          midiImportReport: source.importReport || null,
          midiPracticeReport: source.practiceReport || null,
          midiPerformanceSummary: source.performanceTimeline ? {
            totalTicks: source.performanceTimeline.totalTicks,
            onsetCount: source.performanceTimeline.onsetEvents?.length || 0,
            noteCount: source.performanceTimeline.playbackNotes?.length || source.performanceTimeline.notes?.length || 0,
            tempoChanges: source.performanceTimeline.tempos?.length || 0,
            originalTiming: source.type === "midi"
          } : null,
          performanceModeAvailable: !!source.performanceTimeline,
          warnings: source.warnings || []
        };

        // Một nguồn lưu duy nhất qua ScoreLibraryEngine:
        // - XML nhỏ có thể nằm localStorage.
        // - MIDI / XML lớn / performance timeline luôn nằm IndexedDB.
        const storedItem = await storeScorePayload({
          ...baseItem,
          xml: text,
          performanceTimeline: source.performanceTimeline || null,
          performanceModeAvailable: !!source.performanceTimeline
        }, { forceIndexedDb: source.type === "midi" || text.length > 220000 });
        newItems.push(storedItem);

        if (source.type === "midi") {
          midiConverted += 1;
          if (!firstMidiReport && source.importReport) firstMidiReport = source.importReport;
          if (!firstMidiPracticeReport && source.practiceReport) firstMidiPracticeReport = source.practiceReport;
          if (!firstPerformanceTimeline && source.performanceTimeline) firstPerformanceTimeline = source.performanceTimeline;
          addLog(`MIDI IMPORT: ${file.name} → XML | profile ${source.stats?.profileLabel || source.stats?.conversionProfile || midiConversionProfile} | ${source.stats?.noteCount || 0} notes | ${source.stats?.measureCount || 0} measures | ${source.stats?.quantize || "auto"}`);
          if (source.importReport) addLog(`MIDI REPORT: ${summarizeMidiImportReport(source.importReport)}`);
        } else {
          addLog(`IMPORT QUEUE: ${file.name}`);
        }
      } catch (err) {
        addLog(`IMPORT ERROR ${file.name}: ${err.message || err}`);
      }
    }

    if (!newItems.length) {
      setSaveStatus("Không nhập được file nào. Hãy kiểm tra định dạng .xml/.musicxml/.mxl/.mid/.midi");
      e.target.value = "";
      return;
    }

    const names = new Set(newItems.map((x) => x.name));
    const next = [...newItems, ...scoreLibrary.filter((x) => !names.has(x.name))].slice(0, 160);
    persistScoreLibrary(next);

    stop();
    setPracticeModeSource("off");
    setFileName(firstName);
    setXml(firstText);
    localStorage.setItem("piano:lastXml", firstText.length < 450000 ? firstText : "");
    localStorage.setItem("piano:lastFileName", firstName);

    setLastMidiImportReport(firstMidiReport || null);
    setLastMidiPracticeReport(firstMidiPracticeReport || null);
    setCurrentPerformanceTimeline(firstPerformanceTimeline);
    setPlaybackAudioMode(firstPerformanceTimeline?.onsetEvents?.length ? "performance" : "notation");

    setOpenLetters((old) => {
      const copy = { ...old };
      for (const item of newItems) copy[libraryLetter(item.name)] = true;
      return copy;
    });
    setActiveSidebarTab("library");
    localStorage.setItem("piano:sidebarTab", "library");

    setSaveStatus(`Đã lưu ${newItems.length} bản vào Thư viện XML/MIDI${midiConverted ? `, đã chuyển ${midiConverted} MIDI → MusicXML` : ""}. Danh sách ở ngay bên dưới.`);
    addLog(`UPLOAD MULTI → AUTO SAVE ${newItems.length} FILES${midiConverted ? ` / MIDI ${midiConverted}` : ""}`);
    e.target.value = "";
  }


  function openComposerXml({ xml: composerXml, title = "Bản nhạc tự soạn" } = {}) {
    if (!composerXml) return;
    stop();
    practiceProRef.current?.stop?.();
    releaseAllVisualNotes("composer open");
    setPracticeStepMode(false);
    practiceStepModeRef.current = false;
    setPracticeModeSource("off");
    setCurrentPerformanceTimeline(null);
    setPlaybackAudioMode("notation");
    pausedSecRef.current = 0;
    setCurrentTick(0);
    setFileName(`✍️ Score Studio: ${title}`);
    setXml(composerXml);
    localStorage.setItem("piano:lastXml", composerXml.length < 450000 ? composerXml : "");
    localStorage.setItem("piano:lastFileName", `✍️ Score Studio: ${title}`);
    setSaveStatus("Đã mở bản soạn vào khuông nhạc chính. Có thể phát hoặc luyện ngay.");
    addLog(`COMPOSER OPEN: ${title}`);
  }

  function playComposerXml({ xml: composerXml, title = "Bản nhạc tự soạn" } = {}) {
    if (!composerXml) return;
    openComposerXml({ xml: composerXml, title });
    setComposerAutoPlayRequest({ title, createdAt: Date.now(), xmlLength: composerXml.length });
    setSaveStatus("Score Studio đang mở và sẽ phát ngay khi khuông/cursor/waterfall sẵn sàng.");
    addLog(`COMPOSER PLAY REQUEST: ${title}`);
  }

  async function saveComposerXmlToLibrary({ xml: composerXml, title = "Bản nhạc tự soạn", state = null } = {}) {
    if (!composerXml) return;
    const item = {
      id: `composer_${Date.now()}_${Math.random().toString(16).slice(2)}`,
      name: `${title || "Bản nhạc tự soạn"} [Score Studio]`,
      xml: composerXml,
      xmlLength: composerXml.length,
      savedAt: new Date().toISOString(),
      source: "composer-lite",
      originalName: `${title || "composer"}.musicxml`,
      composerState: state ? { version: state.version, title: state.title, tempo: state.tempo, timeSignature: state.timeSignature, measureCount: state.measures?.length || 0 } : null
    };
    const storedItem = await storeScorePayload(item, { forceIndexedDb: composerXml.length > 220000 });
    const next = [storedItem, ...scoreLibrary.filter((x) => x.name !== storedItem.name)].slice(0, 180);
    persistScoreLibrary(next);
    setOpenLetters((old) => ({ ...old, [libraryLetter(storedItem.name)]: true }));
    setSaveStatus(`Đã lưu Score Studio vào thư viện: ${storedItem.name}`);
    setLibraryIntegrityStatus("Composer Lite đã lưu bản nhạc vào ScoreLibraryEngine");
    addLog(`COMPOSER SAVE LIBRARY: ${storedItem.name}`);
  }



  function clearLessonPreviewTimers() {
    lessonPreviewTimersRef.current.forEach((timer) => clearTimeout(timer));
    lessonPreviewTimersRef.current = [];
  }

  async function prepareLessonPreviewAudio() {
    const ctx = audioRef.current?.ensure?.();
    if (!ctx) return null;
    try {
      if (ctx.state === "suspended") await ctx.resume();
    } catch {}
    try {
      if (typeof audioRef.current.preloadForPlayback === "function" && !audioRef.current.sampleReadyForPlayback) {
        await audioRef.current.preloadForPlayback();
      } else if (audioRef.current.samples?.size === 0 && typeof audioRef.current.loadOne === "function") {
        await audioRef.current.loadOne(60);
      }
    } catch (err) {
      addLog?.(`LESSON PREVIEW AUDIO PRELOAD WARNING: ${err?.message || err}`);
    }
    return ctx;
  }

  function playLessonPreviewChord(notes = [], duration = 0.85) {
    const ctx = audioRef.current?.ensure?.();
    if (!ctx) return;
    const safeNotes = uniqueSortedPitches(notes).slice(0, 10);
    if (!safeNotes.length) return;
    for (const midi of safeNotes) {
      if (typeof audioRef.current.playPracticeNote === "function") {
        audioRef.current.playPracticeNote(midi, 88, { duration });
      } else {
        audioRef.current.play({ pitch: midi, rest: false, velocity: 88, symbols: { lessonPreview: true } }, ctx.currentTime + 0.012, duration, true, true);
      }
    }
  }

  function stopLessonPreviewPlayback() {
    clearLessonPreviewTimers();
    setLessonPreviewPlaybackId(null);
    setPlaying(false);
    releaseAllVisualNotes("stop lesson preview");
    pausedSecRef.current = 0;
    setCurrentTick(0);
    requestAnimationFrame(() => syncOsmdCursor(0, true));
    setStatus("Đã dừng nghe thử bài học");
    addLog?.("LESSON PREVIEW STOP");
  }

  async function previewCourseLesson(lesson, options = {}) {
    if (!lesson?.exercise) {
      setStatus("Không có dữ liệu bài học để nghe thử.");
      return;
    }

    // Nếu đang nghe đúng bài này thì nút Nghe hoạt động như nút Dừng.
    if (lessonPreviewPlaybackId === lesson.id && playing) {
      stopLessonPreviewPlayback();
      return;
    }

    clearLessonPreviewTimers();
    practiceProRef.current?.stop?.();
    if (practiceStepModeRef.current) stopPracticeStepMode();
    releaseAllVisualNotes("start lesson preview");

    const sequence = expandLessonExerciseSequence(lesson.exercise)
      .map((step) => ({ ...step, notes: uniqueSortedPitches(step.notes || []) }))
      .filter((step) => step.notes.length);

    if (!sequence.length) {
      setStatus(`Không có nốt để nghe thử: ${lesson.title || lesson.id}`);
      addLog?.(`LESSON PREVIEW EMPTY: ${lesson.title || lesson.id}`);
      return;
    }

    const ctx = await prepareLessonPreviewAudio();
    if (!ctx) {
      setStatus("Không khởi tạo được âm thanh để nghe thử bài học.");
      return;
    }

    setActiveLessonId?.(lesson.id);
    setLessonPreviewPlaybackId(lesson.id);

    // Nghe thử không còn phát chord rời nữa.
    // Ta nạp MusicXML của bài vào pipeline chính để cursor OSMD + waterfall + audio cùng chạy theo timeline.
    loadCourseLessonScore(lesson, { previewOnly: true });
    setPlaybackAudioMode("notation");
    pausedSecRef.current = 0;
    setCurrentTick(0);
    syncOsmdCursor(0, true);
    setPendingAutoPlay(true);

    setStatus(`Đang phát nghe thử có cursor/waterfall: ${lesson.title || lesson.id}`);
    addLog?.(`LESSON PREVIEW TIMELINE PLAY: ${lesson.title || lesson.id} · ${sequence.length} bước`);
  }


  function unloadCourseLessonScore() {
    const next = typeof unloadCourseScore === "function"
      ? unloadCourseScore()
      : { active: false, source: null, lessonId: null, title: "", xml: "", message: "Đã thoát bài học" };

    setCourseScoreState?.(next);
    setSaveStatus?.("Đã thoát score bài học");
    addLog?.("COURSE SCORE UNLOAD");
  }

  function forceStageReflow(reason = "layout") {
    const run = () => {
      try { window.dispatchEvent(new Event("resize")); } catch {}
      try {
        document.documentElement.style.setProperty("--piano-shell-reflow", String(Date.now()));
        const main = document.querySelector(".workspace-main");
        if (main) void main.getBoundingClientRect();
      } catch {}
    };
    setShellLayoutVersion((v) => v + 1);
    run();
    window.requestAnimationFrame(() => {
      run();
      window.requestAnimationFrame(run);
    });
    [60, 160, 320, 650].forEach((ms) => window.setTimeout(run, ms));
    addLog?.(`SHELL v86 REFLOW: ${reason}`);
  }

  function resetSidebarScroll(reason = "tab") {
    const container = sidebarScrollRef.current;
    if (!container) return;

    for (const timer of sidebarResetTimerRef.current) {
      window.clearTimeout(timer);
    }
    sidebarResetTimerRef.current = [];

    const reset = () => {
      const el = sidebarScrollRef.current;
      const panel = sidebarPanelRef.current;
      if (el) {
        el.scrollTop = 0;
        if (typeof el.scrollTo === "function") el.scrollTo({ top: 0, left: 0, behavior: "auto" });
      }
      if (panel) {
        panel.scrollTop = 0;
        if (typeof panel.scrollTo === "function") panel.scrollTo({ top: 0, left: 0, behavior: "auto" });
      }
    };

    reset();
    window.requestAnimationFrame(() => {
      reset();
      window.requestAnimationFrame(reset);
    });
    [30, 90, 180].forEach((ms) => {
      const timer = window.setTimeout(reset, ms);
      sidebarResetTimerRef.current.push(timer);
    });
    if (reason !== "silent") addLog?.(`SIDEBAR v80 RESET TOP: ${reason}`);
  }

  function activateSidebarTab(id, options = {}) {
    if (!id || !SIDEBAR_TAB_IDS.has(id)) return;
    setSidebarCollapsed(false);
    localStorage.setItem("piano:sidebarCollapsed", "0");
    resetSidebarScroll(`open ${id}`);
    setActiveSidebarTab(id);
    setSidebarLastOpenedAt(Date.now());
    localStorage.setItem("piano:sidebarTab", id);
    forceStageReflow(`tab ${id}`);
    if (options.fromMode && options.mode) {
      addLog?.(`SIDEBAR v80 PRODUCT MODE -> ${id} / ${options.mode}`);
    }
  }

  function openSidebar() {
    setSidebarCollapsed(false);
    localStorage.setItem("piano:sidebarCollapsed", "0");
    window.requestAnimationFrame(() => resetSidebarScroll("open sidebar"));
    forceStageReflow("open sidebar");
  }

  function closeSidebar() {
    setSidebarCollapsed(true);
    localStorage.setItem("piano:sidebarCollapsed", "1");
    forceStageReflow("close sidebar");
  }

  function toggleSidebarCollapsed() {
    if (sidebarCollapsed) openSidebar();
    else closeSidebar();
  }

  async function armMobileAudio() {
    try {
      const engine = audioRef.current;
      if (engine?.ensureReady) await engine.ensureReady();
      else if (engine?.loadSamples) await engine.loadSamples();
      setMobileAudioArmed(true);
      setAudioOn(true);
      setStatus("Đã mở khóa âm thanh cho tablet/mobile");
      addLog?.("MOBILE AUDIO UNLOCK OK");
    } catch (err) {
      setStatus(`Chưa mở được audio mobile: ${err?.message || err}`);
      addLog?.(`MOBILE AUDIO UNLOCK FAIL: ${err?.message || err}`);
    }
  }

  function setMobilePerformanceMode(mode) {
    setMobilePerfMode(mode);
    localStorage.setItem("piano:mobilePerfMode", mode);
    addLog?.(`MOBILE PERF MODE: ${mode}`);
    forceStageReflow(`mobile perf ${mode}`);
  }

  function fitMobileKeyboardToCurrentNotes() {
    setMobileKeyboardStart(recommendedKeyboardStart([...combinedActivePitches, ...previewPitches], mobileKeyboardStart, mobileKeyboardSize));
  }

  function handleScoreStudioDragStart(e, item) {
    const payload = { ...item, droppedAt: Date.now() };
    window.__PIANO_SCORE_DRAG_TOOL__ = payload;
    try {
      e.dataTransfer.setData("application/x-score-studio-tool", JSON.stringify(payload));
      e.dataTransfer.setData("application/x-piano-palette", JSON.stringify(payload));
      e.dataTransfer.setData("application/json", JSON.stringify(payload));
      e.dataTransfer.setData("text/plain", item.label || item.value || item.type);
      e.dataTransfer.effectAllowed = "copy";
    } catch {}
    setScoreStudioDropStatus(`Đang kéo: ${item.label}`);
  }

  function handleScoreStudioDrop(e) {
    e.preventDefault();
    let item = null;
    try {
      const raw = e.dataTransfer.getData("application/x-score-studio-tool");
      if (raw) item = JSON.parse(raw);
    } catch {}
    if (!item) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(e.clientX - rect.left);
    const y = Math.round(e.clientY - rect.top);
    const payload = { ...item, id: `${item.type}-${item.value}-${Date.now()}`, x, y };
    setComposerPaletteDrop(payload);
    setScoreStudioDropStatus(`Đã thả ${item.label} vào khuông · x:${x}, y:${y}`);
    addLog?.(`SCORE STUDIO PALETTE DROP v83: ${item.type}/${item.value} @ ${x},${y}`);
  }

  useLayoutEffect(() => {
    if (sidebarCollapsed) return;
    resetSidebarScroll(`layout ${activeSidebarTab}`);
    const node = sidebarPanelRef.current;
    if (!node) return undefined;
    node.classList.add("v80-section-focus");
    const timer = window.setTimeout(() => node.classList.remove("v80-section-focus"), 420);
    return () => window.clearTimeout(timer);
  }, [activeSidebarTab, sidebarLastOpenedAt, sidebarCollapsed]);

  useLayoutEffect(() => {
    forceStageReflow(`workspace ${activeSidebarTab} / collapsed ${sidebarCollapsed}`);
  }, [sidebarCollapsed, activeSidebarTab]);

  useEffect(() => {
    const onBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setPwaInstallPrompt(event);
      setPwaInstallStatus("Sẵn sàng cài ra màn hình chính");
    };
    const onAppInstalled = () => {
      setPwaInstallPrompt(null);
      setPwaInstallStatus("Đã cài Piano Engine như app riêng");
      addLog?.("PWA INSTALLED v89");
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  async function installPwaApp() {
    if (!pwaInstallPrompt) {
      setPwaInstallStatus("Trình duyệt chưa bật nút cài tự động. Trên Chrome/Edge: mở menu ⋮ rồi chọn Install app / Add to Home screen.");
      return;
    }
    try {
      pwaInstallPrompt.prompt();
      const choice = await pwaInstallPrompt.userChoice;
      setPwaInstallStatus(choice?.outcome === "accepted" ? "Đang cài app..." : "Bạn đã hủy cài app");
      setPwaInstallPrompt(null);
    } catch (err) {
      setPwaInstallStatus(`Không mở được hộp cài app: ${err?.message || err}`);
    }
  }

  useEffect(() => () => {
    for (const timer of sidebarResetTimerRef.current) window.clearTimeout(timer);
  }, []);

  // v40: Combined active pitches đã được tính trong VisualActiveNoteEngine.
  // Không cộng practice target notes khi đang phát bài học, tránh phím xanh bị kẹt.
  const combinedActivePitches = activePitches;

  useEffect(() => {
    if (!isTouchPracticeLayout) return;
    if (!combinedActivePitches.length && !previewPitches.length) return;
    setMobileKeyboardStart((current) => recommendedKeyboardStart([...combinedActivePitches, ...previewPitches], current, mobileKeyboardSize));
  }, [isTouchPracticeLayout, mobileKeyboardSize, currentMeasure, practiceStepIndex, combinedActivePitches.join(","), previewPitches.join(",")]);

  useLayoutEffect(() => {
    if (!isTouchPracticeLayout) return;
    forceStageReflow(`mobile viewport ${viewport.width}x${viewport.height} ${viewport.orientation}`);
  }, [isTouchPracticeLayout, viewport.width, viewport.height, viewport.orientation]);

  // v81 Workspace Router: chỉ Score Studio được tách thành workspace lớn.
  // Các workspace luyện tập vẫn giữ nguyên khuông nhạc + cursor + waterfall + 88 phím đàn.
  const activeWorkspace = activeSidebarTab === "composer" ? "composer" : "practice";

  return (
    <div className={`app shell-app v86-workspace-router v88-mobile-practice workspace-${activeWorkspace} ${sidebarCollapsed ? "sidebar-hidden" : ""} ${isTouchPracticeLayout ? "touch-practice-layout" : ""} ${viewport.isPhone ? "phone-practice-layout" : ""} ${viewport.isTablet ? "tablet-practice-layout" : ""} orientation-${viewport.orientation} mobile-perf-${mobilePerfMode}`}>
      {sidebarCollapsed && (
        <button type="button" className="sidebar-floating-open-v86" onClick={openSidebar} title="Mở menu chính">☰ Menu</button>
      )}
      {!sidebarCollapsed && (
      <aside
        ref={sidebarScrollRef}
        data-active-sidebar-tab={activeSidebarTab}
        className="sidebar sidebar-v86-clean"
      >
        <div className="sidebar-title">
          <h2>Piano Engine</h2>
          <span>{SIDEBAR_TAB_LABELS[activeSidebarTab] || "Workspace"}</span>
          <button type="button" className="sidebar-collapse-toggle" onClick={toggleSidebarCollapsed} title={sidebarCollapsed ? "Mở menu" : "Thu gọn menu"}>
            {sidebarCollapsed ? "☰" : "×"}
          </button>
        </div>

        <div className="sidebar-tabbar" role="tablist" aria-label="Sidebar sections">
          {SIDEBAR_TABS.map(({ id, label, short }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={activeSidebarTab === id}
              className={activeSidebarTab === id ? "active" : ""}
              data-short={short || label.slice(0, 2)}
              title={label}
              onClick={() => activateSidebarTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <input ref={libraryImportRef} hidden type="file" accept=".json,application/json" onChange={importLibraryJson} />
        <input ref={libraryBackupImportRef} hidden type="file" accept=".json,application/json" onChange={importScoreLibraryBackupFile} />
        <input ref={fileRef} hidden type="file" accept=".xml,.musicxml,.mxl,.mid,.midi,audio/midi,audio/x-midi" multiple onChange={upload} />
        <input ref={coachImportRef} hidden type="file" accept=".xml,.musicxml,.mxl,.mid,.midi,audio/midi,audio/x-midi" onChange={importCoachCustomPracticeFile} />

        <div ref={sidebarPanelRef} className="sidebar-active-panel" key={activeSidebarTab}>
          {activeSidebarTab === "library" && (
            <section className="side-section library-panel sidebar-page">
              <div className="library-header-row">
                <b>Thư viện XML/MIDI</b>
                <div className="library-actions">
                  <button className="premium-important-btn" onClick={() => fileRef.current?.click()}>Nhập XML/MIDI</button>
                  <button onClick={exportScoreLibraryJson}>Xuất metadata</button>
                  <button onClick={exportScoreLibraryBackup}>Xuất backup đủ</button>
                  <button onClick={repairLibraryNow}>Kiểm tra thư viện</button>
                </div>
              </div>

              <div className="current-score-card">
                <div className="current-score-title"><b>Bản nhạc đang mở</b><span>{fileName}</span></div>
                <div className="current-score-status">{saveStatus}</div>
                <div className="library-current-actions">
                  <button className="play" onClick={playing ? pause : play}>{playing ? "Tạm dừng" : "Phát file đang mở"}</button>
                  <button onClick={stop}>Dừng</button>
                  <button onClick={downloadCurrentXml}>Tải XML đang mở</button>
                </div>
                {hasPerformanceTimeline && (
                  <div className="playback-source-toggle">
                    <b>Âm thanh / Waterfall:</b>
                    <button className={playbackAudioMode === "performance" ? "active-btn" : ""} onClick={() => { schedulerRef.current?.clear?.(); setPlaybackAudioMode("performance"); addLog("AUDIO MODE: MIDI gốc"); }}>MIDI gốc</button>
                    <button className={playbackAudioMode === "notation" ? "active-btn" : ""} onClick={() => { schedulerRef.current?.clear?.(); setPlaybackAudioMode("notation"); addLog("AUDIO MODE: XML sạch"); }}>XML sạch</button>
                  </div>
                )}
              </div>

              <div className="library-integrity-status">{libraryIntegrityStatus}</div>
              <div className="library-quick">
                <button onClick={() => setOpenLetters(Object.fromEntries(groupedLibrary.map((g) => [g.letter, true])))}>Mở tất cả</button>
                <button onClick={() => setOpenLetters({})}>Thu gọn</button>
              </div>

              {scoreLibrary.length ? (
                <div className="library-scroll">
                  {groupedLibrary.map((group) => (
                    <div className="library-group" key={group.letter}>
                      <button className="library-letter" onClick={() => toggleLetter(group.letter)}>
                        <span>{openLetters[group.letter] ? "▾" : "▸"} {group.letter}</span>
                        <em>{group.items.length}</em>
                      </button>
                      {openLetters[group.letter] && group.items.map((item) => (
                        <div className="library-row library-score-card-v90" key={item.id}>
                          <button className="library-title library-score-title-v90" title={item.name} onClick={() => loadLibraryScore(item.id)}>
                            <span className="library-score-icon-v90">𝄞</span>
                            <span className="library-score-main-v90">
                              <b>{item.name}</b>
                              <small>{libraryScoreMeta(item)}</small>
                            </span>
                          </button>
                          <div className="library-score-badges-v90">
                            <span>{librarySourceBadge(item)}</span>
                            <span>{formatLibraryDate(item.savedAt)}</span>
                          </div>
                          <div className="library-score-actions-v90">
                            <button className="icon-btn play" title="Nạp và phát" onClick={() => loadLibraryScore(item.id, { autoPlay: true })}>▶ Phát</button>
                            <button className="icon-btn" title="Nạp" onClick={() => loadLibraryScore(item.id)}>Mở</button>
                            <button className="icon-btn" title="Tải về" onClick={() => downloadLibraryScore(item)}>Tải</button>
                            <button className="icon-btn danger-icon" title="Xóa" onClick={() => deleteLibraryScore(item.id)}>Xóa</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="empty-library">Chưa có bản nhạc trong thư viện. Bấm “Nhập XML/MIDI” ở ngay phía trên để thêm file.</div>
              )}
            </section>
          )}

          {activeSidebarTab === "import" && (
            <section className="side-section import-panel sidebar-page">
              <div className="library-header-row">
                <b>Nhập / sao lưu dữ liệu</b>
                <div className="library-actions">
                  <button className="premium-important-btn" onClick={() => fileRef.current?.click()}>Nhập XML/MIDI</button>
                  <button onClick={() => libraryImportRef.current?.click()}>Nhập JSON</button>
                  <button onClick={exportScoreLibraryJson}>Xuất metadata</button>
                  <button onClick={exportScoreLibraryBackup}>Xuất backup đủ</button>
                  <button onClick={() => libraryBackupImportRef.current?.click()}>Nhập backup đủ</button>
                  <button onClick={repairLibraryNow}>Kiểm tra thư viện</button>
                </div>
              </div>
              <div className="library-storage-note">
                Library Engine: XML/MusicXML/MXL/MIDI nhập ở đây đi qua một kho thư viện duy nhất. Metadata nằm trong localStorage; XML lớn, MIDI-converted và performanceTimeline nằm trong IndexedDB.
              </div>
              <div className="midi-conversion-control">
                <label>
                  <b>Chế độ chuyển MIDI</b>
                  <select
                    value={midiConversionProfile}
                    onChange={(e) => {
                      const value = e.target.value;
                      setMidiConversionProfile(value);
                      localStorage.setItem("piano:midiConversionProfile", value);
                      addLog(`MIDI CONVERSION PROFILE: ${MIDI_CONVERSION_PROFILES[value]?.label || value}`);
                    }}
                  >
                    {MIDI_CONVERSION_PROFILE_ORDER.map((id) => (
                      <option key={id} value={id}>{MIDI_CONVERSION_PROFILES[id]?.label || id}</option>
                    ))}
                  </select>
                </label>
                <span>{MIDI_CONVERSION_PROFILES[midiConversionProfile]?.description || "Tự động chọn cấu hình chuyển MIDI."}</span>
              </div>
              <div className="online-scan-box">
                <b>Quét bản nhạc online</b>
                <input placeholder="Từ khóa: beginner piano, beethoven..." value={onlineScanQuery} onChange={(e) => setOnlineScanQuery(e.target.value)} />
                <button onClick={scanOnlineXmlAuto} disabled={onlineScanning}>{onlineScanning ? "Đang quét..." : "🌐 Quét bản nhạc online"}</button>
                <div className="mini-status online-scan-status">{onlineScanStatus || "Chỉ lọc bản PIANO, lưu IndexedDB để chứa nhiều hơn localStorage."}</div>
              </div>
            </section>
          )}

          {activeSidebarTab === "midi" && (
            <section className="side-section midi-panel sidebar-page">
              <b>MIDI Debug / Diagnostics</b>
              <div className="library-integrity-status">{libraryIntegrityStatus}</div>
              {lastMidiImportReport && (
                <details className="midi-import-debug" open>
                  <summary>MIDI Import Debug — {lastMidiImportReport.quality === "pass" ? "PASS" : "CẦN KIỂM TRA"}</summary>
                  <div className="midi-debug-grid">
                    <span>PPQ</span><b>{lastMidiImportReport.ppq} → {lastMidiImportReport.internalPpq}</b>
                    <span>Tempo</span><b>{lastMidiImportReport.tempoBpm} BPM / {lastMidiImportReport.tempoChanges} change</b>
                    <span>Nhịp</span><b>{lastMidiImportReport.timeSignature}</b>
                    <span>Note MIDI</span><b>{lastMidiImportReport.rawNoteCount}</b>
                    <span>Tay phải / trái</span><b>{lastMidiImportReport.rightHandRaw} / {lastMidiImportReport.leftHandRaw}</b>
                    <span>Profile</span><b>{lastMidiImportReport.profileLabel || lastMidiImportReport.conversionProfile || "auto"}</b>
                    <span>Quantize</span><b>{lastMidiImportReport.quantize}</b>
                  </div>
                  {lastMidiImportReport.warnings?.length ? <div className="midi-debug-warnings">{lastMidiImportReport.warnings.join(" · ")}</div> : <div className="midi-debug-pass">Không phát hiện lỗi timing/voice/rest lớn.</div>}
                  <button onClick={() => downloadTextFile(`midi-import-report-${Date.now()}.json`, JSON.stringify(lastMidiImportReport, null, 2))}>Tải MIDI report</button>
                </details>
              )}
              {livePracticeImportReport && (
                <details className="midi-import-debug" open>
                  <summary>Practice/Wait Mode Check — {livePracticeImportReport.quality === "pass" ? "PASS" : "CẦN KIỂM TRA"}</summary>
                  <div className="midi-debug-grid">
                    <span>Practice step</span><b>{livePracticeImportReport.notationStepCount}</b>
                    <span>Step MIDI gốc</span><b>{livePracticeImportReport.performanceStepCount}</b>
                    <span>Chord lớn nhất</span><b>{livePracticeImportReport.maxChordSize} nốt</b>
                    <span>Timeline luyện tập</span><b>XML sạch</b>
                  </div>
                  {livePracticeImportReport.warnings?.length ? <div className="midi-debug-warnings">{livePracticeImportReport.warnings.join(" · ")}</div> : <div className="midi-debug-pass">Wait Mode an toàn.</div>}
                  <button onClick={() => downloadTextFile(`midi-practice-report-${Date.now()}.json`, JSON.stringify(livePracticeImportReport, null, 2))}>Tải practice report</button>
                </details>
              )}
              <PracticeDiagnosticsPanel onLog={(msg) => addLog?.(msg)} />
            </section>
          )}

          {activeSidebarTab === "academy" && (
            <section className="side-section academy-panel sidebar-page">
              <VietnameseSongbookPanel
                compact={true}
                onSelectLesson={(lesson) => setActiveLessonId?.(lesson.id)}
                onPreviewLesson={(lesson) => previewCourseLesson(lesson)}
                onImportCustomScore={() => coachImportRef.current?.click()}
                previewingLessonId={lessonPreviewPlaybackId}
                previewPlaying={playing}
                onStartLesson={(lesson) => {
                  setActiveLessonId?.(lesson.id);
                  if (typeof loadCourseLessonScore === "function") loadCourseLessonScore(lesson, { autoWait: true });
                }}
              />
              <CoursePracticeEngine
                activeLessonId={activeLessonId}
                setActiveLessonId={setActiveLessonId}
                lessonDoneMap={lessonDoneMap}
                toggleLessonDone={toggleLessonDone}
                inputPitches={practiceNotes}
                onPlayNote={playPracticeKey}
                onPreviewLesson={(lesson) => previewCourseLesson(lesson)}
                onImportCustomScore={() => coachImportRef.current?.click()}
                previewingLessonId={lessonPreviewPlaybackId}
                previewPlaying={playing}
                onLoadLessonScore={loadCourseLessonScore}
                currentScoreTitle={fileName}
                onStartWaitMode={() => startPracticeStepMode("course")}
                onStopWaitMode={stopPracticeStepMode}
                onFinishCourseVisual={finishCourseLessonVisual}
                onRunningChange={(isRunning) => { courseEngineActiveRef.current = isRunning; }}
                compact={true}
                autoWaitMode={true}
              />
            </section>
          )}

          {activeSidebarTab === "coach" && (
            <section className="side-section coach-pro-section sidebar-page">
              <PanelErrorBoundary title="Course Coach Pro" onLog={addLog}>
                <Phase12CourseCoachPanel
                  course={PIANO_COURSE}
                  activeLessonId={activeLessonId}
                  lastReport={lastPracticeProReport || lastPracticeReport}
                  onSelectLesson={(lesson) => setActiveLessonId?.(lesson.id)}
                  onStartLesson={(lesson) => { setActiveLessonId?.(lesson.id); if (typeof loadCourseLessonScore === "function") loadCourseLessonScore(lesson, { autoWait: true }); }}
                  onLoadLessonScore={(lesson) => { if (typeof loadCourseLessonScore === "function") loadCourseLessonScore(lesson); }}
                  onPreviewLesson={(lesson) => previewCourseLesson(lesson)}
                  onImportCustomScore={() => coachImportRef.current?.click()}
                  customScoreTitle={fileName}
                  customScoreReady={Boolean(xml && String(fileName || "").startsWith("🎯 Coach:"))}
                  customScorePlaying={Boolean(playing && String(fileName || "").startsWith("🎯 Coach:"))}
                  onPlayCustomScore={() => play()}
                  onStopCustomScore={() => stop()}
                  onStartCustomPractice={() => startPracticeStepMode("library")}
                  previewingLessonId={lessonPreviewPlaybackId}
                  previewPlaying={playing}
                  onLog={(msg) => addLog?.(msg)}
                />
                <Phase15CourseScoreLoaderPanel
                  course={PIANO_COURSE}
                  activeLessonId={activeLessonId}
                  onSelectLesson={(lesson) => setActiveLessonId?.(lesson.id)}
                  onLoadScore={({ lesson }) => loadCourseLessonScore(lesson)}
                  onUnloadScore={() => unloadCourseLessonScore()}
                  onStartPractice={(lesson) => { loadCourseLessonScore(lesson); setTimeout(() => practiceProRef.current?.start?.("both"), 80); }}
                  onPreviewLesson={(lesson) => previewCourseLesson(lesson)}
                  onImportCustomScore={() => coachImportRef.current?.click()}
                  customScoreTitle={fileName}
                  customScoreReady={Boolean(xml && String(fileName || "").startsWith("🎯 Coach:"))}
                  customScorePlaying={Boolean(playing && String(fileName || "").startsWith("🎯 Coach:"))}
                  onPlayCustomScore={() => play()}
                  onStopCustomScore={() => stop()}
                  onStartCustomPractice={() => startPracticeStepMode("library")}
                  previewingLessonId={lessonPreviewPlaybackId}
                  previewPlaying={playing}
                  onLog={(msg) => addLog?.(msg)}
                />
                <Phase13CourseLessonListPro
                  course={PIANO_COURSE}
                  activeLessonId={activeLessonId}
                  onSelectLesson={(lesson) => setActiveLessonId?.(lesson.id)}
                  onStartLesson={(lesson) => { setActiveLessonId?.(lesson.id); if (typeof loadCourseLessonScore === "function") loadCourseLessonScore(lesson, { autoWait: true }); }}
                  onPreviewLesson={(lesson) => previewCourseLesson(lesson)}
                  onImportCustomScore={() => coachImportRef.current?.click()}
                  previewingLessonId={lessonPreviewPlaybackId}
                  previewPlaying={playing}
                />
              </PanelErrorBoundary>
            </section>
          )}

          {activeSidebarTab === "practice" && (
            <section className="side-section practice-panel sidebar-page">
              <b>Luyện tập</b>
              <div className="practice-score-sticky-card">
                <div className="practice-score-title"><b>Đánh giá / Chấm điểm nhanh</b><span>{practiceStepMode ? "Đang luyện" : "Chưa bật Wait Mode"}</span></div>
                <div className="practice-score-grid">
                  <span>Score hiện tại</span><b>{currentPracticeAccuracy()}%</b>
                  <span>Đúng / Sai</span><b>✅ {practiceStats.correct} / ❌ {practiceStats.wrong}</b>
                  <span>Streak</span><b>{practiceStats.streak} · best {practiceStats.bestStreak}</b>
                  <span>Report gần nhất</span><b>{lastPracticeReport ? `${lastPracticeReport.score ?? lastPracticeReport.accuracy ?? 0}%` : "chưa có"}</b>
                </div>
                <div className="practice-score-actions">
                  <button className="course-start-btn" onClick={() => practiceStepMode ? stopPracticeStepMode() : startPracticeStepMode("library")}>{practiceStepMode ? "Tắt Wait Mode" : "Bật Wait Mode"}</button>
                  <button onClick={exportPracticeReport} disabled={!practiceEvents.length && !practiceEventsAccRef.current.length}>Tải report</button>
                </div>
              </div>

              <div className="mini-status"><b>Practice Pro</b> — luyện tay phải / tay trái / hai tay, loop ô nhịp, tự chấm điểm.</div>
              <Phase10PracticeProPanel
                ref={practiceProRef}
                source="library"
                events={tl.onsetEvents}
                playbackMeasures={tl.playbackMeasures}
                currentMeasure={currentMeasure}
                onSeekTick={(tick) => seek(tick)}
                onStartWaitMode={({ handMode }) => { if (!practiceStepMode) startPracticeStepMode(); addLog?.(`PRACTICE PRO START: ${handMode}`); }}
                onStopWaitMode={() => { if (practiceStepMode) stopPracticeStepMode(); }}
                onPlayPracticeNote={(midi) => playPracticeKey?.(midi)}
                onFinished={(report) => { setLastPracticeProReport(report); addLog?.(`PRACTICE PRO FINISH: ${report.accuracy}%`); }}
                addLog={addLog}
              />

              <button onClick={checkMidiEnvironment}>Kiểm tra môi trường MIDI</button>
              <button onClick={connectMidiInput}>Kết nối MIDI / Bluetooth MIDI</button>
              <button onClick={disconnectMidiInput}>Ngắt MIDI</button>

              <div className="loop-practice-box">
                <b>Loop Measure / Luyện từng đoạn</b>
                <label className="inline-check"><input type="checkbox" checked={loopPracticeEnabled} onChange={(e) => { const checked = e.target.checked; setLoopPracticeEnabled(checked); loopEnabledRef.current = checked; setLoopStatus(checked ? `Loop bật: ô ${loopRange.startMeasure}–${loopRange.endMeasure}` : "Loop Measure đã tắt"); }} />Bật loop ô nhịp</label>
                <div className="loop-grid">
                  <label>Ô bắt đầu<select value={loopStartMeasure || loopMeasureOptions[0]?.value || ""} onChange={(e) => setLoopStartMeasure(e.target.value)}>{loopMeasureOptions.map((m) => <option key={`start-${m.value}`} value={m.value}>{m.label}</option>)}</select></label>
                  <label>Ô kết thúc<select value={loopEndMeasure || loopMeasureOptions[loopMeasureOptions.length - 1]?.value || ""} onChange={(e) => setLoopEndMeasure(e.target.value)}>{loopMeasureOptions.map((m) => <option key={`end-${m.value}`} value={m.value}>{m.label}</option>)}</select></label>
                  <label>Tay luyện<select value={loopHandMode} onChange={(e) => { setLoopHandMode(e.target.value); loopHandModeRef.current = e.target.value; }}><option value="both">Hai tay</option><option value="right">Tay phải</option><option value="left">Tay trái</option></select></label>
                  <label className="inline-check loop-auto-tempo"><input type="checkbox" checked={loopAutoTempo} onChange={(e) => setLoopAutoTempo(e.target.checked)} />Tự tăng/giảm tempo</label>
                </div>
                <div className="mini-status">Loop: {loopPracticeEnabled ? `ô ${loopRange.startMeasure}–${loopRange.endMeasure} · ${activeLoopReport.playableStepCount} bước · ${loopHandMode === "right" ? "tay phải" : loopHandMode === "left" ? "tay trái" : "hai tay"}` : "TẮT"}</div>
                <div className="mini-status">Vòng: {loopRoundCount} | Đúng liên tiếp: {loopCorrectRounds} | Lỗi vòng này: {loopWrongInRound}</div>
                <div className="mini-status">{loopStatus}</div>
                {activeLoopReport.warnings?.length ? <div className="midi-debug-warnings">{activeLoopReport.warnings.join(" · ")}</div> : null}
              </div>

              <button className={practiceStepMode ? "active-btn big-practice-btn" : "big-practice-btn"} onClick={() => practiceStepMode ? stopPracticeStepMode() : startPracticeStepMode("library")}>{practiceStepMode ? "🛑 Tắt Practice Engine v2" : "🎹 Bật Practice Engine v2"}</button>
              <button onClick={startMicListening}>Nghe piano cơ bằng micro</button>
              <button onClick={stopMicListening}>Tắt micro</button>
              <div className="practice-tools" style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
                <button onClick={practicePrevious} disabled={!practiceStepMode || practiceStepIndex <= 0}>◀</button>
                <button onClick={resetPracticeToStart} disabled={!practiceStepMode}>Reset</button>
                <button onClick={practiceNext} disabled={!practiceStepMode || practiceStepIndex >= tl.onsetEvents.length - 1}>▶</button>
              </div>
              <div className="mini-status">Practice: {practiceStepMode ? `${practiceModeSource === "course" ? "Course" : "XML"} ${practiceStepIndex + 1}/${tl.onsetEvents.length}` : "TẮT"}</div>
              <div className="mini-status">Score: ✅ {practiceStats.correct} / ❌ {practiceStats.wrong} / 🎯 {currentPracticeAccuracy()}%</div>
              <div className="mini-status">Streak: {practiceStats.streak} | Best: {practiceStats.bestStreak}</div>
              <div className="mini-status">{practiceFeedback}</div>
              <button onClick={exportPracticeReport} disabled={!practiceEvents.length && !practiceEventsAccRef.current.length}>Xuất Practice Report JSON</button>
              <PracticeReportPanel report={lastPracticeReport} history={practiceReportHistory} onExport={exportPracticeReport} onClearHistory={clearPracticeHistoryV20} />
              <div className="mini-status">{midiStatus}</div>
              <div className="mini-status">{micStatus}</div>
              <div className="mini-status">Input: {practiceNotes.length ? practiceNotes.map(midiName).join(", ") : "—"}</div>
              <div className="mini-status">Cần đánh: {practiceStepMode && expectedPracticePitches.length ? expectedPracticePitches.map(midiName).join(" + ") : "—"}</div>
              <div className="mini-status">Đã đúng: {practiceHitSet.length ? practiceHitSet.map(midiName).join(" + ") : "—"}</div>
            </section>
          )}

          {activeSidebarTab === "composer" && (
            <section className="side-section composer-workspace-sidecard sidebar-page">
              <b>Score Studio</b>
              <div className="mini-status">Workspace soạn nhạc mở ở vùng chính, menu vẫn nằm bên trái để không mất điều hướng.</div>
              <div className="mini-status">Bố cục tham chiếu MuseScore: top toolbar, palette trái, score/canvas ở giữa, inspector phải.</div>
              <button type="button" className="premium-important-btn" onClick={() => activateSidebarTab("practice")}>Quay lại luyện tập</button>
              <button type="button" onClick={() => activateSidebarTab("library")}>Mở thư viện</button>
            </section>
          )}

          {activeSidebarTab === "qa" && (
            <section className="side-section qa-section sidebar-page">
              <PanelErrorBoundary title="QA Center" onLog={addLog}>
                <DiagnosticsPanel
                  context={{ xml, fileName, tl, timeline, scoreLibrary, status, sampleStatus, cursorStatus, midiStatus, lastMidiImportReport, lastPracticeReport, practiceStepMode, practiceModeSource, practiceStepIndex, expectedPracticePitches, practiceHitSet, practiceStats, log }}
                  onLog={(msg) => addLog?.(msg)}
                />
              </PanelErrorBoundary>
            </section>
          )}

          {activeSidebarTab === "ai" && (
            <section className="side-section ai-coach-section sidebar-page">
              <PanelErrorBoundary title="AI Practice Coach" onLog={addLog}>
                <AiPracticeCoachPanel
                  report={lastPracticeReport || lastPracticeProReport}
                  timeline={tl}
                  currentLesson={PIANO_COURSE.flatMap?.((lv) => lv.lessons || [])?.find?.((l) => l.id === activeLessonId)}
                  onStartPractice={() => practiceStepMode ? null : startPracticeStepMode("library")}
                  onEnableLoop={(loop) => { setLoopPracticeEnabled(true); loopEnabledRef.current = true; setLoopStartMeasure(String(loop.startMeasure)); setLoopEndMeasure(String(loop.endMeasure)); setLoopStatus(`AI Coach đề xuất loop ô ${loop.startMeasure}–${loop.endMeasure}`); }}
                  onLog={(msg) => addLog?.(msg)}
                />
              </PanelErrorBoundary>
            </section>
          )}

          {activeSidebarTab === "settings" && (
            <section className="side-section settings-panel sidebar-page">
              <b>Điều khiển</b>
              <button className="premium-important-btn" onClick={installPwaApp}>📲 Cài như app</button>
              <span className="pwa-install-status-v89">{pwaInstallStatus}</span>
              <button className="play" onClick={playing ? pause : play}>{playing ? "Tạm dừng" : "Phát"}</button>
              <button onClick={stop}>Dừng</button>
              <button onClick={testTone}>Thử âm C4</button>
              <button onClick={() => audioRef.current.loadSamples()}>Tải sample piano</button>
              <button className={sustain ? "active-btn" : ""} onClick={() => { setAutoPedal(false); applySustain(!pedalStateRef.current, "UI toggle"); }}>🎹 Sustain {sustain ? "BẬT" : "TẮT"}</button>
              <button className={autoPedal ? "active-btn" : ""} onClick={() => { const next = !autoPedal; setAutoPedal(next); if (!next) applySustain(false, "auto off"); else addLog(`AUTO PEDAL XML ON: ${pedalEvents.length} events`); }}>Pedal XML {autoPedal ? "BẬT" : "TẮT"} ({pedalEvents.length})</button>
              <button className="danger" onClick={() => { applySustain(false, "panic"); audioRef.current.panic(); }}>Ngắt âm</button>
              <b>Thông số phát</b>
              <label>Tick {currentTick}/{tl.totalTicks}<input type="range" min="0" max={tl.totalTicks || 1} value={Math.min(currentTick, tl.totalTicks)} onChange={(e) => seek(e.target.value)} /></label>
              <label>Âm lượng {Math.round(volume * 100)}%<input type="range" min="0" max="1" step="0.01" value={volume} onChange={(e) => setVolume(Number(e.target.value))} /></label>
              <label>Tốc độ {speed}x<input type="range" min="0.25" max="1.5" step="0.05" value={speed} onChange={(e) => { setSpeed(Number(e.target.value)); schedulerRef.current.clear(); }} /></label>
              <label>Zoom {Math.round(zoom * 100)}%<input type="range" min="0.45" max="1.35" step="0.05" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} /></label>
              <label style={{ color: "#00e5ff", fontWeight: "bold" }}>Bù trễ hình {Math.round(latency * 1000)}ms<input type="range" min="-0.2" max="0.5" step="0.01" value={latency} onChange={handleLatencyChange} /></label>
              <b>Debug</b>
              <label className="inline-check"><input type="checkbox" checked={showPanels} onChange={(e) => setShowPanels(e.target.checked)} />Hiện Timeline / Log</label>
              <label className="inline-check"><input type="checkbox" checked={showDebug} onChange={(e) => setShowDebug(e.target.checked)} />Hiện Play Order / Onset</label>
            </section>
          )}
        </div>
      </aside>
      )}

      <main className={`main-stage workspace-main workspace-main-${activeWorkspace}`}>
        {activeWorkspace === "composer" ? (
          <section className="score-studio-workspace-v86 score-studio-workspace-v93">
            <div className="score-studio-topbar-v86 score-studio-topbar-v93">
              <div className="score-studio-brand-v86">
                <strong>Score Studio</strong>
                <span>Kiểu MuseScore: chọn hoặc kéo ký hiệu từ palette bên trái rồi thả vào khuông nhạc, chỉnh thuộc tính ở inspector.</span>
              </div>
              <div className="score-studio-toolbar-v86" aria-label="Score Studio toolbar">
                <button type="button" onClick={() => activateSidebarTab("practice")}>🎹 Luyện tập</button>
                <button type="button" onClick={() => activateSidebarTab("library")}>📚 Thư viện</button>
                <button type="button" className="premium-important-btn" onClick={() => setAudioToScoreOpen(true)}>🎧 Audio → Score</button>
                <button type="button" onClick={() => activateSidebarTab("qa")}>✅ Validate</button>
                <button type="button" className="premium-important-btn" onClick={() => activateSidebarTab("settings")}>▶ Playback</button>
                <button type="button" onClick={installPwaApp}>📲 Cài app</button>
              </div>
            </div>

            <div className="score-studio-shell-v86 score-studio-shell-v93">
              <aside className="score-studio-palette-v93" aria-label="Notation palette">
                <div className="palette-title-v93">
                  <div>
                    <b>Palette</b>
                    <span>Kéo/thả ký hiệu vào khuông</span>
                  </div>
                  <div className="palette-title-actions-v93">
                    <button type="button" onClick={() => { setScoreStudioPaletteOpen(buildPaletteOpenState(true)); setScoreStudioPaletteCollapseCommand({ mode: "open", nonce: Date.now() }); }}>Mở tất cả</button>
                    <button type="button" onClick={() => { setScoreStudioPaletteOpen(buildPaletteOpenState(false)); setScoreStudioPaletteCollapseCommand({ mode: "closed", nonce: Date.now() }); }}>Thu gọn tất cả</button>
                  </div>
                </div>
                <ComposerProfessionalPalette
                  compact
                  collapseCommand={scoreStudioPaletteCollapseCommand}
                  activeTool={composerPaletteDrop}
                  onSelectTool={(tool) => {
                    const payload = { ...tool, id: tool.id || `${tool.type}-${tool.value}-${Date.now()}`, clicked: true, source: "workspace-professional-palette" };
                    setComposerPaletteDrop(payload);
                    setScoreStudioDropStatus(`Đã chọn: ${tool.label}. Click vào khuông để đặt.`);
                  }}
                  onClearTool={() => {
                    setComposerPaletteDrop(null);
                    setScoreStudioDropStatus("Kéo/thả ký hiệu vào khuông nhạc.");
                  }}
                  onStatus={setScoreStudioDropStatus}
                />
              </aside>

              <div
                className="score-studio-canvas-v86 score-studio-canvas-v93"
                onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; }}
                onDrop={handleScoreStudioDrop}
              >
                <div className="score-studio-drop-hint-v86">{scoreStudioDropStatus}</div>
                <PanelErrorBoundary title="Score Studio Workspace" onLog={addLog}>
                  <ComposerPanel
                    workspaceMode
                    pendingPaletteTool={composerPaletteDrop}
                    onOpenXml={openComposerXml}
                    onPlayXml={playComposerXml}
                    onSaveXml={saveComposerXmlToLibrary}
                    onStartPractice={() => { activateSidebarTab("practice"); startPracticeStepMode("library"); }}
                    onLog={(msg) => addLog?.(msg)}
                  />
                </PanelErrorBoundary>
              </div>

              <aside className="score-studio-inspector-v86 score-studio-inspector-v93" aria-label="Inspector">
                <b>Inspector</b>
                <div>Selection: nốt/ô nhịp đang chọn</div>
                <div>Pitch / Duration / Voice / Staff</div>
                <div>Dynamics / Articulation / Ornament</div>
                <div>Playback velocity / duration / sustain</div>
                <div>MusicXML validate / diff / export</div>
              </aside>
            </div>
            <AudioToScorePanel
              open={audioToScoreOpen}
              onClose={() => setAudioToScoreOpen(false)}
              onStatus={(msg) => { setScoreStudioDropStatus(msg); addLog?.(msg); }}
              onApplyMusicXml={({ xml, title }) => {
                setAudioToScoreOpen(false);
                openComposerXml({ xml, title: title || "Audio transcription draft" });
                setScoreStudioDropStatus("Audio → Score: đã đưa draft vào Score Studio để chỉnh sửa.");
                addLog?.(`AUDIO TO SCORE APPLY: ${title || "Audio transcription draft"}`);
              }}
            />
          </section>
        ) : (
          <>
        <header className="topbar">
          <div>
            <h1>Form Engine Graph + OSMD Cursor Sync</h1>
            <p>{fileName}</p>
          </div>
          <div className="top-stats">
            <span>Ô nhịp {currentMeasure}</span>
            <span>Event: {activeEvent ? activeEvent.notes.length : 0}</span><span>Practice {practiceStepMode ? `${practiceModeSource === "course" ? "COURSE" : "XML"} ${practiceStepIndex + 1}/${tl.onsetEvents.length}` : "OFF"}</span>
            <span>{timeline.ok ? "Parse OK" : timeline.error}</span>
          </div>
        </header>

        <section className="panel compact-controls compact-status-only">
          <div className="status">
            <label><input type="checkbox" checked={audioOn} onChange={(e) => { setAudioOn(e.target.checked); if (!e.target.checked) audioRef.current.panic(); }} />Bật âm thanh</label>
            <label><input type="checkbox" checked={autoScroll} onChange={(e) => setAutoScroll(e.target.checked)} />Tự cuộn khi hết dòng</label>
            <span>Nốt: {activeNotes.length ? activeNotes.join(" + ") : "—"}</span>
            <span>{cursorStatus}</span>
            <span>Pedal: {sustain ? "BẬT" : "TẮT"} / XML {autoPedal ? "BẬT" : "TẮT"} ({pedalEvents.length})</span>
            <span>{sampleStatus}</span>
            <span>{status}</span>
            {hasPerformanceTimeline && <span>Audio: {practiceStepMode ? "Wait Mode dùng XML sạch" : (playbackAudioMode === "performance" ? "MIDI gốc" : "XML sạch")}</span>}
          </div>
        </section>

        {isTouchPracticeLayout && (
          <section className="mobile-practice-control-bar" aria-label="Tablet mobile practice controls">
            <button type="button" className="mobile-main-play" onClick={playing ? pause : play}>{playing ? "⏸ Tạm dừng" : "▶ Phát"}</button>
            <button type="button" onClick={stop}>⏹ Dừng</button>
            <button type="button" onClick={() => setMobileControlsOpen((v) => !v)}>{mobileControlsOpen ? "Ẩn điều khiển" : "Điều khiển"}</button>
            <button type="button" onClick={fitMobileKeyboardToCurrentNotes}>🎹 Theo nốt</button>
            {!mobileAudioArmed && <button type="button" className="premium-important-btn" onClick={armMobileAudio}>🔊 Bật âm</button>}
            <div className="mobile-practice-quick-status">
              <b>{viewport.isPhone ? "Phone" : "Tablet"}</b> · {viewport.orientation} · {activeNotes.length ? activeNotes.join(" + ") : "chưa có nốt"}
            </div>
            {mobileControlsOpen && (
              <div className="mobile-practice-drawer">
                <label>Tốc độ {speed}x<input type="range" min="0.25" max="1.5" step="0.05" value={speed} onChange={(e) => { setSpeed(Number(e.target.value)); schedulerRef.current.clear(); }} /></label>
                <label>Âm lượng {Math.round(volume * 100)}%<input type="range" min="0" max="1" step="0.01" value={volume} onChange={(e) => setVolume(Number(e.target.value))} /></label>
                <label>Zoom khuông {Math.round(zoom * 100)}%<input type="range" min="0.45" max="1.35" step="0.05" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} /></label>
                <label>Độ trễ {Math.round(latency * 1000)}ms<input type="range" min="-0.2" max="0.5" step="0.01" value={latency} onChange={handleLatencyChange} /></label>
                <div className="mobile-perf-buttons">
                  <span>Hiệu ứng</span>
                  {["auto", "low", "medium", "high"].map((mode) => (
                    <button key={mode} type="button" className={mobilePerfMode === mode ? "active-btn" : ""} onClick={() => setMobilePerformanceMode(mode)}>{mode}</button>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        <section ref={sheetBoxRef} className="sheet-box">
          <div ref={sheetRef} />
        </section>

        <PixiWaterfall
          key={`${sidebarCollapsed ? "wide" : "menu"}-${activeWorkspace}-${shellLayoutVersion}-${viewport.width}x${viewport.height}-${mobilePerfMode}`}
          events={waterfallEvents}
          currentTick={practiceStepMode && practiceTargetEvent ? practiceTargetEvent.tick : currentTick}
          activePitches={combinedActivePitches}
          practiceMode={practiceStepMode}
          targetEvent={practiceTargetEvent}
          height={isTouchPracticeLayout ? (viewport.orientation === "portrait" ? 300 : 330) : 360}
          performanceMode={isTouchPracticeLayout ? mobilePerfMode : "high"}
        />

        <PianoKeyboard88Memo
          activePitches={combinedActivePitches}
          previewPitches={previewPitches}
          onKeyPress={playPracticeKey}
          onKeyRelease={releasePracticeNote}
          mobileMode={isTouchPracticeLayout}
          windowStart={mobileKeyboardStart}
          windowSize={mobileKeyboardSize}
          onWindowStartChange={setMobileKeyboardStart}
        />

        {showPanels && (
          <section className="grid summary-grid">
            <div className="card">
              <b>Timeline Summary</b>
              <div>Parts: {tl.score.partCount}</div>
              <div>Display notes: {tl.score.displayNotes.length}</div>
              <div>Playback notes: {tl.playbackNotes.length}</div>
              <div>Onset events: {tl.onsetEvents.length}</div>
              <div>Audio mode: {hasPerformanceTimeline ? (playbackAudioMode === "performance" ? "MIDI gốc" : "XML sạch") : "XML"}</div>
              <div>Audio events: {(playbackAudioTimeline.onsetEvents || []).length}</div>
              <div>Cursor maps: {osmdCursorMapRef.current.length}</div>
              <div>Playback measures: {tl.playbackMeasures.length}</div>
              <div>Pedal XML events: {pedalEvents.length}</div>
              <div>Total ticks: {tl.totalTicks}</div>
              <div>Warnings: {tl.warnings.length}</div>
              <div>Practice score: ✅ {practiceStats.correct} ❌ {practiceStats.wrong} 🎯 {currentPracticeAccuracy()}% | Early {practiceStats.early} Late {practiceStats.late} Missing {practiceStats.missingChord}</div>
            </div>

            <div className="card">
              <b>Self tests</b>
              {tests.map((t) => <div key={t.name} className={t.pass ? "ok" : "bad"}>{t.pass ? "✅" : "❌"} {t.name}</div>)}
            </div>

            <div className="card log">
              <b>Log</b>
              {log.length ? log.map((x, i) => <div key={i}>{x}</div>) : <div>Log trống</div>}
            </div>
          </section>
        )}

        {showDebug && (
          <section className="grid debug-grid">
            <div className="card log">
              <b>Play Order</b>
              {tl.playOrder.slice(0, 160).map((p, i) => (
                <div key={i}>{i}: M{p.measureNumber} pass {p.repeatPass} {p.blockId || ""} {p.skipped ? "SKIP" : ""} {p.reason || ""}</div>
              ))}
            </div>

            <div className="card log">
              <b>Onset Events</b>
              {tl.onsetEvents.slice(0, 80).map((ev) => (
                <div key={ev.tick}>tick {ev.tick}: {ev.notes.map((n) => `${midiName(n.pitch)}(P${(n.partIndex ?? 0)+1}/S${n.staff})`).join(" + ")}</div>
              ))}
            </div>
          </section>
        )}
          </>
        )}
      </main>
    </div>
  );
}
