// src/practice/PianoPracticeBank.js
// Professional practice bank separated from UI.
// Inspired by common learning flows of Simply Piano / Flowkey / Skoove / Yousician and classical beginner methods such as Méthode Rose, Hanon and Czerny.
// All exercises here are original short drills generated for this app; do not copy proprietary lesson content.
export const NOTE = {
  "A0": 21,
  "Bb0": 22,
  "B0": 23,
  "C1": 24,
  "Cs1": 25,
  "Db1": 25,
  "D1": 26,
  "Ds1": 27,
  "Eb1": 27,
  "E1": 28,
  "F1": 29,
  "Fs1": 30,
  "Gb1": 30,
  "G1": 31,
  "Gs1": 32,
  "Ab1": 32,
  "A1": 33,
  "Bb1": 34,
  "B1": 35,
  "C2": 36,
  "Cs2": 37,
  "Db2": 37,
  "D2": 38,
  "Ds2": 39,
  "Eb2": 39,
  "E2": 40,
  "F2": 41,
  "Fs2": 42,
  "Gb2": 42,
  "G2": 43,
  "Gs2": 44,
  "Ab2": 44,
  "A2": 45,
  "Bb2": 46,
  "B2": 47,
  "C3": 48,
  "Cs3": 49,
  "Db3": 49,
  "D3": 50,
  "Ds3": 51,
  "Eb3": 51,
  "E3": 52,
  "F3": 53,
  "Fs3": 54,
  "Gb3": 54,
  "G3": 55,
  "Gs3": 56,
  "Ab3": 56,
  "A3": 57,
  "Bb3": 58,
  "B3": 59,
  "C4": 60,
  "Cs4": 61,
  "Db4": 61,
  "D4": 62,
  "Ds4": 63,
  "Eb4": 63,
  "E4": 64,
  "F4": 65,
  "Fs4": 66,
  "Gb4": 66,
  "G4": 67,
  "Gs4": 68,
  "Ab4": 68,
  "A4": 69,
  "Bb4": 70,
  "B4": 71,
  "C5": 72,
  "Cs5": 73,
  "Db5": 73,
  "D5": 74,
  "Ds5": 75,
  "Eb5": 75,
  "E5": 76,
  "F5": 77,
  "Fs5": 78,
  "Gb5": 78,
  "G5": 79,
  "Gs5": 80,
  "Ab5": 80,
  "A5": 81,
  "Bb5": 82,
  "B5": 83,
  "C6": 84,
  "D6": 86,
  "E6": 88,
  "F6": 89,
  "G6": 91
};

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
export function midiToName(midi) {
  const n = Number(midi);
  return `${NOTE_NAMES[((n % 12) + 12) % 12]}${Math.floor(n / 12) - 1}`;
}
export function normalizeLessonStep(step) {
  if (Array.isArray(step)) return { notes: step.map(Number).filter(Number.isFinite), label: step.map(midiToName).join(" + "), duration: 1 };
  if (typeof step === "number") return { notes: [step], label: midiToName(step), duration: 1 };
  const notes = Array.isArray(step?.notes) ? step.notes.map(Number).filter(Number.isFinite) : [];
  return { ...step, notes, label: step?.label || (notes.length ? notes.map(midiToName).join(" + ") : "Nghỉ"), duration: Number(step?.duration || 1), rest: Boolean(step?.rest || !notes.length) };
}
export function expandLessonExerciseSequence(exercise = {}) {
  const base = Array.isArray(exercise.sequence) && exercise.sequence.length ? exercise.sequence.map(normalizeLessonStep) : [normalizeLessonStep(60)];
  const rounds = Math.max(1, Number(exercise.rounds || 1));
  let seq = [];
  for (let i = 0; i < rounds; i += 1) seq = seq.concat(base.map((x) => ({ ...x })));
  if (exercise.randomize) seq = [...seq].sort(() => Math.random() - 0.5);
  return seq;
}

