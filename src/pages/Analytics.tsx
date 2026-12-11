import { useMemo } from 'react';
import { useApp } from '../store/state';
import { makePlan, summarise } from '../store/selectors';
import { topics, topicById } from '../data/curriculum';
import { interviewCategories } from '../data/interview';
import { fmtShort, todayIso, daysBetween, addDays } from '../store/dates';
import { Bar, Card, MasteryBadge, Pill, Stat } from '../components/ui';
import { computeLevel } from '../store/mastery';

export function Analytics() {
  const { state } = useApp();
  const plan = useMemo(() => makePlan(state), [state.settings]);
  const summary = useMemo(() => summarise(state, plan), [state]);
  const today = todayIso();

  const attempted = topics
    .map((topic) => {
      const tp = state.topics[topic.id];
      return {
        topic,
        level: computeLevel(tp),
        attempts: tp?.quizAttempts ?? 0,
        accuracy: tp && tp.quizAttempts > 0 ? tp.quizCorrect / tp.quizAttempts : null,
        assessment: tp?.assessment,
      };
    })
    .filter((row) => row.attempts > 0 || row.assessment)
    .sort((a, b) => (a.accuracy ?? 1) - (b.accuracy ?? 1));

  const levelCounts = [0, 1, 2, 3, 4, 5].map((level) => ({
    level,
    count: topics.filter((t) => computeLevel(state.topics[t.id]) === level).length,
  }));

  const weeksLogged = Array.from({ length: 8 }, (_, i) => {
    const start = addDays(today, -7 * (7 - i));
    let minutes = 0;
    for (let d = 0; d < 7; d++) {
      minutes += state.studyLog[addDays(start, d)] ?? 0;
    }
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
          <div className="eyebrow">Progress</div>
          <h1>Analytics</h1>
          <div className="sub">Everything here is computed from your own answers, assessments and study log.</div>
        </div>
      </div>

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <Stat label="Topics started" value={`${summary.started}/${summary.total}`} sub={`${summary.practicing} at practicing or above`} />
        <Stat label="Assessment average" value={summary.assessmentAvg === null ? '-' : `${summary.assessmentAvg}%`} sub={`${summary.assessmentsTaken} assessments taken`} tone="teal" />
        <Stat label="Revision backlog" value={summary.due} sub="due now" tone={summary.due > 3 ? 'warn' : ''} />
        <Stat label="Overdue weeks" value={summary.overdueWeeks.length} sub="weeks whose deadline passed with unfinished topics" tone={summary.overdueWeeks.length ? 'danger' : 'ok'} />
      </div>

      <div className="grid grid-2">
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

        <Card title="Mastery distribution">
          <div className="stack">
            {levelCounts.map((row) => (
              <div key={row.level}>
                <div className="row-between">
                  <span className="small">{['Not started', 'Learning', 'Practicing', 'Explains', 'Implements', 'Debug + apply'][row.level]}</span>
                  <span className="tiny mono dim">{row.count}</span>
                </div>
                <Bar value={(row.count / topics.length) * 100} tone={row.level >= 4 ? 'ok' : row.level >= 2 ? 'teal' : ''} />
              </div>
            ))}
          </div>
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
            <p className="small dim">No overdue weeks. Deadlines shift when you change the start date or add topic delays in Settings.</p>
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
            Deadline rules: a topic counts as complete at level 4 (assessment passed plus a practical task). Mastery, not page views, moves the dates.
          </p>
        </Card>
      </div>

      <Card title="Topic accuracy" className="card-tight">
        {attempted.length === 0 ? (
          <p className="small dim">Answer questions in a topic to populate this table.</p>
        ) : (
          <table className="table">
            <thead>
              <tr><th>Topic</th><th>Level</th><th>Attempts</th><th>Accuracy</th><th>Assessment</th></tr>
            </thead>
            <tbody>
              {attempted.map((row) => (
                <tr key={row.topic.id}>
                  <td><a href={`#/topic/${row.topic.id}`}>{topicById.get(row.topic.id)?.title}</a></td>
                  <td><MasteryBadge level={row.level} /></td>
                  <td className="mono">{row.attempts}</td>
                  <td className="mono">{row.accuracy === null ? '-' : `${Math.round(row.accuracy * 100)}%`}</td>
                  <td className="mono">{row.assessment ? `${row.assessment.score}/${row.assessment.total}` : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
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
