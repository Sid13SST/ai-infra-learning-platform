import { useMemo } from 'react';
import { useApp } from '../store/state';
import { makePlan, summarise, nextDeadlines, topicLevel } from '../store/selectors';
import { fmtDate, fmtShort, todayIso, daysBetween } from '../store/dates';
import { weeks, topicById } from '../data/curriculum';
import { projects } from '../data/projects';
import { Bar, Card, MasteryBadge, Pill, Stat } from '../components/ui';

export function Dashboard() {
  const { state, logStudy, setSettings } = useApp();
  const plan = useMemo(() => makePlan(state), [state.settings]);
  const summary = useMemo(() => summarise(state, plan), [state]);
  const today = todayIso();
  const day = plan.byDate[today];
  const week = weeks.find((w) => w.n === day?.week) ?? weeks[0];
  const deadline = plan.weekDeadline[week.n];
  const focusProject = projects.find((p) => p.weeks.includes(week.n));
  const hasActivity = Object.keys(state.topics).length > 0 || Object.keys(state.studyLog).length > 0 || state.mocks.length > 0;
  const startIsInPast = state.settings.startDate < today;

  return (
    <div className="main-wide">
      <div className="topbar">
        <div>
          <div className="eyebrow">{fmtDate(today)}</div>
          <h1>{day?.study ? `Week ${week.n}, day ${(day?.dayIndex ?? 0) + 1}` : `Week ${week.n}, rest day`}</h1>
          <div className="sub">
            {week.title} {deadline && <span className="dim">· week deadline {fmtShort(deadline)}</span>}
          </div>
        </div>
        <div className="row wrap">
          <Pill tone="accent">Week {week.n} of 24</Pill>
          <Pill>{state.settings.hoursPerDay}h/day</Pill>
        </div>
      </div>

      {!hasActivity && startIsInPast && (
        <Card className="card-tight" title="Start date is before today" style={{ marginBottom: 16 }}>
          <p className="small" style={{ marginBottom: 10 }}>
            The plan is set to start on {fmtDate(state.settings.startDate)}, which is already {daysBetween(state.settings.startDate, today)} days ago,
            and nothing has been recorded yet. Start the plan today so week 1 begins with you.
          </p>
          <div className="row wrap">
            <button className="primary" onClick={() => setSettings({ startDate: today, shiftDays: 0 })}>Start the plan today</button>
            <a className="btn ghost" href="#/settings" style={{ textDecoration: 'none' }}>Pick another date</a>
          </div>
        </Card>
      )}

      <div className="grid grid-4" style={{ marginBottom: 16 }}>
        <Stat label="Overall completion" value={`${summary.completionPct}%`} sub={`${summary.mastered} of ${summary.total} topics at implement level`} tone="accent" />
        <Stat label="Revision due" value={summary.due} sub="topics waiting in the spaced repetition queue" tone={summary.due > 0 ? 'warn' : ''} />
        <Stat label="Quiz accuracy" value={summary.quizAttempts ? `${Math.round((summary.quizCorrect / summary.quizAttempts) * 100)}%` : '-'} sub={`${summary.quizAttempts} answers recorded`} />
        <Stat
          label="Study time this week"
          value={`${Math.round(summary.weeklyMinutes / 60)}h`}
          sub={`target ${Math.round(summary.targetMinutes / 60)}h`}
          tone={summary.weeklyMinutes >= summary.targetMinutes ? 'ok' : ''}
        />
      </div>

      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <Card title="Today's plan">
          {day?.study ? (
            <div className="stack">
              {day.blocks.map((block) => (
                <div className="row-between" key={block.label + block.kind}>
                  <div style={{ minWidth: 0 }}>
                    <div className="small">{block.label}</div>
                    <div className="tiny dim">
                      {block.minutes} min
                      {block.topicId && (
                        <>
                          {' · '}
                          <a href={`#/topic/${block.topicId}`}>{topicById.get(block.topicId)?.title}</a>
                        </>
                      )}
                    </div>
                  </div>
                  <button className="sm ghost" onClick={() => logStudy(today, block.minutes)}>Log</button>
                </div>
              ))}
              <div className="row" style={{ marginTop: 4 }}>
                <button className="sm" onClick={() => logStudy(today, 30)}>Log 30 min</button>
                <button className="sm ghost" onClick={() => logStudy(today, 60)}>Log 60 min</button>
              </div>
            </div>
          ) : (
            <div>
              <p className="muted small">Rest day. Light revision only: open the queue and answer what is due, nothing new.</p>
              <a className="btn" href="#/revision" style={{ textDecoration: 'none' }}>Open revision queue</a>
            </div>
          )}
        </Card>

        <div className="stack">
          <Card title="This week's deliverable">
            <p className="small">{week.deliverable}</p>
            <div className="row wrap">
              {week.projectId && <Pill tone="teal">project checkpoint</Pill>}
              {deadline && <Pill tone={daysBetween(today, deadline) < 0 ? 'danger' : 'warn'}>due {fmtShort(deadline)}</Pill>}
            </div>
          </Card>

          <Card title="Topics in this week">
            <div className="stack">
              {week.topicIds.map((id) => {
                const topic = topicById.get(id);
                if (!topic) return null;
                return (
                  <div className="row-between" key={id}>
                    <a className="small" href={`#/topic/${id}`}>{topic.title}</a>
                    <MasteryBadge level={topicLevel(state, id)} />
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>

      <div className="grid grid-3" style={{ marginTop: 16 }}>
        <Card title="Weak topics">
          {summary.weakTopics.length === 0 ? (
            <p className="small dim">No topic is below 70% yet. Answer at least three questions per topic for this to be meaningful.</p>
          ) : (
            <div className="stack">
              {summary.weakTopics.map((weak) => (
                <div key={weak.topicId}>
                  <div className="row-between">
                    <a className="small" href={`#/topic/${weak.topicId}`}>{weak.title}</a>
                    <span className="tiny mono">{Math.round(weak.accuracy * 100)}%</span>
                  </div>
                  <Bar value={weak.accuracy * 100} />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Upcoming deadlines">
          <div className="stack">
            {nextDeadlines(plan, 4).map((item) => (
              <div className="row-between" key={item.week}>
                <span className="small">Week {item.week}: {weeks[item.week - 1].title}</span>
                <span className="tiny mono dim">{fmtShort(item.date)}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Project in focus">
          {focusProject ? (
            <div>
              <div className="small" style={{ marginBottom: 6 }}>{focusProject.title}</div>
              <p className="tiny muted">{focusProject.goal}</p>
              <a className="btn sm" href="#/projects" style={{ textDecoration: 'none' }}>Open project tracker</a>
            </div>
          ) : (
            <p className="small dim">No project checkpoint this week. Consolidate the concepts first.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
