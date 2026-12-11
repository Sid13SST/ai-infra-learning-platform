import { useMemo, useState } from 'react';
import { useApp } from '../store/state';
import { makePlan, summarise } from '../store/selectors';
import { topics, modules, topicById } from '../data/curriculum';
import { lessons } from '../data/lessons';
import { projects } from '../data/projects';
import { interviewCategories } from '../data/interview';
import { fmtShort, todayIso, daysBetween, addDays } from '../store/dates';
import { Bar, Card, MasteryBadge, Pill, Stat } from '../components/ui';
import { computeLevel, LEVEL_SHORT } from '../store/mastery';

export function Analytics() {
  const { state } = useApp();
  const plan = useMemo(() => makePlan(state), [state.settings]);
  const summary = useMemo(() => summarise(state, plan), [state]);
  const today = todayIso();
  const [moduleFilter, setModuleFilter] = useState('all');

  const exerciseStats = useMemo(() => {
    let total = 0;
    let done = 0;
    let needsWork = 0;
    const outstanding: { topicId: string; title: string; open: number }[] = [];
    for (const lesson of lessons) {
      const topic = topicById.get(lesson.topicId);
      if (!topic) continue;
      let open = 0;
      lesson.exercises.forEach((_, index) => {
        total += 1;
        const status = state.exercises[`${lesson.topicId}#${index}`]?.status;
        if (status === 'done') done += 1;
        else if (status === 'needs-work') {
          needsWork += 1;
          open += 1;
        } else {
          open += 1;
        }
      });
      if (open > 0) outstanding.push({ topicId: lesson.topicId, title: topic.title, open });
    }
    return { total, done, needsWork, outstanding: outstanding.sort((a, b) => b.open - a.open).slice(0, 5) };
  }, [state.exercises]);

  const projectStats = useMemo(() => {
    const rows = projects.map((project) => {
      const progress = state.projects[project.id];
      const done = project.milestones.filter((m) => progress?.milestones[m.id]?.done).length;
      return { id: project.id, title: project.title, done, total: project.milestones.length };
    });
    const done = rows.reduce((sum, row) => sum + row.done, 0);
    const total = rows.reduce((sum, row) => sum + row.total, 0);
    return { rows, done, total };
  }, [state.projects]);

  const topicRows = useMemo(
    () => topics
      .filter((topic) => moduleFilter === 'all' || topic.module === moduleFilter)
      .map((topic) => {
        const tp = state.topics[topic.id];
        return {
          topic,
          level: computeLevel(tp),
          attempts: tp?.quizAttempts ?? 0,
          accuracy: tp && tp.quizAttempts > 0 ? tp.quizCorrect / tp.quizAttempts : null,
          assessment: tp?.assessment,
          exercises: lessons.find((l) => l.topicId === topic.id)
            ?.exercises.map((_, index) => state.exercises[`${topic.id}#${index}`]?.status ?? 'open') ?? [],
        };
      }),
    [state.topics, state.exercises, moduleFilter],
  );

  const levelCounts = [0, 1, 2, 3, 4, 5].map((level) => ({
    level,
    count: topics.filter((t) => computeLevel(state.topics[t.id]) === level).length,
  }));

  const weeksLogged = Array.from({ length: 8 }, (_, i) => {
    const start = addDays(today, -7 * (7 - i));
    let minutes = 0;
    for (let d = 0; d < 7; d++) minutes += state.studyLog[addDays(start, d)] ?? 0;
    return { label: fmtShort(start), minutes };
  });

  const mockByCategory = interviewCategories.map((category) => {
    const list = state.mocks.filter((mock) => mock.category === category.title);
    return {
      title: category.title,
      count: list.length,
      avg: list.length === 0 ? null : Math.round((list.reduce((sum, mock) => sum + mock.selfScore, 0) / list.length) * 10) / 10,
    };
  });

  return (
    <div className="main-wide">
      <div className="topbar">
        <div>
          <div className="eyebrow">Progress tracker</div>
          <h1>Analytics</h1>
          <div className="sub">Every number here is computed from your own answers, assessments, exercises, projects and study log.</div>
        </div>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <Stat label="Overall completion" value={`${summary.completionPct}%`} sub={`${summary.mastered} of ${summary.total} topics at implement level`} tone="accent" />
        <Stat label="Assessment average" value={summary.assessmentAvg === null ? '-' : `${summary.assessmentAvg}%`} sub={`${summary.assessmentsTaken} assessments taken`} tone="teal" />
        <Stat label="Revision backlog" value={summary.due} sub="topics due now" tone={summary.due > 3 ? 'warn' : ''} />
        <Stat label="Overdue weeks" value={summary.overdueWeeks.length} sub="deadline passed with unfinished topics" tone={summary.overdueWeeks.length ? 'danger' : 'ok'} />
      </div>

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <Stat
          label="Coding exercises"
          value={`${exerciseStats.done}/${exerciseStats.total}`}
          sub={exerciseStats.needsWork ? `${exerciseStats.needsWork} need another pass` : 'all solved so far'}
          tone={exerciseStats.total > 0 && exerciseStats.done === exerciseStats.total ? 'ok' : ''}
        />
        <Stat label="Project milestones" value={`${projectStats.done}/${projectStats.total}`} sub={`${projects.length} projects tracked`} tone="teal" />
        <Stat label="Quiz accuracy" value={summary.quizAttempts ? `${Math.round((summary.quizCorrect / summary.quizAttempts) * 100)}%` : '-'} sub={`${summary.quizAttempts} answers recorded`} />
        <Stat label="Study time this week" value={`${Math.round(summary.weeklyMinutes / 60)}h`} sub={`target ${Math.round(summary.targetMinutes / 60)}h`} tone={summary.weeklyMinutes >= summary.targetMinutes ? 'ok' : ''} />
      </div>

      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <Card title="Module mastery">
          <div className="stack">
            {summary.moduleMastery.map((module) => (
              <div key={module.id}>
                <div className="row-between">
                  <span className="small">{module.id}. {module.name}</span>
                  <span className="tiny mono dim">{module.pct}% / weight {module.weight}%</span>
                </div>
                <Bar value={module.pct} />
              </div>
            ))}
          </div>
        </Card>

        <div className="stack">
          <Card title="Mastery distribution">
            <div className="stack">
              {levelCounts.map((row) => (
                <div key={row.level}>
                  <div className="row-between">
                    <span className="small">{LEVEL_SHORT[row.level]}</span>
                    <span className="tiny mono dim">{row.count}</span>
                  </div>
                  <Bar value={(row.count / topics.length) * 100} tone={row.level >= 4 ? 'ok' : row.level >= 2 ? 'teal' : ''} />
                </div>
              ))}
            </div>
          </Card>

          <Card title="Project milestones">
            <div className="stack">
              {projectStats.rows.map((row) => (
                <div key={row.id}>
                  <div className="row-between">
                    <span className="small">{row.title}</span>
                    <span className="tiny mono dim">{row.done}/{row.total}</span>
                  </div>
                  <Bar value={(row.done / row.total) * 100} tone="teal" />
                </div>
              ))}
            </div>
            <a className="btn sm" href="#/projects" style={{ textDecoration: 'none', marginTop: 10, display: 'inline-block' }}>Open project tracker</a>
          </Card>
        </div>
      </div>

      <div className="grid grid-2" style={{ marginTop: 16 }}>
        <Card title="Weak topics (below 70% accuracy)">
          {summary.weakTopics.length === 0 ? (
            <p className="small dim">No topic is below 70% yet. Answer at least three questions per topic for this to be meaningful.</p>
          ) : (
            <div className="stack">
              {summary.weakTopics.map((weak) => (
                <div key={weak.topicId}>
                  <div className="row-between">
                    <a className="small" href={`#/topic/${weak.topicId}`}>{weak.title}</a>
                    <span className="tiny mono">{Math.round(weak.accuracy * 100)}% of {weak.attempts}</span>
                  </div>
                  <Bar value={weak.accuracy * 100} />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Coding exercises to finish">
          {exerciseStats.outstanding.length === 0 ? (
            <p className="small dim">Every exercise in the written lessons is recorded as solved.</p>
          ) : (
            <div className="stack">
              {exerciseStats.outstanding.map((row) => (
                <div className="row-between" key={row.topicId}>
                  <a className="small" href={`#/topic/${row.topicId}`}>{row.title}</a>
                  <span className="tiny mono dim">{row.open} open</span>
                </div>
              ))}
            </div>
          )}
          <p className="tiny dim" style={{ marginTop: 8 }}>
            Record an exercise from the Practice tab of a topic: "I solved it" or "Needs another pass".
          </p>
        </Card>
      </div>

      <div className="grid grid-2" style={{ marginTop: 16 }}>
        <Card title="Weekly study minutes (logged)">
          <div className="stack">
            {weeksLogged.map((week) => (
              <div key={week.label}>
                <div className="row-between">
                  <span className="tiny muted">week of {week.label}</span>
                  <span className="tiny mono dim">{Math.round(week.minutes / 60)}h</span>
                </div>
                <Bar value={(week.minutes / Math.max(1, summary.targetMinutes)) * 100} tone="teal" />
              </div>
            ))}
          </div>
        </Card>

        <Card title="Deadline status">
          {summary.overdueWeeks.length === 0 ? (
            <p className="small dim">No overdue weeks. Deadlines move with the start date, the plan shift and per-topic delays in Settings.</p>
          ) : (
            <div className="stack">
              {summary.overdueWeeks.map((week) => (
                <div className="row-between" key={week.week}>
                  <span className="small">Week {week.week} / {week.missed} topic{week.missed === 1 ? '' : 's'} not at implement level</span>
                  <Pill tone="danger">{daysBetween(week.deadline, today)}d late</Pill>
                </div>
              ))}
            </div>
          )}
          <p className="tiny dim" style={{ marginTop: 10 }}>
            A topic counts as complete at level 4: assessment passed plus a practical task. Mastery, not page views, moves the dates.
          </p>
        </Card>
      </div>

      <Card
        title="Topic mastery"
        className="card-tight"
        right={
          <select value={moduleFilter} onChange={(event) => setModuleFilter(event.target.value)} style={{ maxWidth: 220 }}>
            <option value="all">All modules</option>
            {modules.map((module) => (
              <option key={module.id} value={module.id}>{module.id}. {module.name}</option>
            ))}
          </select>
        }
        style={{ marginTop: 16 }}
      >
        <div style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead>
              <tr><th>Topic</th><th>Level</th><th>Quiz</th><th>Accuracy</th><th>Assessment</th><th>Exercises</th></tr>
            </thead>
            <tbody>
              {topicRows.map((row) => {
                const solved = row.exercises.filter((s) => s === 'done').length;
                return (
                  <tr key={row.topic.id}>
                    <td><a href={`#/topic/${row.topic.id}`}>W{row.topic.week} / {row.topic.title}</a></td>
                    <td><MasteryBadge level={row.level} /></td>
                    <td className="mono">{row.attempts || '-'}</td>
                    <td className="mono">{row.accuracy === null ? '-' : `${Math.round(row.accuracy * 100)}%`}</td>
                    <td className="mono">{row.assessment ? `${row.assessment.score}/${row.assessment.total}` : '-'}</td>
                    <td className="mono">{row.exercises.length ? `${solved}/${row.exercises.length}` : '-'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Interview readiness" className="card-tight" style={{ marginTop: 16 }}>
        <div className="grid grid-3">
          {mockByCategory.map((row) => (
            <div key={row.title} className="card card-tight" style={{ background: '#0e1218' }}>
              <div className="row-between">
                <span className="small">{row.title}</span>
                <span className="tiny mono dim">{row.count} mocks</span>
              </div>
              <div className="tiny dim">{row.avg === null ? 'no self-score yet' : `avg self-score ${row.avg}/5`}</div>
            </div>
          ))}
        </div>
        <p className="tiny dim" style={{ marginTop: 10 }}>
          Readiness is reported as practice volume and your own scores, not as a prediction of an interview outcome.
        </p>
      </Card>
    </div>
  );
}