export const PIANO_COURSE = [
  {
    "level": "Level 1 - Làm quen đàn & phản xạ phím",
    "description": "Định vị C-D-E-F-G, phản hồi ngay như app tự học.",
    "lessons": [
      {
        "id": "l1_001",
        "title": "Tìm đúng C4",
        "goal": "Tìm Đô trung tâm bằng nhóm 2 phím đen.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 90% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "note_trainer",
          "prompt": "Bấm C4",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "C4",
              "duration": 1
            }
          ],
          "rounds": 12,
          "passScore": 90,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "l1_002",
        "title": "Tìm tất cả nốt C",
        "goal": "Nhận diện C ở nhiều quãng tám.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "note_trainer",
          "prompt": "Bấm đúng nốt C",
          "sequence": [
            {
              "notes": [
                48
              ],
              "label": "C3",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "C4",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "C5",
              "duration": 1
            },
            {
              "notes": [
                36
              ],
              "label": "C2",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "C4",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "l1_003",
        "title": "D và E quanh C4",
        "goal": "Luyện nhóm 3 nốt đầu.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "note_trainer",
          "prompt": "Bấm D/E/C",
          "sequence": [
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 86,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "l1_004",
        "title": "C-D-E tay phải",
        "goal": "Ngón 1-2-3 đều.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "finger_drill",
          "prompt": "C-D-E-E-D-C",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 86,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "l1_005",
        "title": "Năm ngón C-D-E-F-G",
        "goal": "Chơi lên xuống bằng 5 ngón.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "finger_drill",
          "prompt": "C-D-E-F-G-G-F-E-D-C",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 86,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "l1_006",
        "title": "Phản xạ nốt bất kỳ C-G",
        "goal": "Bấm nhanh nốt hiện lên.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 84 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "reaction_note",
          "prompt": "Bấm nốt sáng",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 86,
          "tempo": 84,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "l1_007",
        "title": "Cao thấp C4-G4",
        "goal": "Nhận hướng giai điệu lên/xuống.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "pitch_direction",
          "prompt": "Lên rồi xuống",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 86,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "l1_008",
        "title": "Checkpoint 5 nốt đầu",
        "goal": "Kiểm tra C-D-E-F-G.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 90% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "checkpoint",
          "prompt": "Checkpoint Level 1",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 90,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      }
    ]
  },
  {
    "level": "Level 2 - Nhịp, metronome và giữ nốt",
    "description": "Nốt đen, nốt trắng, dấu nghỉ, timing.",
    "lessons": [
      {
        "id": "l2_001",
        "title": "Nốt đen 4/4",
        "goal": "Đếm đều 1-2-3-4.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 64 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "rhythm_tap",
          "prompt": "Bấm C4 đều 4 phách",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 4,
          "passScore": 88,
          "tempo": 64,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "l2_002",
        "title": "Nốt trắng 2 phách",
        "goal": "Giữ nốt lâu hơn.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 60 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "rhythm_hold",
          "prompt": "C-D-E-F nốt trắng",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 2
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 2
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 2
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 2
            }
          ],
          "rounds": 2,
          "passScore": 86,
          "tempo": 60,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "l2_003",
        "title": "Dấu nghỉ đen",
        "goal": "Biết chờ, không bấm thừa.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 60 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "rhythm_wait",
          "prompt": "Đánh - nghỉ - đánh",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [],
              "label": "Nghỉ",
              "duration": 1,
              "rest": true
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [],
              "label": "Nghỉ",
              "duration": 1,
              "rest": true
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [],
              "label": "Nghỉ",
              "duration": 1,
              "rest": true
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 86,
          "tempo": 60,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "l2_004",
        "title": "Tiết tấu hỗn hợp",
        "goal": "Đổi nốt và giữ tempo.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "rhythm_mix",
          "prompt": "Đen + trắng",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 2
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 2
            }
          ],
          "rounds": 2,
          "passScore": 86,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "l2_005",
        "title": "Nhịp 3/4 Waltz",
        "goal": "Cảm nhận 1-2-3.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 70 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "rhythm_waltz",
          "prompt": "C-E-G theo 3/4",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 86,
          "tempo": 70,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo.",
          "meter": "3/4"
        }
      },
      {
        "id": "l2_006",
        "title": "Timing Challenge 70",
        "goal": "Không sớm/không muộn.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 90% ở tempo 70 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "timing_challenge",
          "prompt": "Đánh sát metronome",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 90,
          "tempo": 70,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "l2_007",
        "title": "Timing Challenge 90",
        "goal": "Tăng tốc nhưng vẫn đều.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 90 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "timing_challenge",
          "prompt": "Scale tốc độ 90",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 90,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "l2_008",
        "title": "Checkpoint nhịp",
        "goal": "Tổng hợp đen, trắng, nghỉ.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 70 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "checkpoint",
          "prompt": "Checkpoint Rhythm",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [],
              "label": "Nghỉ",
              "duration": 1,
              "rest": true
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 2
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [],
              "label": "Nghỉ",
              "duration": 1,
              "rest": true
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 70,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      }
    ]
  },
  {
    "level": "Level 3 - Luyện ngón tay phải từ thấp đến cao",
    "description": "Các pattern 5 ngón, đổi ngón, độc lập ngón tay phải.",
    "lessons": [
      {
        "id": "rhfd_001",
        "title": "RH 5 ngón C position",
        "goal": "Luyện tay phải 5 ngón đúng vị trí.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "right_finger_drill",
          "prompt": "C position lên xuống",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 86,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "rhfd_002",
        "title": "RH đổi ngón C position",
        "goal": "Luyện độc lập ngón 2-3-4.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 76 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "right_finger_independence",
          "prompt": "Pattern đổi ngón C position",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 86,
          "tempo": 76,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "rhfd_003",
        "title": "RH 5 ngón G position",
        "goal": "Luyện tay phải 5 ngón đúng vị trí.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "right_finger_drill",
          "prompt": "G position lên xuống",
          "sequence": [
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                74
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                74
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 86,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "rhfd_004",
        "title": "RH đổi ngón G position",
        "goal": "Luyện độc lập ngón 2-3-4.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 76 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "right_finger_independence",
          "prompt": "Pattern đổi ngón G position",
          "sequence": [
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                74
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 86,
          "tempo": 76,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "rhfd_005",
        "title": "RH 5 ngón F position",
        "goal": "Luyện tay phải 5 ngón đúng vị trí.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "right_finger_drill",
          "prompt": "F position lên xuống",
          "sequence": [
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                70
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                70
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 86,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "rhfd_006",
        "title": "RH đổi ngón F position",
        "goal": "Luyện độc lập ngón 2-3-4.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 76 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "right_finger_independence",
          "prompt": "Pattern đổi ngón F position",
          "sequence": [
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                70
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                70
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 86,
          "tempo": 76,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "rhfd_007",
        "title": "RH 5 ngón D minor position",
        "goal": "Luyện tay phải 5 ngón đúng vị trí.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "right_finger_drill",
          "prompt": "D minor position lên xuống",
          "sequence": [
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 86,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "rhfd_008",
        "title": "RH đổi ngón D minor position",
        "goal": "Luyện độc lập ngón 2-3-4.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 76 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "right_finger_independence",
          "prompt": "Pattern đổi ngón D minor position",
          "sequence": [
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 86,
          "tempo": 76,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      }
    ]
  },
  {
    "level": "Level 4 - Luyện tay trái & bass nền",
    "description": "Tay trái bass, 5 ngón, giữ nhịp và rải nền.",
    "lessons": [
      {
        "id": "lhfd_001",
        "title": "LH 5 ngón C bass",
        "goal": "Luyện tay trái đều và chắc.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 68 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "left_finger_drill",
          "prompt": "C bass lên xuống",
          "sequence": [
            {
              "notes": [
                48
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                50
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                52
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                53
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                53
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                52
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                50
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 86,
          "tempo": 68,
          "hands": "LH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "lhfd_002",
        "title": "LH bass nhịp C bass",
        "goal": "Giữ nhịp bằng bass tay trái.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "left_bass_pulse",
          "prompt": "Bass pulse C bass",
          "sequence": [
            {
              "notes": [
                48
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 5,
          "passScore": 86,
          "tempo": 72,
          "hands": "LH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "lhfd_003",
        "title": "LH 5 ngón G bass",
        "goal": "Luyện tay trái đều và chắc.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 68 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "left_finger_drill",
          "prompt": "G bass lên xuống",
          "sequence": [
            {
              "notes": [
                43
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                45
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                47
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                50
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                50
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                47
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                45
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                43
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 86,
          "tempo": 68,
          "hands": "LH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "lhfd_004",
        "title": "LH bass nhịp G bass",
        "goal": "Giữ nhịp bằng bass tay trái.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "left_bass_pulse",
          "prompt": "Bass pulse G bass",
          "sequence": [
            {
              "notes": [
                43
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                50
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                43
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                50
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 5,
          "passScore": 86,
          "tempo": 72,
          "hands": "LH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "lhfd_005",
        "title": "LH 5 ngón F bass",
        "goal": "Luyện tay trái đều và chắc.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 68 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "left_finger_drill",
          "prompt": "F bass lên xuống",
          "sequence": [
            {
              "notes": [
                41
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                43
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                45
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                46
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                46
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                45
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                43
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                41
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 86,
          "tempo": 68,
          "hands": "LH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "lhfd_006",
        "title": "LH bass nhịp F bass",
        "goal": "Giữ nhịp bằng bass tay trái.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "left_bass_pulse",
          "prompt": "Bass pulse F bass",
          "sequence": [
            {
              "notes": [
                41
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                41
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 5,
          "passScore": 86,
          "tempo": 72,
          "hands": "LH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "lhfd_007",
        "title": "LH 5 ngón D minor bass",
        "goal": "Luyện tay trái đều và chắc.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 68 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "left_finger_drill",
          "prompt": "D minor bass lên xuống",
          "sequence": [
            {
              "notes": [
                50
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                52
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                53
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                53
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                52
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                50
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 86,
          "tempo": 68,
          "hands": "LH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "lhfd_008",
        "title": "LH bass nhịp D minor bass",
        "goal": "Giữ nhịp bằng bass tay trái.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "left_bass_pulse",
          "prompt": "Bass pulse D minor bass",
          "sequence": [
            {
              "notes": [
                50
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                50
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 5,
          "passScore": 86,
          "tempo": 72,
          "hands": "LH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      }
    ]
  },
  {
    "level": "Level 5 - Hợp âm, chuyển hợp âm, vòng đệm",
    "description": "C/F/G/Am/Dm/Em/G7 và các vòng phổ biến.",
    "lessons": [
      {
        "id": "ch_001",
        "title": "Hợp âm C trưởng",
        "goal": "Bấm C trưởng gọn, đủ nốt.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 60 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "chord_trainer",
          "prompt": "C trưởng",
          "sequence": [
            {
              "notes": [
                60,
                64,
                67
              ],
              "label": "C trưởng",
              "duration": 1
            }
          ],
          "rounds": 8,
          "passScore": 88,
          "tempo": 60,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "ch_002",
        "title": "Hợp âm F trưởng",
        "goal": "Bấm F trưởng gọn, đủ nốt.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 60 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "chord_trainer",
          "prompt": "F trưởng",
          "sequence": [
            {
              "notes": [
                65,
                69,
                72
              ],
              "label": "F trưởng",
              "duration": 1
            }
          ],
          "rounds": 8,
          "passScore": 88,
          "tempo": 60,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "ch_003",
        "title": "Hợp âm G trưởng",
        "goal": "Bấm G trưởng gọn, đủ nốt.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 60 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "chord_trainer",
          "prompt": "G trưởng",
          "sequence": [
            {
              "notes": [
                67,
                71,
                74
              ],
              "label": "G trưởng",
              "duration": 1
            }
          ],
          "rounds": 8,
          "passScore": 88,
          "tempo": 60,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "ch_004",
        "title": "Hợp âm Am",
        "goal": "Bấm Am gọn, đủ nốt.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 60 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "chord_trainer",
          "prompt": "Am",
          "sequence": [
            {
              "notes": [
                57,
                60,
                64
              ],
              "label": "Am",
              "duration": 1
            }
          ],
          "rounds": 8,
          "passScore": 88,
          "tempo": 60,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "ch_005",
        "title": "Hợp âm Dm",
        "goal": "Bấm Dm gọn, đủ nốt.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 60 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "chord_trainer",
          "prompt": "Dm",
          "sequence": [
            {
              "notes": [
                62,
                65,
                69
              ],
              "label": "Dm",
              "duration": 1
            }
          ],
          "rounds": 8,
          "passScore": 88,
          "tempo": 60,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "ch_006",
        "title": "Hợp âm Em",
        "goal": "Bấm Em gọn, đủ nốt.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 60 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "chord_trainer",
          "prompt": "Em",
          "sequence": [
            {
              "notes": [
                64,
                67,
                71
              ],
              "label": "Em",
              "duration": 1
            }
          ],
          "rounds": 8,
          "passScore": 88,
          "tempo": 60,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "ch_007",
        "title": "Hợp âm G7",
        "goal": "Bấm G7 gọn, đủ nốt.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 60 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "chord_trainer",
          "prompt": "G7",
          "sequence": [
            {
              "notes": [
                55,
                65,
                71,
                74
              ],
              "label": "G7",
              "duration": 1
            }
          ],
          "rounds": 8,
          "passScore": 88,
          "tempo": 60,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "ch_008",
        "title": "Vòng C-F-G-C",
        "goal": "Chuyển vòng hợp âm C-F-G-C.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 66 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "chord_progression",
          "prompt": "C-F-G-C",
          "sequence": [
            {
              "notes": [
                60,
                64,
                67
              ],
              "label": "C trưởng",
              "duration": 1
            },
            {
              "notes": [
                65,
                69,
                72
              ],
              "label": "F trưởng",
              "duration": 1
            },
            {
              "notes": [
                67,
                71,
                74
              ],
              "label": "G trưởng",
              "duration": 1
            },
            {
              "notes": [
                60,
                64,
                67
              ],
              "label": "C trưởng",
              "duration": 1
            }
          ],
          "rounds": 4,
          "passScore": 88,
          "tempo": 66,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "ch_009",
        "title": "Vòng C-Am-F-G",
        "goal": "Chuyển vòng hợp âm C-Am-F-G.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 66 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "chord_progression",
          "prompt": "C-Am-F-G",
          "sequence": [
            {
              "notes": [
                60,
                64,
                67
              ],
              "label": "C trưởng",
              "duration": 1
            },
            {
              "notes": [
                57,
                60,
                64
              ],
              "label": "Am",
              "duration": 1
            },
            {
              "notes": [
                65,
                69,
                72
              ],
              "label": "F trưởng",
              "duration": 1
            },
            {
              "notes": [
                67,
                71,
                74
              ],
              "label": "G trưởng",
              "duration": 1
            }
          ],
          "rounds": 4,
          "passScore": 88,
          "tempo": 66,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "ch_010",
        "title": "Vòng Dm-G7-C",
        "goal": "Chuyển vòng hợp âm Dm-G7-C.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 66 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "chord_progression",
          "prompt": "Dm-G7-C",
          "sequence": [
            {
              "notes": [
                62,
                65,
                69
              ],
              "label": "Dm",
              "duration": 1
            },
            {
              "notes": [
                55,
                65,
                71,
                74
              ],
              "label": "G7",
              "duration": 1
            },
            {
              "notes": [
                60,
                64,
                67
              ],
              "label": "C trưởng",
              "duration": 1
            }
          ],
          "rounds": 4,
          "passScore": 88,
          "tempo": 66,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "ch_011",
        "title": "Vòng Em-Am-Dm-G7",
        "goal": "Chuyển vòng hợp âm Em-Am-Dm-G7.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 66 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "chord_progression",
          "prompt": "Em-Am-Dm-G7",
          "sequence": [
            {
              "notes": [
                64,
                67,
                71
              ],
              "label": "Em",
              "duration": 1
            },
            {
              "notes": [
                57,
                60,
                64
              ],
              "label": "Am",
              "duration": 1
            },
            {
              "notes": [
                62,
                65,
                69
              ],
              "label": "Dm",
              "duration": 1
            },
            {
              "notes": [
                55,
                65,
                71,
                74
              ],
              "label": "G7",
              "duration": 1
            }
          ],
          "rounds": 4,
          "passScore": 88,
          "tempo": 66,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      }
    ]
  },
  {
    "level": "Level 6 - Ghép hai tay chuyên sâu",
    "description": "Bass + melody, Alberti, waltz, độc lập hai tay.",
    "lessons": [
      {
        "id": "bh_001",
        "title": "Hai tay: C bass + melody CDE",
        "goal": "Ghép tay trái nền và tay phải giai điệu.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 64 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "two_hand_sync",
          "prompt": "C bass + melody CDE",
          "sequence": [
            {
              "notes": [
                48,
                60
              ],
              "label": "C bass + melody CDE",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "C bass + melody CDE",
              "duration": 1
            },
            {
              "notes": [
                55,
                64
              ],
              "label": "C bass + melody CDE",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "C bass + melody CDE",
              "duration": 1
            },
            {
              "notes": [
                48,
                60
              ],
              "label": "C bass + melody CDE",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 88,
          "tempo": 64,
          "hands": "BH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "bh_002",
        "title": "Hai tay: C-G bass + 5 ngón",
        "goal": "Ghép tay trái nền và tay phải giai điệu.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 66 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "two_hand_sync",
          "prompt": "C-G bass + 5 ngón",
          "sequence": [
            {
              "notes": [
                48,
                60
              ],
              "label": "C-G bass + 5 ngón",
              "duration": 1
            },
            {
              "notes": [
                55,
                62
              ],
              "label": "C-G bass + 5 ngón",
              "duration": 1
            },
            {
              "notes": [
                48,
                64
              ],
              "label": "C-G bass + 5 ngón",
              "duration": 1
            },
            {
              "notes": [
                55,
                65
              ],
              "label": "C-G bass + 5 ngón",
              "duration": 1
            },
            {
              "notes": [
                48,
                67
              ],
              "label": "C-G bass + 5 ngón",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 88,
          "tempo": 66,
          "hands": "BH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "bh_003",
        "title": "Hai tay: F-C bass + melody",
        "goal": "Ghép tay trái nền và tay phải giai điệu.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 68 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "two_hand_sync",
          "prompt": "F-C bass + melody",
          "sequence": [
            {
              "notes": [
                53,
                69
              ],
              "label": "F-C bass + melody",
              "duration": 1
            },
            {
              "notes": [
                60,
                67
              ],
              "label": "F-C bass + melody",
              "duration": 1
            },
            {
              "notes": [
                53,
                65
              ],
              "label": "F-C bass + melody",
              "duration": 1
            },
            {
              "notes": [
                60,
                64
              ],
              "label": "F-C bass + melody",
              "duration": 1
            },
            {
              "notes": [
                53,
                65
              ],
              "label": "F-C bass + melody",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 88,
          "tempo": 68,
          "hands": "BH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "bh_004",
        "title": "Hai tay: G-D bass + melody",
        "goal": "Ghép tay trái nền và tay phải giai điệu.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 70 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "two_hand_sync",
          "prompt": "G-D bass + melody",
          "sequence": [
            {
              "notes": [
                43,
                71
              ],
              "label": "G-D bass + melody",
              "duration": 1
            },
            {
              "notes": [
                50,
                69
              ],
              "label": "G-D bass + melody",
              "duration": 1
            },
            {
              "notes": [
                43,
                67
              ],
              "label": "G-D bass + melody",
              "duration": 1
            },
            {
              "notes": [
                50,
                65
              ],
              "label": "G-D bass + melody",
              "duration": 1
            },
            {
              "notes": [
                43,
                67
              ],
              "label": "G-D bass + melody",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 88,
          "tempo": 70,
          "hands": "BH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "bh_005",
        "title": "Hai tay: Alberti C + melody",
        "goal": "Ghép tay trái nền và tay phải giai điệu.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "two_hand_sync",
          "prompt": "Alberti C + melody",
          "sequence": [
            {
              "notes": [
                48,
                55,
                64
              ],
              "label": "Alberti C + melody",
              "duration": 1
            },
            {
              "notes": [
                52,
                55,
                67
              ],
              "label": "Alberti C + melody",
              "duration": 1
            },
            {
              "notes": [
                48,
                55,
                72
              ],
              "label": "Alberti C + melody",
              "duration": 1
            },
            {
              "notes": [
                52,
                55,
                67
              ],
              "label": "Alberti C + melody",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 88,
          "tempo": 72,
          "hands": "BH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "bh_006",
        "title": "Hai tay: Waltz C-F-G",
        "goal": "Ghép tay trái nền và tay phải giai điệu.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 74 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "two_hand_sync",
          "prompt": "Waltz C-F-G",
          "sequence": [
            {
              "notes": [
                48,
                64
              ],
              "label": "Waltz C-F-G",
              "duration": 1
            },
            {
              "notes": [
                52,
                55
              ],
              "label": "Waltz C-F-G",
              "duration": 1
            },
            {
              "notes": [
                52,
                55
              ],
              "label": "Waltz C-F-G",
              "duration": 1
            },
            {
              "notes": [
                53,
                69
              ],
              "label": "Waltz C-F-G",
              "duration": 1
            },
            {
              "notes": [
                57,
                60
              ],
              "label": "Waltz C-F-G",
              "duration": 1
            },
            {
              "notes": [
                43,
                71
              ],
              "label": "Waltz C-F-G",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 88,
          "tempo": 74,
          "hands": "BH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "bh_ind_001",
        "title": "Độc lập 2 tay C",
        "goal": "Tay trái rải đều, tay phải giai điệu.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 66 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "hand_independence",
          "prompt": "C",
          "sequence": [
            {
              "notes": [
                48,
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                52,
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55,
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                52,
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48,
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                52,
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55,
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                52,
                67
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 66,
          "hands": "BH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "bh_ind_002",
        "title": "Độc lập 2 tay F",
        "goal": "Tay trái rải đều, tay phải giai điệu.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 66 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "hand_independence",
          "prompt": "F",
          "sequence": [
            {
              "notes": [
                53,
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57,
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60,
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57,
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                53,
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57,
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60,
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57,
                64
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 66,
          "hands": "BH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "bh_ind_003",
        "title": "Độc lập 2 tay G",
        "goal": "Tay trái rải đều, tay phải giai điệu.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 66 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "hand_independence",
          "prompt": "G",
          "sequence": [
            {
              "notes": [
                43,
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                47,
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                50,
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                47,
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                43,
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                47,
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                50,
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                47,
                64
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 66,
          "hands": "BH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "bh_ind_004",
        "title": "Độc lập 2 tay Am",
        "goal": "Tay trái rải đều, tay phải giai điệu.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 66 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "hand_independence",
          "prompt": "Am",
          "sequence": [
            {
              "notes": [
                45,
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48,
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                52,
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48,
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                45,
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48,
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                52,
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48,
                64
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 66,
          "hands": "BH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      }
    ]
  },
  {
    "level": "Level 7 - Đọc nốt kiểu giáo trình Méthode Rose",
    "description": "Bài đọc nốt ngắn, tăng dần, không sao chép bản quyền.",
    "lessons": [
      {
        "id": "mr_001",
        "title": "Méthode Rose style 1: đọc nốt ngắn",
        "goal": "Bài đọc nốt nguyên bản theo tiến trình cổ điển.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 66 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "sight_reading",
          "prompt": "Đọc nốt trên khuông",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 88,
          "tempo": 66,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "mr_002",
        "title": "Méthode Rose style 2: đọc nốt ngắn",
        "goal": "Bài đọc nốt nguyên bản theo tiến trình cổ điển.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 68 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "sight_reading",
          "prompt": "Đọc nốt trên khuông",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 88,
          "tempo": 68,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "mr_003",
        "title": "Méthode Rose style 3: đọc nốt ngắn",
        "goal": "Bài đọc nốt nguyên bản theo tiến trình cổ điển.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 70 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "sight_reading",
          "prompt": "Đọc nốt trên khuông",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 88,
          "tempo": 70,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "mr_004",
        "title": "Méthode Rose style 4: đọc nốt ngắn",
        "goal": "Bài đọc nốt nguyên bản theo tiến trình cổ điển.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "sight_reading",
          "prompt": "Đọc nốt trên khuông",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 88,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "mr_005",
        "title": "Méthode Rose style 5: đọc nốt ngắn",
        "goal": "Bài đọc nốt nguyên bản theo tiến trình cổ điển.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 74 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "sight_reading",
          "prompt": "Đọc nốt trên khuông",
          "sequence": [
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 88,
          "tempo": 74,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "mr_006",
        "title": "Méthode Rose style 6: đọc nốt ngắn",
        "goal": "Bài đọc nốt nguyên bản theo tiến trình cổ điển.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 76 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "sight_reading",
          "prompt": "Đọc nốt trên khuông",
          "sequence": [
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 88,
          "tempo": 76,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "mrb_001",
        "title": "Méthode Rose bass 1",
        "goal": "Đọc khóa Fa tay trái.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 62 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "bass_reading",
          "prompt": "Đọc khóa Fa",
          "sequence": [
            {
              "notes": [
                48
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                50
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                52
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                53
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                53
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                52
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                50
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 88,
          "tempo": 62,
          "hands": "LH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "mrb_002",
        "title": "Méthode Rose bass 2",
        "goal": "Đọc khóa Fa tay trái.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 62 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "bass_reading",
          "prompt": "Đọc khóa Fa",
          "sequence": [
            {
              "notes": [
                43
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                45
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                47
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                50
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                47
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                45
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                43
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 88,
          "tempo": 62,
          "hands": "LH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "mrb_003",
        "title": "Méthode Rose bass 3",
        "goal": "Đọc khóa Fa tay trái.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 62 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "bass_reading",
          "prompt": "Đọc khóa Fa",
          "sequence": [
            {
              "notes": [
                41
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                43
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                45
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                45
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                43
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                41
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 88,
          "tempo": 62,
          "hands": "LH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      }
    ]
  },
  {
    "level": "Level 8 - Gam, arpeggio và kỹ thuật chạm phím",
    "description": "Scale, arpeggio, legato, staccato, accent.",
    "lessons": [
      {
        "id": "sc_001",
        "title": "Gam C major tay phải",
        "goal": "Chơi gam lên xuống đều.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "scale_trainer",
          "prompt": "C major",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "scl_001",
        "title": "Gam C major tay trái",
        "goal": "Chơi gam tay trái lên xuống.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 66 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "scale_trainer_left",
          "prompt": "C major",
          "sequence": [
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 66,
          "hands": "LH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "sc_002",
        "title": "Gam G major tay phải",
        "goal": "Chơi gam lên xuống đều.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "scale_trainer",
          "prompt": "G major",
          "sequence": [
            {
              "notes": [
                55
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                59
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                66
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                66
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                59
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "scl_002",
        "title": "Gam G major tay trái",
        "goal": "Chơi gam tay trái lên xuống.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 66 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "scale_trainer_left",
          "prompt": "G major",
          "sequence": [
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                66
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                59
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                59
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                66
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 66,
          "hands": "LH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "sc_003",
        "title": "Gam F major tay phải",
        "goal": "Chơi gam lên xuống đều.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "scale_trainer",
          "prompt": "F major",
          "sequence": [
            {
              "notes": [
                53
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                58
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                58
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                53
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "scl_003",
        "title": "Gam F major tay trái",
        "goal": "Chơi gam tay trái lên xuống.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 66 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "scale_trainer_left",
          "prompt": "F major",
          "sequence": [
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                58
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                53
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                58
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 66,
          "hands": "LH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "sc_004",
        "title": "Gam A minor tay phải",
        "goal": "Chơi gam lên xuống đều.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "scale_trainer",
          "prompt": "A minor",
          "sequence": [
            {
              "notes": [
                57
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                59
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                59
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "scl_004",
        "title": "Gam A minor tay trái",
        "goal": "Chơi gam tay trái lên xuống.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 66 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "scale_trainer_left",
          "prompt": "A minor",
          "sequence": [
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                59
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                59
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 66,
          "hands": "LH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "arp_001",
        "title": "C arpeggio",
        "goal": "Rải hợp âm đều, không gãy tiếng.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 76 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "arpeggio",
          "prompt": "C arpeggio",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 4,
          "passScore": 88,
          "tempo": 76,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "arp_002",
        "title": "F arpeggio",
        "goal": "Rải hợp âm đều, không gãy tiếng.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 76 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "arpeggio",
          "prompt": "F arpeggio",
          "sequence": [
            {
              "notes": [
                53
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                53
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 4,
          "passScore": 88,
          "tempo": 76,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "arp_003",
        "title": "G arpeggio",
        "goal": "Rải hợp âm đều, không gãy tiếng.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 76 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "arpeggio",
          "prompt": "G arpeggio",
          "sequence": [
            {
              "notes": [
                55
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                59
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                59
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 4,
          "passScore": 88,
          "tempo": 76,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "arp_004",
        "title": "Am arpeggio",
        "goal": "Rải hợp âm đều, không gãy tiếng.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 76 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "arpeggio",
          "prompt": "Am arpeggio",
          "sequence": [
            {
              "notes": [
                57
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 4,
          "passScore": 88,
          "tempo": 76,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "tech_001",
        "title": "Legato 5 nốt",
        "goal": "Luyện kỹ thuật biểu cảm cơ bản.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "touch_control",
          "prompt": "Legato 5 nốt",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 86,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo.",
          "articulation": "legato"
        }
      },
      {
        "id": "tech_002",
        "title": "Staccato 5 nốt",
        "goal": "Luyện kỹ thuật biểu cảm cơ bản.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "touch_control",
          "prompt": "Staccato 5 nốt",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 86,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo.",
          "articulation": "staccato"
        }
      },
      {
        "id": "tech_003",
        "title": "Accent phách 1",
        "goal": "Luyện kỹ thuật biểu cảm cơ bản.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "touch_control",
          "prompt": "Accent phách 1",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 86,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo.",
          "articulation": "accent"
        }
      },
      {
        "id": "tech_004",
        "title": "Crescendo mini",
        "goal": "Luyện kỹ thuật biểu cảm cơ bản.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 86% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "touch_control",
          "prompt": "Crescendo mini",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 3,
          "passScore": 86,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo.",
          "articulation": "crescendo"
        }
      }
    ]
  },
  {
    "level": "Level 9 - Bài hát mini và biểu diễn",
    "description": "Các bài ngắn nguyên bản để học như app chuyên nghiệp.",
    "lessons": [
      {
        "id": "song_001",
        "title": "Bài hát mini 1 - Cầu thang âm",
        "goal": "Học qua bài ngắn có chấm điểm.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 74 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "song_mission",
          "prompt": "Bài hát mini 1 - Cầu thang âm",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 74,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "song_002",
        "title": "Bài hát mini 2 - Câu hỏi trả lời",
        "goal": "Học qua bài ngắn có chấm điểm.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 76 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "song_mission",
          "prompt": "Bài hát mini 2 - Câu hỏi trả lời",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 76,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "song_003",
        "title": "Bài hát mini 3 - Ballad chậm",
        "goal": "Học qua bài ngắn có chấm điểm.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 78 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "song_mission",
          "prompt": "Bài hát mini 3 - Ballad chậm",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 78,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "song_004",
        "title": "Bài hát mini 4 - Waltz ngắn",
        "goal": "Học qua bài ngắn có chấm điểm.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 80 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "song_mission",
          "prompt": "Bài hát mini 4 - Waltz ngắn",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                74
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 80,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "song_005",
        "title": "Bài hát mini 5 - Pop C-Am-F-G",
        "goal": "Học qua bài ngắn có chấm điểm.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 82 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "song_mission",
          "prompt": "Bài hát mini 5 - Pop C-Am-F-G",
          "sequence": [
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                74
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 82,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "song_006",
        "title": "Bài hát mini 6 - Folk nguyên bản",
        "goal": "Học qua bài ngắn có chấm điểm.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 84 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "song_mission",
          "prompt": "Bài hát mini 6 - Folk nguyên bản",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 84,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "song_bh_001",
        "title": "Mini 2 tay C",
        "goal": "Bài mini hai tay.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 66 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "song_two_hand",
          "prompt": "Mini 2 tay C",
          "sequence": [
            {
              "notes": [
                48,
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55,
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48,
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55,
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48,
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55,
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48,
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55,
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48,
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55,
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48,
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55,
                67
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 66,
          "hands": "BH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "song_bh_002",
        "title": "Mini 2 tay F",
        "goal": "Bài mini hai tay.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 66 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "song_two_hand",
          "prompt": "Mini 2 tay F",
          "sequence": [
            {
              "notes": [
                53,
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60,
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                53,
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60,
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                53,
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60,
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                53,
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60,
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                53,
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60,
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                53,
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60,
                64
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 66,
          "hands": "BH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "song_bh_003",
        "title": "Mini 2 tay G",
        "goal": "Bài mini hai tay.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 88% ở tempo 66 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "song_two_hand",
          "prompt": "Mini 2 tay G",
          "sequence": [
            {
              "notes": [
                43,
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                50,
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                43,
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                50,
                74
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                43,
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                50,
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                43,
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                50,
                74
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                43,
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                50,
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                43,
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                50,
                74
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 88,
          "tempo": 66,
          "hands": "BH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      }
    ]
  },
  {
    "level": "Level 10 - Luyện ngón nâng cao kiểu Hanon/Czerny",
    "description": "Bài kỹ thuật nguyên bản lấy cảm hứng từ phương pháp luyện ngón cổ điển.",
    "lessons": [
      {
        "id": "advf_001",
        "title": "Hanon style 1",
        "goal": "Luyện kỹ thuật ngón nâng cao nhưng ngắn gọn.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 90% ở tempo 82 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "advanced_finger",
          "prompt": "Hanon style 1",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 4,
          "passScore": 90,
          "tempo": 82,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "advf_002",
        "title": "Hanon style 2",
        "goal": "Luyện kỹ thuật ngón nâng cao nhưng ngắn gọn.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 90% ở tempo 82 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "advanced_finger",
          "prompt": "Hanon style 2",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 4,
          "passScore": 90,
          "tempo": 82,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "advf_003",
        "title": "Hanon style 3",
        "goal": "Luyện kỹ thuật ngón nâng cao nhưng ngắn gọn.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 90% ở tempo 82 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "advanced_finger",
          "prompt": "Hanon style 3",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 4,
          "passScore": 90,
          "tempo": 82,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "advf_004",
        "title": "Hanon style 4",
        "goal": "Luyện kỹ thuật ngón nâng cao nhưng ngắn gọn.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 90% ở tempo 82 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "advanced_finger",
          "prompt": "Hanon style 4",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 4,
          "passScore": 90,
          "tempo": 82,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "advf_005",
        "title": "Czerny style scale burst",
        "goal": "Luyện kỹ thuật ngón nâng cao nhưng ngắn gọn.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 90% ở tempo 82 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "advanced_finger",
          "prompt": "Czerny style scale burst",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 4,
          "passScore": 90,
          "tempo": 82,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "advf_006",
        "title": "Turn exercise",
        "goal": "Luyện kỹ thuật ngón nâng cao nhưng ngắn gọn.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 90% ở tempo 82 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "advanced_finger",
          "prompt": "Turn exercise",
          "sequence": [
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 4,
          "passScore": 90,
          "tempo": 82,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "advf_007",
        "title": "Broken thirds",
        "goal": "Luyện kỹ thuật ngón nâng cao nhưng ngắn gọn.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 90% ở tempo 82 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "advanced_finger",
          "prompt": "Broken thirds",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 4,
          "passScore": 90,
          "tempo": 82,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "advf_008",
        "title": "Repeated note control",
        "goal": "Luyện kỹ thuật ngón nâng cao nhưng ngắn gọn.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 90% ở tempo 82 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "advanced_finger",
          "prompt": "Repeated note control",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 4,
          "passScore": 90,
          "tempo": 82,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "tempo_001",
        "title": "Challenge gam C 60 BPM",
        "goal": "Giữ sạch tiếng khi tăng tốc.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 90% ở tempo 60 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "tempo_challenge",
          "prompt": "C major 60 BPM",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 90,
          "tempo": 60,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "tempo_002",
        "title": "Challenge gam C 80 BPM",
        "goal": "Giữ sạch tiếng khi tăng tốc.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 90% ở tempo 80 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "tempo_challenge",
          "prompt": "C major 80 BPM",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 90,
          "tempo": 80,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "tempo_003",
        "title": "Challenge gam C 100 BPM",
        "goal": "Giữ sạch tiếng khi tăng tốc.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 90% ở tempo 100 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "tempo_challenge",
          "prompt": "C major 100 BPM",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 90,
          "tempo": 100,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "tempo_004",
        "title": "Challenge gam C 120 BPM",
        "goal": "Giữ sạch tiếng khi tăng tốc.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 90% ở tempo 120 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "tempo_challenge",
          "prompt": "C major 120 BPM",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 90,
          "tempo": 120,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      }
    ]
  },
  {
    "level": "Level 11 - Checkpoint và bài thi cuối khóa",
    "description": "Tổng hợp kỹ năng để đo tiến bộ.",
    "lessons": [
      {
        "id": "exam_001",
        "title": "Exam nhập môn",
        "goal": "Bài kiểm tra có điểm chuẩn cao.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 92% ở tempo 72 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "final_exam",
          "prompt": "Exam nhập môn",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 92,
          "tempo": 72,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "exam_002",
        "title": "Exam nhịp",
        "goal": "Bài kiểm tra có điểm chuẩn cao.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 92% ở tempo 74 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "final_exam",
          "prompt": "Exam nhịp",
          "sequence": [
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [],
              "label": "Nghỉ",
              "duration": 1,
              "rest": true
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 2
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                72
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 92,
          "tempo": 74,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "exam_003",
        "title": "Exam hợp âm",
        "goal": "Bài kiểm tra có điểm chuẩn cao.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 92% ở tempo 66 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "final_exam",
          "prompt": "Exam hợp âm",
          "sequence": [
            {
              "notes": [
                60,
                64,
                67
              ],
              "label": "C trưởng",
              "duration": 1
            },
            {
              "notes": [
                65,
                69,
                72
              ],
              "label": "F trưởng",
              "duration": 1
            },
            {
              "notes": [
                67,
                71,
                74
              ],
              "label": "G trưởng",
              "duration": 1
            },
            {
              "notes": [
                57,
                60,
                64
              ],
              "label": "Am",
              "duration": 1
            },
            {
              "notes": [
                55,
                65,
                71,
                74
              ],
              "label": "G7",
              "duration": 1
            },
            {
              "notes": [
                60,
                64,
                67
              ],
              "label": "C trưởng",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 92,
          "tempo": 66,
          "hands": "RH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "exam_004",
        "title": "Exam tay trái",
        "goal": "Bài kiểm tra có điểm chuẩn cao.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 92% ở tempo 70 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "final_exam",
          "prompt": "Exam tay trái",
          "sequence": [
            {
              "notes": [
                48
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                52
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                53
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                57
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                43
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                50
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                47
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                50
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 92,
          "tempo": 70,
          "hands": "LH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "exam_005",
        "title": "Exam hai tay",
        "goal": "Bài kiểm tra có điểm chuẩn cao.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 92% ở tempo 66 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "final_exam",
          "prompt": "Exam hai tay",
          "sequence": [
            {
              "notes": [
                48,
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55,
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48,
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                53,
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55,
                71
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48,
                72
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 92,
          "tempo": 66,
          "hands": "BH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      },
      {
        "id": "exam_006",
        "title": "Final performance",
        "goal": "Bài kiểm tra có điểm chuẩn cao.",
        "theory": [
          "Bài tập được thiết kế để luyện trực tiếp trên khuông nhạc, waterfall, piano ảo hoặc MIDI.",
          "Ưu tiên đúng nốt, đúng ngón, giữ cổ tay mềm rồi mới tăng tốc."
        ],
        "practice": [
          "Bấm Bắt đầu để vào chế độ chấm điểm.",
          "Đánh đúng nốt/hợp âm đang hiện ở ô Cần bấm.",
          "Dùng Nghe mẫu nếu chưa chắc, sau đó luyện lại không dùng mẫu."
        ],
        "mission": "Đạt tối thiểu 92% ở tempo 76 BPM.",
        "coachTips": [
          "Chia nhỏ bài, luyện chậm 3 lần đúng liên tiếp rồi tăng tốc.",
          "Sai nốt nào thì dùng Ôn lỗi để luyện riêng nốt đó."
        ],
        "commonMistakes": [
          "Nhìn tay quá lâu.",
          "Bấm thiếu nốt trong hợp âm.",
          "Tăng tốc khi tay chưa ổn định."
        ],
        "exercise": {
          "type": "final_exam",
          "prompt": "Final performance",
          "sequence": [
            {
              "notes": [
                48,
                60
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                62
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55,
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                60,
                64,
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                69
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                67
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                53,
                65
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                64
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                55,
                74
              ],
              "label": "",
              "duration": 1
            },
            {
              "notes": [
                48,
                72
              ],
              "label": "",
              "duration": 1
            }
          ],
          "rounds": 2,
          "passScore": 92,
          "tempo": 76,
          "hands": "BH",
          "hint": "Bấm phím ảo hoặc MIDI. Đúng nốt sẽ tự sang bước tiếp theo."
        }
      }
    ]
  }
];


// -----------------------------------------------------------------------------
// Méthode Rose Foundation Track
// Original app-ready exercises inspired by the progressive beginner structure of
// classical solfège/piano methods: read-note -> sing-count -> play RH/LH -> two hands.
// Kept in this practice bank so UI files do not need to change when lessons grow.
// -----------------------------------------------------------------------------
const MR = NOTE;
function mrStep(notes, label = "", duration = 1) {
  return { notes: Array.isArray(notes) ? notes : [notes], label, duration };
}
function mrLesson(id, title, goal, sequence, { type = "methode_rose", hands = "RH", tempo = 64, passScore = 90, rounds = 1, prompt = "" } = {}) {
  return {
    id,
    title,
    goal,
    theory: [
      "Đọc tên nốt trước, đếm nhịp bằng miệng, sau đó mới bấm đàn.",
      "Giữ cổ tay mềm, đầu ngón tay tròn, âm đều như hát từng câu nhạc.",
      "Luyện chậm và đúng 3 lần liên tiếp trước khi tăng tốc."
    ],
    practice: [
      "Bấm Bắt đầu để chấm điểm từng nốt/hợp âm.",
      "Đọc nhẩm tên nốt hiển thị trên khuông nhạc.",
      "Dùng Nghe mẫu một lần, sau đó tự chơi bằng phím ảo hoặc MIDI."
    ],
    mission: `Đạt tối thiểu ${passScore}% ở tempo ${tempo} BPM.`,
    coachTips: [
      "Không nhìn tay liên tục; nhìn khuông nhạc rồi cảm nhận vị trí phím.",
      "Nếu sai, dùng Ôn lỗi để luyện lại đúng nốt đang yếu.",
      "Hai tay phải vào cùng thời điểm, không để tay trái kéo chậm tay phải."
    ],
    commonMistakes: [
      "Đếm nhịp không đều.",
      "Bấm phím quá mạnh làm căng cổ tay.",
      "Chưa đọc nốt đã bấm theo trí nhớ."
    ],
    exercise: {
      type,
      prompt: prompt || title,
      sequence,
      rounds,
      passScore,
      tempo,
      hands,
      hint: "Đọc - đếm - bấm. Đúng nốt sẽ tự sang bước tiếp theo."
    }
  };
}

const METHODE_ROSE_FOUNDATION = [
  {
    level: "Méthode Rose 1 - Đọc nốt & 5 ngón tay phải",
    description: "Nền tảng đọc nốt kiểu giáo trình Rose: C-D-E-F-G, câu ngắn, nhịp đều.",
    lessons: [
      mrLesson("mr1_001", "Rose 1: Đọc C-D-E", "Đọc và chơi 3 nốt đầu tay phải.", [mrStep(MR.C4,"C"), mrStep(MR.D4,"D"), mrStep(MR.E4,"E"), mrStep(MR.D4,"D"), mrStep(MR.C4,"C")], { tempo: 60, rounds: 2 }),
      mrLesson("mr1_002", "Rose 2: C-D-E-F", "Mở rộng đến F với ngón 4.", [mrStep(MR.C4,"C"), mrStep(MR.D4,"D"), mrStep(MR.E4,"E"), mrStep(MR.F4,"F"), mrStep(MR.E4,"E"), mrStep(MR.D4,"D"), mrStep(MR.C4,"C")], { tempo: 62, rounds: 2 }),
      mrLesson("mr1_003", "Rose 3: C-D-E-F-G", "Luyện đủ 5 ngón tay phải.", [MR.C4,MR.D4,MR.E4,MR.F4,MR.G4,MR.F4,MR.E4,MR.D4,MR.C4].map((n)=>mrStep(n)), { tempo: 64, rounds: 2 }),
      mrLesson("mr1_004", "Rose 4: Bước lên - bước xuống", "Phân biệt chuyển động liền bậc.", [MR.C4,MR.D4,MR.E4,MR.D4,MR.E4,MR.F4,MR.G4,MR.F4,MR.E4,MR.D4,MR.C4].map((n)=>mrStep(n)), { tempo: 66, rounds: 2 }),
      mrLesson("mr1_005", "Rose 5: Nhảy quãng 3 C-E-G", "Luyện đọc nốt cách bậc.", [MR.C4,MR.E4,MR.G4,MR.E4,MR.C4,MR.D4,MR.F4,MR.G4,MR.F4,MR.D4].map((n)=>mrStep(n)), { tempo: 62, rounds: 2 }),
      mrLesson("mr1_006", "Rose 6: Câu hỏi - câu đáp", "Chơi câu ngắn có kết thúc rõ.", [MR.C4,MR.D4,MR.E4,MR.C4,MR.D4,MR.E4,MR.F4,MR.G4,MR.E4,MR.C4].map((n)=>mrStep(n)), { tempo: 68, rounds: 2 }),
      mrLesson("mr1_007", "Rose 7: Nốt giữ 2 phách", "Giữ âm dài đúng nhịp.", [mrStep(MR.C4,"C",2), mrStep(MR.D4,"D",1), mrStep(MR.E4,"E",1), mrStep(MR.F4,"F",2), mrStep(MR.E4,"E",1), mrStep(MR.D4,"D",1), mrStep(MR.C4,"C",2)], { tempo: 60 }),
      mrLesson("mr1_008", "Rose 8: Nghỉ và vào lại", "Không bấm trong phách nghỉ.", [mrStep(MR.C4,"C"), mrStep([],"nghỉ"), mrStep(MR.D4,"D"), mrStep(MR.E4,"E"), mrStep([],"nghỉ"), mrStep(MR.D4,"D"), mrStep(MR.C4,"C",2)], { tempo: 58 }),
      mrLesson("mr1_009", "Rose 9: Mini melody CDE", "Chơi giai điệu ngắn có lặp motif.", [MR.C4,MR.D4,MR.E4,MR.C4,MR.E4,MR.F4,MR.G4,MR.E4,MR.D4,MR.C4].map((n)=>mrStep(n)), { tempo: 70, rounds: 2 }),
      mrLesson("mr1_010", "Rose 10: Checkpoint tay phải", "Kiểm tra C-D-E-F-G không nhìn tay.", [MR.C4,MR.E4,MR.D4,MR.F4,MR.E4,MR.G4,MR.F4,MR.D4,MR.C4].map((n)=>mrStep(n)), { type: "checkpoint", tempo: 72, passScore: 92, rounds: 2 })
    ]
  },
  {
    level: "Méthode Rose 2 - Tay trái và khóa Fa",
    description: "Tay trái C-G-F, bass đơn giản và phản xạ khóa Fa.",
    lessons: [
      mrLesson("mr2_001", "Rose LH 1: C3-G3", "Luyện bass C-G bằng tay trái.", [MR.C3,MR.G3,MR.C3,MR.G3,MR.C3].map((n)=>mrStep(n)), { hands: "LH", tempo: 58, rounds: 3 }),
      mrLesson("mr2_002", "Rose LH 2: C-D-E", "Đọc nốt thấp liền bậc.", [MR.C3,MR.D3,MR.E3,MR.D3,MR.C3].map((n)=>mrStep(n)), { hands: "LH", tempo: 60, rounds: 3 }),
      mrLesson("mr2_003", "Rose LH 3: C-E-G", "Rải hợp âm C tay trái.", [MR.C3,MR.E3,MR.G3,MR.E3,MR.C3].map((n)=>mrStep(n)), { hands: "LH", tempo: 60, rounds: 3 }),
      mrLesson("mr2_004", "Rose LH 4: F-C", "Làm quen bass F-C.", [MR.F2,MR.C3,MR.F2,MR.C3,MR.F2].map((n)=>mrStep(n)), { hands: "LH", tempo: 58, rounds: 3 }),
      mrLesson("mr2_005", "Rose LH 5: G-D", "Làm quen bass G-D.", [MR.G2,MR.D3,MR.G2,MR.D3,MR.G2].map((n)=>mrStep(n)), { hands: "LH", tempo: 58, rounds: 3 }),
      mrLesson("mr2_006", "Rose LH 6: C-F-G", "Chuyển bass nền tảng.", [MR.C3,MR.F2,MR.G2,MR.C3,MR.G2,MR.F2,MR.C3].map((n)=>mrStep(n)), { hands: "LH", tempo: 62, rounds: 2 }),
      mrLesson("mr2_007", "Rose LH 7: Nốt dài tay trái", "Giữ bass 2 phách đều.", [mrStep(MR.C3,"C",2), mrStep(MR.G3,"G",2), mrStep(MR.F2,"F",2), mrStep(MR.G2,"G",2), mrStep(MR.C3,"C",2)], { hands: "LH", tempo: 56 }),
      mrLesson("mr2_008", "Rose LH 8: Alberti chậm", "Chuẩn bị đệm Alberti bass.", [MR.C3,MR.G3,MR.E3,MR.G3,MR.C3,MR.G3,MR.E3,MR.G3].map((n)=>mrStep(n)), { hands: "LH", tempo: 64, rounds: 2 }),
      mrLesson("mr2_009", "Rose LH 9: Bass câu nhạc", "Tay trái chơi thành câu có kết thúc.", [MR.C3,MR.E3,MR.G3,MR.E3,MR.F2,MR.A2,MR.G2,MR.C3].map((n)=>mrStep(n)), { hands: "LH", tempo: 64, rounds: 2 }),
      mrLesson("mr2_010", "Rose LH 10: Checkpoint khóa Fa", "Kiểm tra tay trái C-F-G.", [MR.C3,MR.G3,MR.F2,MR.A2,MR.G2,MR.D3,MR.C3].map((n)=>mrStep(n)), { type: "checkpoint", hands: "LH", tempo: 66, passScore: 92, rounds: 2 })
    ]
  },
  {
    level: "Méthode Rose 3 - Ghép hai tay cơ bản",
    description: "Tay trái giữ nền, tay phải chơi giai điệu; ưu tiên vào cùng nhịp.",
    lessons: [
      mrLesson("mr3_001", "Rose 2 tay 1: C + melody", "Tay trái C, tay phải C-D-E.", [mrStep([MR.C3,MR.C4],"C+C"), mrStep(MR.D4,"D"), mrStep([MR.C3,MR.E4],"C+E"), mrStep(MR.D4,"D"), mrStep([MR.C3,MR.C4],"C+C")], { hands: "BH", tempo: 54, rounds: 2 }),
      mrLesson("mr3_002", "Rose 2 tay 2: Bass C-G", "Tay trái luân phiên C-G dưới melody.", [mrStep([MR.C3,MR.C4]), mrStep([MR.G3,MR.D4]), mrStep([MR.C3,MR.E4]), mrStep([MR.G3,MR.D4]), mrStep([MR.C3,MR.C4])], { hands: "BH", tempo: 56, rounds: 2 }),
      mrLesson("mr3_003", "Rose 2 tay 3: Melody C-D-E-F-G", "Ghép đủ 5 nốt tay phải.", [mrStep([MR.C3,MR.C4]), mrStep(MR.D4), mrStep([MR.G3,MR.E4]), mrStep(MR.F4), mrStep([MR.C3,MR.G4]), mrStep(MR.E4), mrStep([MR.G3,MR.C4])], { hands: "BH", tempo: 58, rounds: 2 }),
      mrLesson("mr3_004", "Rose 2 tay 4: Bass dài", "Tay trái giữ 2 phách, tay phải đi đều.", [mrStep([MR.C3,MR.C4],2), mrStep(MR.D4), mrStep(MR.E4), mrStep([MR.G2,MR.F4],2), mrStep(MR.E4), mrStep(MR.D4), mrStep([MR.C3,MR.C4],2)], { hands: "BH", tempo: 56 }),
      mrLesson("mr3_005", "Rose 2 tay 5: C-F-G-C", "Chuyển hòa âm đơn giản.", [mrStep([MR.C3,MR.E4]), mrStep(MR.G4), mrStep([MR.F2,MR.A4]), mrStep(MR.C5), mrStep([MR.G2,MR.B4]), mrStep(MR.D5), mrStep([MR.C3,MR.C5])], { hands: "BH", tempo: 60, rounds: 2 }),
      mrLesson("mr3_006", "Rose 2 tay 6: Đồng âm quãng tám", "Cùng tên nốt hai tay.", [mrStep([MR.C3,MR.C4]), mrStep([MR.D3,MR.D4]), mrStep([MR.E3,MR.E4]), mrStep([MR.F3,MR.F4]), mrStep([MR.G3,MR.G4]), mrStep([MR.C3,MR.C4])], { hands: "BH", tempo: 58, rounds: 2 }),
      mrLesson("mr3_007", "Rose 2 tay 7: Trái giữ - phải hát", "Tách vai trò đệm và giai điệu.", [mrStep([MR.C3,MR.C4],2), mrStep(MR.E4), mrStep(MR.G4), mrStep([MR.F2,MR.A4],2), mrStep(MR.G4), mrStep(MR.E4), mrStep([MR.C3,MR.C4],2)], { hands: "BH", tempo: 58 }),
      mrLesson("mr3_008", "Rose 2 tay 8: Hỏi đáp", "Tay phải hỏi, tay trái đáp.", [mrStep(MR.C4),mrStep(MR.D4),mrStep(MR.E4),mrStep(MR.G4),mrStep(MR.C3),mrStep(MR.G2),mrStep(MR.C3),mrStep([MR.C3,MR.C4])], { hands: "BH", tempo: 62, rounds: 2 }),
      mrLesson("mr3_009", "Rose 2 tay 9: Mini étude", "Bài ngắn ghép 2 tay.", [mrStep([MR.C3,MR.E4]), mrStep(MR.G4), mrStep([MR.G3,MR.F4]), mrStep(MR.E4), mrStep([MR.F2,MR.A4]), mrStep(MR.G4), mrStep([MR.G2,MR.B4]), mrStep(MR.D5), mrStep([MR.C3,MR.C5])], { hands: "BH", tempo: 64, rounds: 2 }),
      mrLesson("mr3_010", "Rose 2 tay 10: Checkpoint", "Hoàn thành bài 2 tay cơ bản.", [mrStep([MR.C3,MR.C4]), mrStep([MR.G3,MR.D4]), mrStep([MR.C3,MR.E4]), mrStep([MR.F2,MR.F4]), mrStep([MR.G2,MR.G4]), mrStep([MR.C3,MR.C5])], { type: "checkpoint", hands: "BH", tempo: 66, passScore: 93, rounds: 2 })
    ]
  },
  {
    level: "Méthode Rose 4 - Nhịp, đọc nhanh và bài mini",
    description: "Tập nốt dài/ngắn, nghỉ, câu nhạc mini và checkpoint hoàn chỉnh.",
    lessons: [
      mrLesson("mr4_001", "Rose rhythm 1: Đen - trắng", "Phân biệt 1 phách và 2 phách.", [mrStep(MR.C4,"C",1), mrStep(MR.D4,"D",1), mrStep(MR.E4,"E",2), mrStep(MR.F4,"F",1), mrStep(MR.E4,"E",1), mrStep(MR.D4,"D",2), mrStep(MR.C4,"C",2)], { type: "rhythm", tempo: 60 }),
      mrLesson("mr4_002", "Rose rhythm 2: Nghỉ đen", "Im lặng đúng phách nghỉ.", [mrStep(MR.C4), mrStep([],"nghỉ"), mrStep(MR.D4), mrStep(MR.E4), mrStep([],"nghỉ"), mrStep(MR.F4), mrStep(MR.E4), mrStep(MR.C4, "C", 2)], { type: "rhythm", tempo: 58 }),
      mrLesson("mr4_003", "Rose sight 1: Đọc ngẫu nhiên C-G", "Tăng phản xạ đọc nốt.", [MR.C4,MR.E4,MR.D4,MR.G4,MR.F4,MR.E4,MR.C4,MR.G4,MR.D4,MR.C4].map((n)=>mrStep(n)), { type: "sight_reading", tempo: 72, rounds: 2 }),
      mrLesson("mr4_004", "Rose sight 2: Tay trái ngẫu nhiên", "Đọc nhanh khóa Fa.", [MR.C3,MR.E3,MR.G3,MR.F2,MR.A2,MR.G2,MR.D3,MR.C3].map((n)=>mrStep(n)), { type: "sight_reading", hands: "LH", tempo: 68, rounds: 2 }),
      mrLesson("mr4_005", "Rose mini 1: Câu hát 1", "Chơi câu hát ngắn mượt.", [MR.C4,MR.D4,MR.E4,MR.G4,MR.E4,MR.D4,MR.C4,MR.D4,MR.E4,MR.F4,MR.G4,MR.C5].map((n)=>mrStep(n)), { type: "mini_song", tempo: 76 }),
      mrLesson("mr4_006", "Rose mini 2: Câu hát 2 tay", "Giai điệu kèm bass đơn.", [mrStep([MR.C3,MR.C4]),mrStep(MR.D4),mrStep([MR.G3,MR.E4]),mrStep(MR.G4),mrStep([MR.F2,MR.A4]),mrStep(MR.G4),mrStep([MR.G2,MR.B4]),mrStep(MR.D5),mrStep([MR.C3,MR.C5])], { type: "mini_song", hands: "BH", tempo: 70 }),
      mrLesson("mr4_007", "Rose technique 1: Legato", "Nối tiếng không gãy câu.", [MR.C4,MR.D4,MR.E4,MR.F4,MR.G4,MR.F4,MR.E4,MR.D4,MR.C4].map((n)=>mrStep(n)), { type: "legato", tempo: 74, rounds: 2 }),
      mrLesson("mr4_008", "Rose technique 2: Staccato", "Bật ngón nhẹ, âm ngắn.", [MR.C4,MR.E4,MR.G4,MR.E4,MR.C4,MR.D4,MR.F4,MR.G4].map((n)=>mrStep(n)), { type: "staccato", tempo: 76, rounds: 2 }),
      mrLesson("mr4_009", "Rose final prep", "Ôn trước kiểm tra nền tảng Rose.", [mrStep([MR.C3,MR.C4]), mrStep(MR.D4), mrStep(MR.E4), mrStep([MR.F2,MR.F4]), mrStep(MR.E4), mrStep([MR.G2,MR.D4]), mrStep(MR.C4), mrStep([MR.C3,MR.C4])], { hands: "BH", tempo: 72, rounds: 2 }),
      mrLesson("mr4_010", "Rose Foundation Exam", "Kiểm tra tổng hợp đọc nốt, nhịp và 2 tay.", [mrStep([MR.C3,MR.C4]), mrStep(MR.E4), mrStep([MR.G3,MR.G4]), mrStep(MR.F4), mrStep([MR.F2,MR.A4]), mrStep(MR.G4), mrStep([MR.G2,MR.B4]), mrStep(MR.D5), mrStep([MR.C3,MR.C5],"C",2)], { type: "final_exam", hands: "BH", tempo: 76, passScore: 94, rounds: 2 })
    ]
  }
];



// -----------------------------------------------------------------------------
// v26 Expanded Professional Curriculum Track
// Original generated drills for long-term progression from late beginner to
// advanced self-study. These are short, app-native exercises, not copied songs.
// Focus areas: reading fluency, rhythm, technique, scales, harmony, accompaniment,
// sight-reading, improvisation, repertoire simulation, exam readiness.
// -----------------------------------------------------------------------------
function proSeq(midis, duration = 1) {
  return midis.map((n) => Array.isArray(n) ? mrStep(n, n.map(midiToName).join("+"), duration) : mrStep(n, midiToName(n), duration));
}
function proRest(duration = 1) { return mrStep([], "nghỉ", duration); }
function rotate(arr, n) { return arr.map((_, i) => arr[(i + n) % arr.length]); }
function scaleFrom(root, intervals = [0,2,4,5,7,9,11,12]) { return intervals.map((i) => root + i); }
function triad(root, quality = "maj", inv = 0) {
  const q = quality === "min" ? [0,3,7] : quality === "dim" ? [0,3,6] : quality === "aug" ? [0,4,8] : [0,4,7];
  const notes = q.map((i)=>root+i);
  for (let k = 0; k < inv; k += 1) notes.push(notes.shift() + 12);
  return notes;
}
function seventh(root, quality = "dom", inv = 0) {
  const q = quality === "maj7" ? [0,4,7,11] : quality === "min7" ? [0,3,7,10] : quality === "halfdim" ? [0,3,6,10] : [0,4,7,10];
  const notes = q.map((i)=>root+i);
  for (let k = 0; k < inv; k += 1) notes.push(notes.shift() + 12);
  return notes;
}
function hands(lh, rh, label = "", duration = 1) { return mrStep([lh, rh].flat(), label, duration); }
function proLesson(id, title, goal, sequence, opts = {}) {
  const tempo = Number(opts.tempo || 78);
  const passScore = Number(opts.passScore || 90);
  const handsMode = opts.hands || "BH";
  const type = opts.type || "professional_drill";
  return {
    id,
    title,
    goal,
    theory: opts.theory || [
      "Đọc trước theo cụm, không đọc từng nốt rời.",
      "Giữ pulse ổn định, ưu tiên chính xác trước tốc độ.",
      "Tập chậm từng tay, ghép hai tay sau khi đạt 3 lượt đúng liên tiếp."
    ],
    practice: opts.practice || [
      "Bắt đầu ở 70% tempo mục tiêu.",
      "Loop riêng 2-4 ô nhịp khó trước khi chạy toàn bài.",
      "Chuyển sang Mastery Run khi accuracy ổn định trên 94%."
    ],
    mission: `Đạt tối thiểu ${passScore}% ở tempo ${tempo} BPM, sau đó master ở tempo mục tiêu.`,
    coachTips: opts.coachTips || [
      "Nếu sai cùng một nốt 2 lần, dừng lại luyện nốt đó bằng Ôn lỗi.",
      "Nếu hai tay lệch, giảm tempo 10 BPM và đếm lớn tiếng.",
      "Không tăng tốc khi cổ tay căng hoặc âm không đều."
    ],
    commonMistakes: opts.commonMistakes || [
      "Bấm theo trí nhớ mà không nhìn khuông.",
      "Giữ pedal hoặc nốt quá dài làm rối nhịp.",
      "Tăng tempo trước khi tay trái ổn định."
    ],
    exercise: {
      type,
      prompt: opts.prompt || title,
      sequence,
      rounds: Number(opts.rounds || 1),
      passScore,
      tempo,
      hands: handsMode,
      meter: opts.meter || "4/4",
      hint: opts.hint || "Luyện theo mục tiêu bài. Đúng nốt/hợp âm sẽ tự sang bước tiếp theo."
    },
    curriculum: {
      stage: opts.stage || "expanded-professional-v26",
      family: opts.family || type,
      keywords: opts.keywords || []
    }
  };
}

function buildReadingFluencyLevel() {
  const roots = [60,62,64,65,67,69,71,72,74,76,77,79];
  return {
    level: "Level 12 - Reading Fluency: đọc nốt trung cấp",
    description: "Đọc nhanh trên khóa Sol/Fa, quãng rộng, dấu hóa và ledger line đầu tiên.",
    lessons: roots.map((root, i) => {
      const seq = [root, root+2, root+4, root+7, root+5, root+4, root+2, root, root-5, root-3, root-1, root].map((n, k)=>mrStep(n, midiToName(n), k % 4 === 3 ? 2 : 1));
      return proLesson(`pro_read_${String(i+1).padStart(3,"0")}`, `Reading ${i+1}: cụm ${midiToName(root)} mở rộng`, "Đọc theo cụm thay vì từng nốt.", seq, { type: "sight_reading", hands: root < 60 ? "LH" : "RH", tempo: 76 + i, family: "reading-fluency", keywords: ["reading", "ledger", "interval"] });
    })
  };
}

function buildScaleLevel() {
  const keys = [
    [60,"C major",[0,2,4,5,7,9,11,12]], [67,"G major",[0,2,4,5,7,9,11,12]], [62,"D major",[0,2,4,5,7,9,11,12]], [65,"F major",[0,2,4,5,7,9,10,12]],
    [69,"A minor",[0,2,3,5,7,8,11,12]], [64,"E minor",[0,2,3,5,7,8,11,12]], [70,"Bb major",[0,2,4,5,7,9,10,12]], [57,"A major LH",[0,2,4,5,7,9,11,12]],
    [61,"C# minor",[0,2,3,5,7,8,11,12]], [63,"Eb major",[0,2,4,5,7,9,10,12]], [66,"F# minor",[0,2,3,5,7,8,11,12]], [68,"Ab major",[0,2,4,5,7,9,10,12]]
  ];
  return {
    level: "Level 13 - Scales & Key Fluency: gam và giọng",
    description: "Gam trưởng/thứ, đổi dấu hóa, đều ngón và nhận diện âm chủ.",
    lessons: keys.map(([root, name, intervals], i) => {
      const asc = scaleFrom(root, intervals);
      const desc = [...asc].reverse().slice(1);
      const seq = proSeq([...asc, ...desc], i % 3 === 0 ? 0.5 : 1);
      return proLesson(`pro_scale_${String(i+1).padStart(3,"0")}`, `Scale ${i+1}: ${name}`, `Chơi gam ${name} lên và xuống đều tay.`, seq, { type: "scale_technique", hands: root < 60 ? "LH" : "RH", tempo: 68 + i * 2, passScore: 91, family: "scale-fluency", keywords: ["scale", name] });
    })
  };
}

function buildRhythmLevel() {
  const base = [60,62,64,65,67,69,67,65,64,62,60];
  const patterns = [
    [1,1,2,1,1,2], [0.5,0.5,1,1,0.5,0.5,2], [1.5,0.5,1,2], [0.5,1,0.5,1,1,2],
    [1,proRest(1),1,1,2], [0.5,0.5,0.5,0.5,1,2], [2,1,1,0.5,0.5,1], [0.75,0.25,1,1,2],
    [1,1,1,proRest(1),2], [0.5,0.5,1.5,0.5,1,1], [1,0.5,0.5,2,1], [0.5,proRest(0.5),0.5,0.5,1,2]
  ];
  return {
    level: "Level 14 - Rhythm Lab: tiết tấu và syncopation",
    description: "Nốt móc đơn, nghỉ, chấm dôi, đảo phách và giữ pulse ổn định.",
    lessons: patterns.map((pat, i) => {
      let idx = 0;
      const seq = pat.map((d) => typeof d === "object" ? d : mrStep(base[(idx++) % base.length], midiToName(base[(idx-1) % base.length]), d));
      return proLesson(`pro_rhythm_${String(i+1).padStart(3,"0")}`, `Rhythm ${i+1}: pulse pattern`, "Giữ nhịp đều qua trường độ khác nhau.", seq.concat(seq), { type: "rhythm_lab", hands: "RH", tempo: 62 + i * 3, passScore: 90, family: "rhythm", keywords: ["rhythm", "syncopation"] });
    })
  };
}

function buildChordHarmonyLevel() {
  const roots = [48,53,55,50,57,52,58,51,56,49,54,59];
  const qualities = ["maj","maj","maj","min","min","min","maj","dim","maj","min","min","dim"];
  return {
    level: "Level 15 - Harmony: hợp âm, đảo và vòng hòa âm",
    description: "Triad, inversion, I-IV-V-vi, dominant seventh và chuyển hợp âm mượt.",
    lessons: roots.map((root, i) => {
      const q = qualities[i % qualities.length];
      const inv = i % 3;
      const chord1 = triad(root, q, inv);
      const chord2 = triad(root + 5, i % 2 ? "min" : "maj", (inv + 1) % 3);
      const chord3 = triad(root + 7, "maj", (inv + 2) % 3);
      const seq = [mrStep(chord1, "I", 2), mrStep(chord2, "IV/ii", 2), mrStep(chord3, "V", 2), mrStep(chord1, "I", 2), mrStep(seventh(root+7, "dom", inv%4), "V7", 2), mrStep(chord1, "I", 2)];
      return proLesson(`pro_chord_${String(i+1).padStart(3,"0")}`, `Harmony ${i+1}: ${midiToName(root)} ${q} inversion ${inv}`, "Bấm đủ hợp âm và chuyển vị trí không gãy nhịp.", seq, { type: "chord_progression", hands: "BH", tempo: 58 + i * 2, passScore: 92, family: "harmony", keywords: ["chord", "inversion", "cadence"] });
    })
  };
}

function buildArpeggioLevel() {
  const roots = [48,50,52,53,55,57,59,60,62,64,65,67];
  return {
    level: "Level 16 - Arpeggio & Broken Chords",
    description: "Rải hợp âm, Alberti bass, broken chord hai tay và kiểm soát legato.",
    lessons: roots.map((root, i) => {
      const ch = triad(root, i % 2 ? "min" : "maj");
      const pattern = [ch[0], ch[2], ch[1], ch[2], ch[0]+12, ch[2], ch[1], ch[2]];
      const seq = pattern.concat([...pattern].reverse()).map((n, k)=>mrStep(n, midiToName(n), k % 4 === 0 ? 1 : 0.5));
      return proLesson(`pro_arp_${String(i+1).padStart(3,"0")}`, `Arpeggio ${i+1}: ${midiToName(root)} broken chord`, "Rải hợp âm đều, không dồn ngón ở điểm đổi chiều.", seq, { type: "arpeggio_technique", hands: root < 58 ? "LH" : "RH", tempo: 64 + i * 3, family: "arpeggio", keywords: ["arpeggio", "broken chord"] });
    })
  };
}

function buildTwoHandCoordinationLevel() {
  const roots = [48,53,55,48,45,50,52,47,43,48,55,60];
  return {
    level: "Level 17 - Two-hand Coordination: phối hợp hai tay nâng cao",
    description: "Bass độc lập, giai điệu tay phải, hợp âm đồng thời và đổi vai trò hai tay.",
    lessons: roots.map((root, i) => {
      const rh = scaleFrom(60 + (i % 5), [0,2,4,5,7,5,4,2,0]);
      const bass = [root, root+7, root, root+7, root+5, root+12, root+7, root];
      const seq = rh.map((n, k)=> hands(bass[k % bass.length], n, `LH+RH ${k+1}`, k % 3 === 0 ? 2 : 1));
      return proLesson(`pro_coord_${String(i+1).padStart(3,"0")}`, `Coordination ${i+1}: bass + melody`, "Giữ tay trái ổn định trong khi tay phải hát giai điệu.", seq, { type: "two_hand_coordination", hands: "BH", tempo: 54 + i * 3, passScore: 92, family: "coordination", keywords: ["two hands", "bass", "melody"] });
    })
  };
}

function buildTechniqueEtudeLevel() {
  const starts = [60,61,62,63,64,65,66,67,68,69,70,71];
  return {
    level: "Level 18 - Technique Etudes: Hanon/Czerny inspired",
    description: "Mẫu ngón độc lập, lặp motif, đổi vị trí và kiểm soát âm đều.",
    lessons: starts.map((root, i) => {
      const motif = [0,2,4,5,4,2,0,2,4,7,5,4].map((x)=>root+x);
      const seq = motif.concat(motif.map((n)=>n+12)).map((n, k)=>mrStep(n, midiToName(n), k % 6 === 5 ? 1 : 0.5));
      return proLesson(`pro_tech_${String(i+1).padStart(3,"0")}`, `Technique Étude ${i+1}: motif ${i+1}`, "Tăng độc lập ngón và đều âm trong mẫu lặp.", seq, { type: "hanon_czerny_technique", hands: "RH", tempo: 70 + i * 4, passScore: 91, family: "technique", keywords: ["hanon", "czerny", "finger"] });
    })
  };
}

function buildStyleLevel() {
  const styles = [
    ["Pop Ballad", [48,55,60,64], [60,64,67,72]], ["Waltz 3/4", [48,55,64], [60,64,67]], ["Blues 12-bar mini", [48,53,55], [60,63,65,66,67]],
    ["Bossa pulse", [45,52,57,52], [64,67,71,76]], ["Rock eighths", [40,47,52,47], [64,67,69,71]], ["Neo-classical", [45,52,57,64], [69,72,76,81]],
    ["Minor cinematic", [45,52,57,60], [69,72,76,79]], ["Gospel cadence", [48,53,55,48], [64,69,71,72]], ["Folk drone", [43,55], [62,64,67,69]],
    ["Jazz shell", [48,55], [64,70,74]], ["Latin clave feel", [48,55,48,55], [64,67,69,67]], ["Final style mix", [48,53,55,57], [60,64,67,72]]
  ];
  return {
    level: "Level 19 - Styles & Accompaniment: đệm nhạc hiện đại",
    description: "Pop, waltz, blues, bossa, rock, cinematic, gospel và accompaniment patterns.",
    lessons: styles.map(([name, lh, rh], i) => {
      const seq = [];
      for (let k = 0; k < 8; k += 1) seq.push(hands(lh[k % lh.length], rh[k % rh.length], name, i === 1 ? 1.5 : 1));
      return proLesson(`pro_style_${String(i+1).padStart(3,"0")}`, `Style ${i+1}: ${name}`, `Luyện phong cách ${name} với đệm và giai điệu ngắn.`, seq, { type: "style_accompaniment", hands: "BH", tempo: 60 + i * 4, passScore: 90, meter: i === 1 ? "3/4" : "4/4", family: "style", keywords: ["style", name] });
    })
  };
}

function buildSightReadingLevel() {
  const seeds = [0,1,2,3,4,5,6,7,8,9,10,11];
  return {
    level: "Level 20 - Sight-reading Studio: đọc bài mới mỗi ngày",
    description: "Bài ngắn ít lặp, luyện nhìn trước, nhịp ổn định và không dừng khi sai nhẹ.",
    lessons: seeds.map((seed, i) => {
      const base = 60 + (seed % 7);
      const leaps = [0,2,5,1,7,4,9,2,0,11,7,5].map((x, k)=> base + ((x + seed) % 12) - (k % 5 === 0 ? 12 : 0));
      const seq = leaps.map((n, k)=>mrStep(n, midiToName(n), k % 4 === 2 ? 2 : 1));
      return proLesson(`pro_sight_${String(i+1).padStart(3,"0")}`, `Sight-reading ${i+1}: unknown short score`, "Đọc bài mới không dừng, ưu tiên pulse và hướng giai điệu.", seq, { type: "sight_reading", hands: i % 3 === 0 ? "BH" : "RH", tempo: 58 + i * 3, passScore: 88, family: "sight-reading", keywords: ["sight-reading", "daily"] });
    })
  };
}

function buildPerformanceLevel() {
  const starts = [60,62,64,65,67,69,71,72,59,57,55,53];
  return {
    level: "Level 21 - Mini Repertoire: biểu diễn bài ngắn",
    description: "Bài mini nguyên bản có câu nhạc, cao trào, kết thúc và tiêu chí biểu diễn.",
    lessons: starts.map((root, i) => {
      const melody = [0,2,4,7,9,7,4,2,0,4,7,12,11,7,4,0].map((x)=>root+x);
      const bassRoot = root - 12;
      const seq = melody.map((n, k)=> k % 4 === 0 ? hands(bassRoot + (k % 8 === 0 ? 0 : 7), n, "phrase", 1) : mrStep(n, midiToName(n), k % 7 === 0 ? 2 : 1));
      return proLesson(`pro_rep_${String(i+1).padStart(3,"0")}`, `Mini Repertoire ${i+1}: original étude`, "Chơi liền mạch như một bài biểu diễn ngắn.", seq, { type: "performance_piece", hands: "BH", tempo: 66 + i * 3, passScore: 92, family: "repertoire", keywords: ["performance", "mini piece"] });
    })
  };
}

function buildAdvancedHarmonyLevel() {
  const roots = [48,50,52,53,55,57,59,60,62,64,65,67];
  return {
    level: "Level 22 - Advanced Harmony: seventh chords & voicing",
    description: "Dominant 7, maj7, min7, shell voicing, voice leading và cadence nâng cao.",
    lessons: roots.map((root, i) => {
      const qs = ["dom", "maj7", "min7", "halfdim"];
      const seq = [seventh(root, qs[i%4], i%4), seventh(root+5, qs[(i+1)%4], (i+1)%4), seventh(root+7, "dom", (i+2)%4), seventh(root, qs[i%4], (i+3)%4)].map((ch, k)=>mrStep(ch, `7th ${k+1}`, 2));
      return proLesson(`pro_advharm_${String(i+1).padStart(3,"0")}`, `Advanced Harmony ${i+1}: 7th voicing`, "Chuyển hợp âm 7th mượt, giữ voice leading gần nhất.", seq, { type: "advanced_chords", hands: "BH", tempo: 54 + i * 2, passScore: 92, family: "advanced-harmony", keywords: ["seventh", "voicing"] });
    })
  };
}

function buildExamLevel() {
  const exams = [
    ["Reading Exam", "sight_reading"], ["Rhythm Exam", "rhythm_lab"], ["Scale Exam", "scale_technique"], ["Chord Exam", "chord_progression"],
    ["Two-hand Exam", "two_hand_coordination"], ["Technique Exam", "hanon_czerny_technique"], ["Style Exam", "style_accompaniment"], ["Repertoire Exam", "performance_piece"],
    ["Improvisation Prompt", "improvisation"], ["Accompaniment Exam", "style_accompaniment"], ["Mastery Review", "mastery_review"], ["Advanced Checkpoint", "final_exam"]
  ];
  return {
    level: "Level 23 - Advanced Checkpoints: kiểm tra trình độ cao",
    description: "Các bài kiểm tra tổng hợp để mở khóa lộ trình nâng cao và xác nhận mastery.",
    lessons: exams.map(([name, type], i) => {
      const root = 60 + (i % 6);
      const seq = [hands(root-12, root), mrStep(root+4), hands(root-5, root+7), mrStep(root+9), hands(root-7, root+4), mrStep(root+2), hands(root-12, root+12, "final", 2)];
      return proLesson(`pro_exam_${String(i+1).padStart(3,"0")}`, `Checkpoint ${i+1}: ${name}`, `Kiểm tra tổng hợp: ${name}.`, seq, { type, hands: "BH", tempo: 70 + i * 3, passScore: 94, family: "exam", keywords: ["checkpoint", "exam"] });
    })
  };
}

const PROFESSIONAL_EXPANDED_CURRICULUM_V26 = [
  buildReadingFluencyLevel(),
  buildScaleLevel(),
  buildRhythmLevel(),
  buildChordHarmonyLevel(),
  buildArpeggioLevel(),
  buildTwoHandCoordinationLevel(),
  buildTechniqueEtudeLevel(),
  buildStyleLevel(),
  buildSightReadingLevel(),
  buildPerformanceLevel(),
  buildAdvancedHarmonyLevel(),
  buildExamLevel()
];

PIANO_COURSE.push(...PROFESSIONAL_EXPANDED_CURRICULUM_V26);

function buildIntervalMasteryLevel() {
  const roots = [60,62,64,65,67,69,71,72,59,57,55,53];
  const intervals = [2,3,4,5,7,9,12,10,8,6,11,13];
  return {
    level: "Level 24 - Interval Mastery: quãng và định hướng tay",
    description: "Nhận diện quãng 2-8, nhảy chính xác, chuẩn bị đọc nhạc nâng cao.",
    lessons: roots.map((root, i) => {
      const iv = intervals[i];
      const seq = [root, root+iv, root+2, root+iv-1, root+4, root+iv+2, root, root-iv].map((n,k)=>mrStep(n, midiToName(n), k%3===1?2:1));
      return proLesson(`pro_interval_${String(i+1).padStart(3,"0")}`, `Interval ${i+1}: quãng ${iv}`, "Đọc hướng đi và khoảng cách trước khi bấm.", seq, { type: "interval_reading", hands: i%4===0 ? "BH" : "RH", tempo: 60+i*3, passScore: 91, family: "intervals", keywords: ["interval", "reading"] });
    })
  };
}

function buildPedalLegatoLevel() {
  const roots = [48,50,52,53,55,57,59,60,62,64,65,67];
  return {
    level: "Level 25 - Pedal & Legato Control: nối tiếng sạch",
    description: "Mô phỏng pedal/legato bằng timing nốt: nối câu, không làm đục hòa âm.",
    lessons: roots.map((root, i) => {
      const seq = [hands(root, root+12, "pedal change", 2), mrStep(root+16, "melody", 1), mrStep(root+19, "melody", 1), hands(root+5, root+17, "new harmony", 2), mrStep(root+21, "melody", 1), hands(root+7, root+19, "cadence", 2), hands(root, root+24, "release", 2)];
      return proLesson(`pro_pedal_${String(i+1).padStart(3,"0")}`, `Pedal ${i+1}: clean legato phrase`, "Đổi hòa âm đúng điểm, giữ câu liền mà không nhòe.", seq, { type: "legato_pedal", hands: "BH", tempo: 52+i*2, passScore: 92, family: "pedal-legato", keywords: ["pedal", "legato"] });
    })
  };
}

function buildLeftHandIndependenceLevel() {
  const roots = [36,38,40,41,43,45,47,48,50,52,53,55];
  return {
    level: "Level 26 - Left Hand Independence: tay trái độc lập",
    description: "Bass, ostinato, Alberti, broken octaves; tay phải vẫn giữ melody.",
    lessons: roots.map((root, i) => {
      const ost = [root, root+7, root+12, root+7, root+5, root+12, root+7, root+12];
      const rh = [root+24, root+26, root+28, root+31, root+29, root+28, root+26, root+24];
      const seq = ost.map((lh,k)=>hands(lh, rh[k], "independence", k%4===3?2:1));
      return proLesson(`pro_lh_ind_${String(i+1).padStart(3,"0")}`, `LH Independence ${i+1}: ostinato + melody`, "Tay trái chạy đều trong khi tay phải không bị kéo nhịp.", seq, { type: "left_hand_independence", hands: "BH", tempo: 56+i*3, passScore: 92, family: "left-hand", keywords: ["left hand", "ostinato"] });
    })
  };
}

function buildRightHandArticulationLevel() {
  const roots = [60,61,62,63,64,65,66,67,68,69,70,71];
  return {
    level: "Level 27 - Right Hand Articulation: legato, staccato, accent",
    description: "Mẫu tay phải với nhịp ngắn/dài để kiểm soát khớp ngón và accent.",
    lessons: roots.map((root, i) => {
      const seq = [root,root+2,root+4,root+7,root+4,root+2,root,root+5,root+9,root+12,root+9,root+5].map((n,k)=>mrStep(n, midiToName(n), k%2?0.5:1));
      return proLesson(`pro_rh_art_${String(i+1).padStart(3,"0")}`, `Articulation ${i+1}: touch pattern`, "Đổi chạm phím rõ mà vẫn giữ pulse.", seq, { type: "articulation_technique", hands: "RH", tempo: 72+i*3, passScore: 91, family: "articulation", keywords: ["legato", "staccato", "accent"] });
    })
  };
}

function buildTranspositionLevel() {
  const roots = [60,62,64,65,67,69,70,72,59,57,55,53];
  return {
    level: "Level 28 - Transposition: chuyển giọng và tư duy theo bậc",
    description: "Một motif được chuyển qua nhiều giọng để luyện ear + theory + keyboard map.",
    lessons: roots.map((root, i) => {
      const motif = [0,2,4,2,0,5,7,5,4,2,0].map((x)=>root+x);
      const seq = motif.map((n,k)=>mrStep(n, `${midiToName(n)} (${k+1})`, k%5===4?2:1));
      return proLesson(`pro_transpose_${String(i+1).padStart(3,"0")}`, `Transpose ${i+1}: motif in ${midiToName(root)}`, "Nhận cùng một motif trong giọng mới.", seq, { type: "transposition", hands: i%3===0?"BH":"RH", tempo: 62+i*2, passScore: 90, family: "transposition", keywords: ["transpose", "key"] });
    })
  };
}

function buildImprovisationPromptLevel() {
  const roots = [48,50,52,53,55,57,59,60,62,64,65,67];
  return {
    level: "Level 29 - Creative Lab: ứng tấu có kiểm soát",
    description: "Prompt ngắn để luyện tạo câu, call-response, target notes và kết câu.",
    lessons: roots.map((root, i) => {
      const scale = scaleFrom(root+12, i%2?[0,3,5,7,10,12]:[0,2,4,7,9,12]);
      const seq = [hands(root, scale[0], "target 1"), mrStep(scale[1]), mrStep(scale[2]), hands(root+7, scale[3], "target 2"), mrStep(scale[4]), proRest(1), hands(root, scale.at(-1), "resolve", 2)];
      return proLesson(`pro_creative_${String(i+1).padStart(3,"0")}`, `Creative ${i+1}: call-response target notes`, "Tạo câu ngắn quanh nốt mục tiêu và kết về âm chủ.", seq, { type: "improvisation", hands: "BH", tempo: 58+i*3, passScore: 88, family: "creative", keywords: ["improvisation", "call response"] });
    })
  };
}

function buildReadingAdvancedLevel() {
  const roots = [72,74,76,77,79,81,83,84,60,62,64,65];
  return {
    level: "Level 30 - Advanced Reading: ledger, accidentals, dense notation",
    description: "Đọc nốt cao/thấp, chromatic passing tones và cụm dày hơn.",
    lessons: roots.map((root, i) => {
      const chroma = [0,1,2,4,3,5,7,6,8,9,11,12].map((x)=>root+x-(i>7?12:0));
      const seq = chroma.map((n,k)=>mrStep(n, midiToName(n), k%6===5?2:0.5));
      return proLesson(`pro_advread_${String(i+1).padStart(3,"0")}`, `Advanced Reading ${i+1}: chromatic cluster`, "Đọc dấu hóa và quãng nhỏ không bị nhầm phím đen.", seq, { type: "advanced_sight_reading", hands: i%2?"RH":"LH", tempo: 60+i*2, passScore: 90, family: "advanced-reading", keywords: ["chromatic", "accidentals"] });
    })
  };
}

function buildExamPrepLevel() {
  const roots = [48,50,52,53,55,57,59,60,62,64,65,67];
  return {
    level: "Level 31 - Exam Prep: graded piano readiness",
    description: "Bài kiểm tra theo tiêu chí: đọc, nhịp, kỹ thuật, hợp âm, biểu diễn.",
    lessons: roots.map((root, i) => {
      const seq = [hands(root, root+12), mrStep(root+14, "read"), mrStep(root+16, "read"), hands(root+5, root+17), mrStep(root+19), hands(root+7, root+23), mrStep(root+21), hands(root, root+24, "finish", 2)];
      return proLesson(`pro_exam_prep_${String(i+1).padStart(3,"0")}`, `Exam Prep ${i+1}: readiness run`, "Chạy bài kiểm tra ngắn với tiêu chí pass/master cao hơn.", seq, { type: "exam_prep", hands: "BH", tempo: 68+i*3, passScore: 94, family: "exam-prep", keywords: ["exam", "readiness"] });
    })
  };
}

function buildRepertoireDevelopmentLevel() {
  const roots = [60,62,64,65,67,69,71,72,59,57,55,53];
  return {
    level: "Level 32 - Repertoire Builder: phát triển câu nhạc dài",
    description: "Bài nguyên bản dài hơn: motif A/B, cadence, phrase shaping và memory checkpoints.",
    lessons: roots.map((root, i) => {
      const a = [0,2,4,7,4,2,0,2].map((x)=>root+x);
      const b = [5,7,9,12,11,9,7,4].map((x)=>root+x);
      const seq = [...a, ...b, ...a.slice(0,4), root+12].map((n,k)=> k%4===0 ? hands(root-12+(k%8?7:0), n, "phrase", 1) : mrStep(n, midiToName(n), k%8===7?2:1));
      return proLesson(`pro_repertoire_${String(i+1).padStart(3,"0")}`, `Repertoire Builder ${i+1}: phrase A/B`, "Ghép câu A/B và giữ cấu trúc bài rõ ràng.", seq, { type: "repertoire_builder", hands: "BH", tempo: 62+i*3, passScore: 93, family: "repertoire-builder", keywords: ["repertoire", "phrase"] });
    })
  };
}

function buildMasteryCapstoneLevel() {
  const roots = [48,50,52,53,55,57,59,60,62,64,65,67];
  return {
    level: "Level 33 - Mastery Capstone: trình độ cao tổng hợp",
    description: "Capstone tổng hợp toàn bộ kỹ năng: đọc, rhythm, two-hand, harmony, technique, performance.",
    lessons: roots.map((root, i) => {
      const seq = [hands(root, root+12), mrStep(root+16, "melody", 0.5), mrStep(root+19, "melody", 0.5), hands(root+5, root+17, "IV"), mrStep(root+21, "melody"), hands(root+7, root+23, "V7"), mrStep(root+19, "resolve"), hands(root, root+24, "I", 2), mrStep(seventh(root, i%2?"min7":"maj7", i%4), "color", 2)];
      return proLesson(`pro_capstone_${String(i+1).padStart(3,"0")}`, `Capstone ${i+1}: academy mastery run`, "Hoàn thành bài tổng hợp như một performance kiểm tra trình độ.", seq, { type: "capstone_mastery", hands: "BH", tempo: 70+i*3, passScore: 95, family: "capstone", keywords: ["mastery", "capstone"] });
    })
  };
}

const PROFESSIONAL_DEEP_CURRICULUM_V26 = [
  buildIntervalMasteryLevel(),
  buildPedalLegatoLevel(),
  buildLeftHandIndependenceLevel(),
  buildRightHandArticulationLevel(),
  buildTranspositionLevel(),
  buildImprovisationPromptLevel(),
  buildReadingAdvancedLevel(),
  buildExamPrepLevel(),
  buildRepertoireDevelopmentLevel(),
  buildMasteryCapstoneLevel()
];

PIANO_COURSE.push(...PROFESSIONAL_DEEP_CURRICULUM_V26);


PIANO_COURSE.unshift(...METHODE_ROSE_FOUNDATION);

export const COURSE_TOTAL_LESSONS = PIANO_COURSE.reduce((sum, level) => sum + level.lessons.length, 0);
