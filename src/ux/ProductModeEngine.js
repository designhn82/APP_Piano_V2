export const PRODUCT_MODE_ENGINE_VERSION = 62;

export const PRODUCT_MODES = {
  learn: {
    id: 'learn',
    label: 'Học tập',
    tab: 'academy',
    summary: 'Tập trung vào bài học, lộ trình, nghe mẫu và luyện từng bài.',
    visiblePanels: ['academy', 'course', 'coach'],
    hideComposer: true,
    recommendedZoom: 0.85,
    waterfall: 'balanced'
  },
  practice: {
    id: 'practice',
    label: 'Luyện tập',
    tab: 'practice',
    summary: 'Tập trung Wait Mode, Loop Measure, chấm điểm và MIDI input.',
    visiblePanels: ['practice', 'report', 'loop', 'midi'],
    hideComposer: true,
    recommendedZoom: 0.95,
    waterfall: 'training'
  },
  compose: {
    id: 'compose',
    label: 'Soạn nhạc',
    tab: 'composer',
    summary: 'Tập trung Score Studio Pro, chỉnh MusicXML, layout và xuất bản nhạc.',
    visiblePanels: ['composer', 'score'],
    hideComposer: false,
    recommendedZoom: 1.05,
    waterfall: 'minimal'
  },
  perform: {
    id: 'perform',
    label: 'Biểu diễn',
    tab: 'library',
    summary: 'Tối đa không gian khuông nhạc, waterfall, bàn phím và điều khiển phát.',
    visiblePanels: ['score', 'waterfall', 'keyboard'],
    hideComposer: true,
    recommendedZoom: 1.0,
    waterfall: 'wide'
  },
  debug: {
    id: 'debug',
    label: 'Debug / QA',
    tab: 'qa',
    summary: 'Kiểm tra lỗi MusicXML, playback, practice, thư viện, WebGL và MIDI.',
    visiblePanels: ['qa', 'midi', 'log'],
    hideComposer: true,
    recommendedZoom: 0.8,
    waterfall: 'safe'
  }
};

export function getProductMode(id = 'learn') {
  return PRODUCT_MODES[id] || PRODUCT_MODES.learn;
}

export function applyProductModePreference(modeId, storage = globalThis?.localStorage) {
  const mode = getProductMode(modeId);
  try {
    storage?.setItem?.('piano:productMode', mode.id);
    storage?.setItem?.('piano:sidebarTab', mode.tab);
    storage?.setItem?.('piano:composerExpanded', mode.hideComposer ? '0' : '1');
    storage?.setItem?.('piano:waterfallPreset', mode.waterfall);
  } catch {}
  return mode;
}

export function buildModeSummary(modeId, context = {}) {
  const mode = getProductMode(modeId);
  const scoreLoaded = Boolean(context.xml);
  const lessonActive = Boolean(context.activeLessonId);
  const practiceOn = Boolean(context.practiceStepMode);
  return {
    version: PRODUCT_MODE_ENGINE_VERSION,
    mode: mode.id,
    label: mode.label,
    tab: mode.tab,
    summary: mode.summary,
    scoreLoaded,
    lessonActive,
    practiceOn,
    nextAction: mode.id === 'compose'
      ? 'Mở Score Studio Pro và chỉnh bản nhạc.'
      : mode.id === 'practice'
        ? (practiceOn ? 'Tiếp tục luyện với Wait Mode.' : 'Bật Wait Mode hoặc Loop Measure để luyện có chấm điểm.')
        : mode.id === 'debug'
          ? 'Chạy QA Center và xuất debug package nếu có lỗi.'
          : mode.id === 'perform'
            ? 'Phát bản nhạc và dùng giao diện ít nhiễu.'
            : 'Chọn bài trong Academy hoặc Course Coach Pro để học tiếp.'
  };
}
