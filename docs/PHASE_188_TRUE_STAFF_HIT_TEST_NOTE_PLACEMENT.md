# v188 — True Staff Hit-Test & Note Placement

Mục tiêu: sửa đường click/kéo trên khuông để không nhập lệch staff, measure, beat hoặc cao độ.

## Thay đổi chính

- Thêm `src/composer/hybrid/HybridStaffHitTest.js` làm đường hit-test chuẩn cho Score Studio.
- Map X → measure / notation region / beatRatio / snapped tick.
- Map Y → staff / clef / MIDI pitch / snapped notehead Y.
- Chặn vùng mở đầu dòng: clef, label, brace, opening barline không còn bị nhận là vùng nhập nốt.
- Click, drag/drop palette và ghost preview dùng chung một target v188.
- Payload gửi vào hybrid command có `tick`, `beatRatio`, `insertIndex`, `pitchInfo`, `hitTest`.
- `applyHybridComposerCommand()` giữ tick vào event thật để playback/layout/MusicXML có cùng dữ liệu.

## Không làm trong v188

- Chưa làm multi-voice nâng cao.
- Chưa làm box select/copy/paste nâng cao.
- Chưa làm beam/tuplet rewrite.

## Test

```bash
npm run test:v188-composer-suite
```
