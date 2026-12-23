# APP Piano V2

A browser-based piano practice and score-editing application built with
React and Vite. It combines a playable virtual piano with MIDI input,
sheet-music rendering, and a composer workflow that imports, edits,
verifies, and exports MusicXML.

> Ứng dụng piano trên trình duyệt: chơi đàn ảo, kết nối MIDI, xem và
> chỉnh sửa bản nhạc, nhập/xuất MusicXML. Xem phần tiếng Việt ở cuối trang.

## Features

- **Playable virtual piano** in the browser, with sampled piano audio.
- **Web MIDI input** — play from a real keyboard or MIDI controller
  (Chrome/Edge recommended for Web MIDI support).
- **Sheet-music rendering** with OpenSheetMusicDisplay and Verovio,
  including a fallback SVG renderer when Verovio is unavailable.
- **Composer / score editor** — staff hit-testing and note placement,
  selection inspector, palette command system, and editing workflows
  modelled on desktop notation software.
- **MusicXML import/export with round-trip verification** — exported
  MusicXML is re-imported and checked for measures, notes, rests, pitch,
  duration, clefs, key/time signatures, articulations, ornaments,
  fingering, lyrics, ties/slurs, and more, with an explicit
  error/warning report instead of a bare pass/fail.
- **Practice and library modules** for working with pieces in the app.
- **PWA support** — installable, with a service worker for production
  builds.
- **Regression test suite** covering score interaction, staff layout,
  the hybrid MusicXML/MEI composer engine, palette commands, selection
  editing, MusicXML round-trip, playback from edited scores, and the
  professional import/export verification (phases v177–v191).

## Tech stack

- React + Vite
- OpenSheetMusicDisplay, Verovio (MusicXML/MEI engraving)
- PixiJS (rendering), smplr (sampled instruments), JSZip
- Web MIDI API, Web Audio API

## Getting started

Requirements: Node.js 18+ and npm.

```bash
git clone https://github.com/designhn82/APP_Piano_V2.git
cd APP_Piano_V2
npm install
npm run dev
```

Then open the local URL Vite prints (default http://localhost:5173).

On Windows you can also run `CHAY_1_LAN.bat`; on macOS/Linux,
`RUN_ONCE.sh`.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Preview the production build |
| `npm run test:v191-clean-suite` | Run the full regression suite (v177–v191) |
| `npm run test:release` | Regression suite + production build |

Individual phase tests are available as `npm run test:v177-...` through
`npm run test:v191-...`; see `package.json` and the phase notes in
`docs/`.

## Project layout

```text
src/
  audio/          sampled piano audio engine
  composer/       score model, hybrid MusicXML/MEI engine, verification
  content/        built-in content
  core/           shared core logic
  diagnostics/    runtime diagnostics
  export/         export pipelines
  library/        piece library
  midi/           Web MIDI input
  practice/       practice mode
  preview/        score preview
  samples/        sample handling
  sources/        external score sources
  transcription/  transcription tools
  ui/             React UI (PlaybackLab shell)
  utils/  ux/     utilities and UX helpers
tests/            regression tests per phase (v177–v191)
docs/             phase design/verification notes
public/           PWA manifest, service worker, music fonts, icons
```

## Status

Current version: **1.91.1**. The v191.1 clean suite and production
build pass, and `npm audit --audit-level=moderate` reports 0
vulnerabilities (see `TEST_RESULTS_V191_1_CLEAN.txt`). Known limitation:
the MusicXML verification layer checks data fidelity, not print-layout
fidelity against MuseScore; some advanced notations may be reported as
warnings when they survive in MusicXML but do not yet map 1:1 to the
internal model.

## License

Licensed under the [Apache License 2.0](LICENSE).

---

## Tiếng Việt

**APP Piano V2** là ứng dụng piano chạy trên trình duyệt, viết bằng
React + Vite:

- Đàn piano ảo chơi trực tiếp trên trình duyệt, âm thanh mẫu thật.
- Kết nối đàn/MIDI thật qua Web MIDI (nên dùng Chrome/Edge).
- Hiển thị bản nhạc bằng OpenSheetMusicDisplay và Verovio.
- Soạn và chỉnh sửa bản nhạc: đặt nốt trên khuông, chọn/sửa ký hiệu,
  nhập và xuất MusicXML kèm kiểm chứng vòng tròn (xuất ra rồi nhập lại
  để đối chiếu nốt, nhịp, khóa, dấu hóa, luyến, lời…).
- Chế độ luyện tập, thư viện bản nhạc, cài như ứng dụng PWA.
- Bộ kiểm thử hồi quy các giai đoạn v177–v191.

Chạy thử: cài Node.js 18+, rồi `npm install` và `npm run dev`, mở địa
chỉ Vite in ra (mặc định http://localhost:5173). Trên Windows có thể
chạy `CHAY_1_LAN.bat`.

Giấy phép: [Apache License 2.0](LICENSE).
