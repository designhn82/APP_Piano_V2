// src/ui/AcademyDashboardPanel.jsx
// v27: Academy dashboard with collapsible pro sections.

import React, { useMemo, useState } from "react";
import { buildWorldClassAcademyDashboard } from "../practice/CourseAcademyEngine.js";
import { getCourseProgressSummary } from "../practice/CourseProgressStore.js";
import { PIANO_COURSE, courseWrongBankKey } from "../practice/PianoCourse.js";

function readJson(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; }
}

function MiniBar({ value = 0 }) {
  const safe = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className="academy-mini-bar"><span style={{ width: `${safe}%` }} /></div>
  );
}

function StatCard({ title, value, sub }) {
  return <div className="academy-stat-card"><b>{value}</b><span>{title}</span>{sub && <small>{sub}</small>}</div>;
}

function AcademyCollapse({ title, meta, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className={`academy-panel-card academy-collapse-card ${open ? "open" : "closed"}`}>
      <button type="button" className="academy-collapse-head" onClick={() => setOpen((x) => !x)}>
        <b>{open ? "▾" : "▸"} {title}</b>
        {meta && <span>{meta}</span>}
      </button>
      {open && <div className="academy-collapse-body">{children}</div>}
    </section>
  );
}

export default function AcademyDashboardPanel({
  course = PIANO_COURSE,
  onSelectLesson = () => {},
  onStartLesson = () => {},
  compact = false
}) {
  const summary = useMemo(() => getCourseProgressSummary(course), [course]);
  const wrongBank = useMemo(() => readJson(courseWrongBankKey(), []), []);
  const reports = useMemo(() => readJson("piano.practice.reports.v20", []), []);
  const academy = useMemo(() => buildWorldClassAcademyDashboard(course, summary.progress || {}, { wrongBank, reports, minutes: 25 }), [course, summary.progress, wrongBank, reports]);
  const recommended = academy.recommendation?.recommendedLesson;
  const denseLimit = compact ? 4 : 10;
  const [showAdvanced, setShowAdvanced] = useState(!compact);

  return (
    <div className="academy-dashboard-v23 academy-dashboard-v27">
      <div className="academy-hero">
        <div>
          <div className="academy-kicker">World-class Academy v27</div>
          <h3>🎓 Lộ trình học piano chuyên nghiệp</h3>
          <p>409 bài học, skill tree, mastery gate, weakness recommendation và dashboard dạng academy có thể thu gọn.</p>
        </div>
        <div className="academy-rank">{academy.academyLevel}</div>
      </div>

      <div className="academy-stat-grid">
        <StatCard title="Bài đã qua" value={`${academy.passed}/${academy.totalLessons}`} sub={`${academy.progressPercent}% course`} />
        <StatCard title="Mastered" value={academy.mastered} sub={`${academy.masteryPercent}% mastery`} />
        <StatCard title="Đã mở khóa" value={academy.unlocked} sub="theo prerequisite" />
        <StatCard title="Kỹ năng yếu nhất" value={academy.weakness.primaryWeakness?.label || "—"} sub={academy.weakness.primaryWeakness ? `${academy.weakness.primaryWeakness.severity}% cần chú ý` : "chưa có dữ liệu lỗi"} />
      </div>

      <AcademyCollapse title="🏛️ Academy Executive Summary" meta="mở nhanh" defaultOpen={!compact}>
        <div className="academy-summary-list">
          {(academy.executiveSummary || []).map((line, i) => <div key={i}>{line}</div>)}
        </div>
      </AcademyCollapse>

      <section className="academy-panel-card academy-recommendation">
        <div className="academy-panel-title">
          <b>🎯 Bài nên tập tiếp</b>
          {recommended && <button onClick={() => onStartLesson(recommended)}>Luyện ngay</button>}
        </div>
        {recommended ? (
          <>
            <div className="academy-reco-title">{recommended.title}</div>
            <div className="academy-reco-meta">
              <span>{recommended.level}</span>
              <span>{recommended.professional?.difficultyLabel}</span>
              <span>{recommended.professional?.skillLabels?.slice(0, 3).join(", ")}</span>
            </div>
            <div className="academy-reasons">
              {(academy.recommendation.reasons || []).map((reason, i) => <span key={i}>{reason}</span>)}
            </div>
            <div className="academy-actions">
              <button onClick={() => onSelectLesson(recommended)}>Chọn bài</button>
              <button onClick={() => onStartLesson(recommended)}>Bắt đầu Wait Mode</button>
            </div>
          </>
        ) : <div className="mini-status">Course đã hoàn tất.</div>}
      </section>

      {compact && (
        <button
          type="button"
          className="academy-advanced-toggle"
          onClick={() => setShowAdvanced((x) => !x)}
        >
          {showAdvanced ? "Ẩn phân tích Academy nâng cao" : "Mở phân tích Academy nâng cao"}
        </button>
      )}

      {(!compact || showAdvanced) && (
        <>
      {academy.activeMasteryGate && (
        <AcademyCollapse title="🚪 Mastery Gate bài tiếp theo" meta={academy.activeMasteryGate.nextGate} defaultOpen={!compact}>
          <div className="academy-gate-list">
            {academy.activeMasteryGate.checks.map((check) => (
              <div key={check.id} className={check.ok ? "ok" : "wait"}><span>{check.ok ? "✅" : "◻️"} {check.label}</span><b>{check.value}</b></div>
            ))}
          </div>
        </AcademyCollapse>
      )}

      <AcademyCollapse title="🎼 Competency Matrix" meta="chuẩn đào tạo" defaultOpen={false}>
        <div className="academy-competency-grid">
          {(academy.competency?.domains || []).map((domain) => (
            <div key={domain.id} className="academy-competency-card">
              <div><b>{domain.label}</b><span>{domain.level}</span></div>
              <MiniBar value={domain.health} />
              <small>Health {domain.health}% · Avg {domain.avgAccuracy}% · Gap {domain.gap}%</small>
            </div>
          ))}
        </div>
      </AcademyCollapse>

      <AcademyCollapse title="🧠 Skill Tree" meta={`${academy.skillTree.nodes.length} nhóm kỹ năng`} defaultOpen={false}>
        <div className="academy-skill-grid">
          {academy.skillTree.nodes.map((skill) => (
            <div key={skill.id} className={`academy-skill-node risk-${skill.risk}`}>
              <div className="academy-skill-head"><b>{skill.label}</b><span>{skill.health}%</span></div>
              <MiniBar value={skill.health} />
              <div className="academy-skill-meta">
                <span>Qua {skill.passed}/{skill.total}</span>
                <span>Master {skill.mastered}</span>
                <span>Avg {skill.avgAccuracy || 0}%</span>
              </div>
            </div>
          ))}
        </div>
      </AcademyCollapse>

      <AcademyCollapse title="⚠️ Weakness Map" meta="gợi ý theo lỗi thật" defaultOpen={false}>
        {academy.weakness.items.length ? (
          <div className="academy-weakness-list">
            {academy.weakness.items.slice(0, denseLimit).map((item) => (
              <div key={item.skill} className="academy-weakness-item">
                <div><b>{item.label}</b><span>{item.severity}%</span></div>
                <MiniBar value={item.severity} />
                <small>{item.reasons[0] || "Cần luyện thêm để ổn định."}</small>
                {item.topWrongNotes?.length ? <small>Nốt hay sai: {item.topWrongNotes.map((n) => `${n.label}×${n.count}`).join(", ")}</small> : null}
              </div>
            ))}
          </div>
        ) : <div className="mini-status">Chưa đủ dữ liệu lỗi. Hãy luyện vài bài để hệ thống cá nhân hóa gợi ý.</div>}
      </AcademyCollapse>

      <AcademyCollapse title="🗺️ Learning Path" meta={`${academy.learningPath.totalLevels} level`} defaultOpen={false}>
        <div className="academy-path-list">
          {academy.learningPath.levels.slice(0, compact ? 8 : 37).map((level) => (
            <div key={level.level} className="academy-path-level">
              <div><b>{level.level}</b><span>{level.passed}/{level.total}</span></div>
              <MiniBar value={level.percent} />
              <small>Mastery {level.masteryPercent}% · khóa {level.locked}</small>
            </div>
          ))}
        </div>
      </AcademyCollapse>

      <AcademyCollapse title="🩺 Weakness Prescription" meta="tự động" defaultOpen={false}>
        <div className="academy-prescription-list">
          {(academy.prescription?.blocks || []).slice(0, compact ? 4 : 8).map((block) => (
            <div key={block.id}><b>{block.minutes}’</b><span>{block.title}</span><small>{block.instruction}</small></div>
          ))}
        </div>
      </AcademyCollapse>

      <AcademyCollapse title="📆 7-Day Learning Roadmap" meta="adaptive" defaultOpen={false}>
        <div className="academy-roadmap-list">
          {(academy.roadmap?.days || []).slice(0, compact ? 4 : 7).map((day) => (
            <div key={day.day}><b>{day.day}</b><span>{day.title}</span><small>{day.minutes}’ · {day.focus}</small></div>
          ))}
        </div>
      </AcademyCollapse>

      <AcademyCollapse title="📅 Today Plan 25 phút" meta="adaptive" defaultOpen={compact}>
        <div className="academy-plan-list">
          {academy.dailyPlan.blocks.map((block) => (
            <div key={block.id}><b>{block.minutes}’</b><span>{block.title}</span></div>
          ))}
        </div>
      </AcademyCollapse>
        </>
      )}
    </div>
  );
}
