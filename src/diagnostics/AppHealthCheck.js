import { validateMusicXml } from './MusicXmlValidator.js';
import { validatePlaybackTimeline } from './PlaybackValidator.js';
import { validatePracticeContext } from './PracticeValidator.js';
import { validateComposerDraft } from './ComposerValidator.js';

export const APP_HEALTH_CHECK_VERSION = 61;

function capabilityChecks() {
  const checks = [];
  const hasWindow = typeof window !== 'undefined';
  const nav = typeof navigator !== 'undefined' ? navigator : null;
  checks.push({ id: 'audio-context', label: 'Web Audio', status: hasWindow && (window.AudioContext || window.webkitAudioContext) ? 'pass' : 'warn', message: hasWindow ? 'AudioContext kiểm tra xong.' : 'Không có window trong môi trường này.' });
  checks.push({ id: 'web-midi', label: 'Web MIDI', status: nav && 'requestMIDIAccess' in nav ? 'pass' : 'warn', message: nav && 'requestMIDIAccess' in nav ? 'Trình duyệt hỗ trợ Web MIDI.' : 'Trình duyệt chưa hỗ trợ Web MIDI hoặc chưa cấp quyền.' });
  checks.push({ id: 'indexeddb', label: 'IndexedDB', status: hasWindow && 'indexedDB' in window ? 'pass' : 'warn', message: hasWindow && 'indexedDB' in window ? 'IndexedDB sẵn sàng.' : 'IndexedDB không khả dụng; thư viện lớn có thể không lưu được.' });
  checks.push({ id: 'media-recorder', label: 'MediaRecorder', status: hasWindow && 'MediaRecorder' in window ? 'pass' : 'warn', message: hasWindow && 'MediaRecorder' in window ? 'Có thể ghi màn hình nếu được cấp quyền.' : 'Không hỗ trợ MediaRecorder.' });
  try {
    const canvas = hasWindow ? document.createElement('canvas') : null;
    const gl = canvas?.getContext?.('webgl') || canvas?.getContext?.('experimental-webgl');
    checks.push({ id: 'webgl', label: 'WebGL Waterfall', status: gl ? 'pass' : 'warn', message: gl ? 'WebGL sẵn sàng.' : 'Không có WebGL; app sẽ cần software fallback.' });
  } catch (err) {
    checks.push({ id: 'webgl', label: 'WebGL Waterfall', status: 'warn', message: `Không kiểm tra được WebGL: ${err?.message || err}` });
  }
  return checks;
}

function resultFromValidation(id, label, validation) {
  return {
    id,
    label,
    status: validation.status,
    score: validation.score,
    message: validation.issues?.[0] || validation.warnings?.[0] || 'OK',
    details: validation
  };
}

export function runAppHealthCheck(context = {}) {
  const checks = [];
  checks.push(...capabilityChecks());
  checks.push(resultFromValidation('musicxml', 'MusicXML hiện tại', validateMusicXml(context.xml || '')));
  checks.push(resultFromValidation('timeline', 'Playback Timeline', validatePlaybackTimeline(context.tl || {})));
  checks.push(resultFromValidation('practice', 'Practice / Wait Mode', validatePracticeContext(context)));
  if (context.composerState) checks.push(resultFromValidation('composer', 'Score Studio Pro Draft', validateComposerDraft(context.composerState)));
  const libraryCount = Array.isArray(context.scoreLibrary) ? context.scoreLibrary.length : 0;
  checks.push({ id: 'library', label: 'Score Library', status: libraryCount >= 0 ? 'pass' : 'warn', message: `${libraryCount} bản trong ScoreLibraryEngine.`, details: { count: libraryCount } });
  if (context.lastMidiImportReport) checks.push({ id: 'midi-import', label: 'MIDI Import gần nhất', status: context.lastMidiImportReport.quality === 'pass' ? 'pass' : 'warn', message: context.lastMidiImportReport.profileLabel || context.lastMidiImportReport.conversionProfile || 'Có MIDI import report.', details: context.lastMidiImportReport });
  const totals = checks.reduce((acc, c) => {
    acc[c.status] = (acc[c.status] || 0) + 1;
    return acc;
  }, { pass: 0, warn: 0, fail: 0 });
  const status = totals.fail ? 'fail' : totals.warn ? 'warn' : 'pass';
  return {
    version: APP_HEALTH_CHECK_VERSION,
    generatedAt: new Date().toISOString(),
    status,
    totals,
    checks
  };
}
