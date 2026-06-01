# v180 — Hybrid MusicXML + MEI Composer Engine

Mục tiêu của v180 không phải viết lại MuseScore. Mục tiêu là đổi hướng composer từ các symbol/hitbox tự chế sang pipeline có dữ liệu trung tâm:

```text
Composer UI -> Canonical Composer State -> MusicXML -> optional MEI/SVG with Verovio -> Interaction Overlay -> Playback/Practice
```

## Nguyên tắc

- MusicXML là nguồn dữ liệu làm việc/xuất nhập chính.
- Verovio/MEI chỉ là lớp engraving SVG chuyên nghiệp khi khả dụng.
- Không sửa layout tổng thể v177/v178.
- Không thêm panel debug lớn vào Score Studio.
- Palette nào chưa hoạt động thật phải có trạng thái rõ: ready, partial, disabled.

## File mới

```text
src/composer/hybrid/HybridComposerModel.js
src/composer/hybrid/HybridMusicXmlMeiBridge.js
src/composer/hybrid/index.js
tests/hybrid-musicxml-mei-composer-v180-regression.mjs
```

## Palette capability

Ready ở v180:

```text
Notes / Rests / Durations / Accidentals
```

Partial ở v180:

```text
Clefs / Key signatures / Time signatures / Dynamics / Articulations / Slur-Tie / Repeats / Text-Lyrics-Fingering
```

Disabled ở v180:

```text
Pedal
```

## Nghiệm thu

```bash
npm run test:v180-hybrid-composer
npm run test:v180-hybrid-suite
npm run build
```

Test v180 kiểm tra:

- command insert note thật vào state
- command insert rest thật vào state
- chặn overflow ô nhịp
- xuất MusicXML có note/rest đúng
- render MusicXML qua Verovio ra SVG thật
- tạo interaction map từ SVG
