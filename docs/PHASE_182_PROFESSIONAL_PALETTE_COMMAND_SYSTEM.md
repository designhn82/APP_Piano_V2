# v182 — Professional Palette Command System

Mục tiêu của v182: giữ nguyên giao diện v177/v178, nhưng chuyển các palette chính từ luồng cũ/fake sang `Hybrid Composer Command` thật.

## Đã nối vào hybrid command

- Notes / rests / dotted rest / hidden rest / grace/cue/slash/ghost note
- Accidentals
- Noteheads
- Clefs
- Key signatures
- Time signatures
- Barlines / repeats / endings
- Dynamics
- Articulations / ornaments
- Text: tempo, expression, lyric, fingering, rehearsal
- Slur / tie
- Pedal line
- Một số line objects như hairpin/ottava/glissando/trill/volta ở mức partial command

## Nguyên tắc mới

Palette nào chưa an toàn sẽ không được áp dụng giả. `layoutBreak` đang bị khóa ở command layer để tránh phá UI/layout.

## File chính

- `src/composer/hybrid/HybridComposerModel.js`
- `src/composer/ComposerPanel.jsx`
- `src/composer/ComposerEngine.js`
- `tests/professional-palette-command-system-v182-regression.mjs`

## Test

```bash
npm run test:v182-palette-suite
npm run build
npm audit --audit-level=moderate
```
