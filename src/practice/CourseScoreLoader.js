// src/practice/CourseScoreLoader.js
// One responsibility: convert a course lesson into a safe MusicXML load payload.
import { buildLessonMusicXml } from "./PianoCourse.js";

export function createCourseScorePayload(lesson) {
  if (!lesson) return null;
  const xml = buildLessonMusicXml(lesson);
  return {
    xml,
    title: `🎓 ${lesson.title}`,
    status: "Đang học bài luyện tập - không dùng bản nhạc thư viện",
    log: `COURSE SCORE LOAD: ${lesson.title}`,
    isCourseScore: true
  };
}

export function isCourseScoreTitle(title = "") {
  return String(title || "").startsWith("🎓");
}
