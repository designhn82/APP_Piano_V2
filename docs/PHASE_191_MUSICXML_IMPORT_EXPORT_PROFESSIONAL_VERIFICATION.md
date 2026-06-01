# v191 — MusicXML Import/Export Professional Verification

## Mục tiêu

Bản v191 không thêm giao diện mới. Mục tiêu là kiểm chứng dữ liệu composer thật:

- Composer state đang chỉnh sửa phải export được MusicXML.
- MusicXML export ra phải import lại được vào model nội bộ.
- Import lại phải giữ đúng measure/note/rest/pitch/duration và các ký hiệu chính.
- Re-export từ bản import vẫn là MusicXML hợp lệ.
- Tạo report rõ lỗi/cảnh báo thay vì chỉ báo “test pass”.

## File thêm/sửa

- `src/composer/hybrid/HybridMusicXmlProfessionalVerification.js`
- `src/composer/hybrid/index.js`
- `tests/musicxml-import-export-professional-verification-v191-regression.mjs`
- `package.json`
- `docs/PHASE_191_MUSICXML_IMPORT_EXPORT_PROFESSIONAL_VERIFICATION.md`
- `TEST_RESULTS_V191.txt`

## Năng lực kiểm chứng

v191 kiểm các nhóm dữ liệu sau:

- Notes / chords
- Rests thật, bỏ qua hidden fill rests khi cần
- Pitch / duration / staff
- Clef / key signature / time signature
- Barlines / repeats / endings
- Accidentals
- Articulations
- Ornaments
- Noteheads
- Fingering
- Lyrics
- Tie / slur flags
- Tempo / pedal / expression directions ở mức report

## API chính

```js
import {
  importHybridMusicXmlToComposerState,
  verifyProfessionalMusicXmlImportExport,
  buildProfessionalMusicXmlVerificationReport
} from './src/composer/hybrid/HybridMusicXmlProfessionalVerification.js';
```

## Ghi chú giới hạn

v191 là lớp kiểm chứng import/export chuyên nghiệp cho pipeline hiện tại. Nó chưa thay thế MuseScore để kiểm layout in ấn tuyệt đối. Một số ký hiệu nâng cao có thể được báo `warning` nếu giữ được ở dạng MusicXML nhưng chưa khớp 100% với object nội bộ.
