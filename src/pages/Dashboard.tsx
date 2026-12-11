import { useMemo } from 'react';
import { useApp } from '../store/state';
import { makePlan, summarise, nextDeadlines, topicLevel } from '../store/selectors';
import { fmtDate, fmtShort, todayIso, daysBetween } from '../store/dates';
import { weeks, topicById, modules } from '../data/curriculum';
import { projects } from '../data/projects';
import { Pill } from '../components/ui';

const START_MINUTES = 9 * 60;

function clock(totalMinutes: number) {
  const h = Math.floor(totalMinutes / 60) % 24;
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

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

  const nowMinutes = new Date().getHours() * 60 + new Date().getMinutes();
  let cursor = START_MINUTES;
  const slots = (day?.blocks ?? []).map((block) => {
    const start = cursor;
    cursor += block.minutes;
    return { ...block, start, end: cursor };
  });
  const nowIndex = slots.findIndex((slot) => nowMinutes >= slot.start && nowMinutes < slot.end);

  return (
    <div className="page">
      <header className="page-head">
        <div className="page-kicker">{fmtDate(today)}</div>
        <h1 className="page-title">{day?.study ? `Week ${week.n}, day ${(day?.dayIndex ?? 0) + 1}` : `Week ${week.n}, rest day`}</h1>
        <p className="page-lede">
          {week.title}. {week.focus}
        </p>
        <div className="week-meta" style={{ marginTop: 12 }}>
          <span>week {week.n} of 24</span>
          {deadline && <span>deliverable due {fmtShort(deadline)}</span>}
          <span>{state.settings.hoursPerDay}h per study day</span>
        </div>
      </header>

      {!hasActivity && startIsInPast && (
        <section className="section">
          <div className="section-head"><span className="section-title">Start date</span></div>
          <p className="small" style={{ marginBottom: 12 }}>
            The plan is set to start on {fmtDate(state.settings.startDate)}, {daysBetween(state.settings.startDate, today)} days ago, and nothing is recorded yet.
          </p>
          <div className="row wrap">
            <button className="primary" onClick={() => setSettings({ startDate: today, shiftDays: 0 })}>Start the plan today</button>
            <a className="btn ghost" href="#/settings">Pick another date</a>
          </div>
        </section>
      )}

      <div className="strip" style={{ marginTop: 24 }}>
        <div className="strip-cell">
          <div className="strip-label">Completion</div>
          <div className="strip-value">{summary.completionPct}<small>%</small></div>
          <div className="strip-sub">{summary.mastered} of {summary.total} topics at implement level</div>
        </div>
        <div className="strip-cell">
          <div className="strip-label">Revision due</div>
          <div className="strip-value">{summary.due}</div>
          <div className="strip-sub">in the spaced repetition queue</div>
        </div>
        <div className="strip-cell">
          <div className="strip-label">Quiz accuracy</div>
          <div className="strip-value">{summary.quizAttempts ? `${Math.round((summary.quizCorrect / summary.quizAttempts) * 100)}` : '-'}<small>%</small></div>
          <div className="strip-sub">{summary.quizAttempts} answers recorded</div>
        </div>
        <div className="strip-cell">
          <div className="strip-label">This week</div>
          <div className="strip-value">{Math.round(summary.weeklyMinutes / 60)}<small>h</small></div>
          <div className="strip-sub">of {Math.round(summary.targetMinutes / 60)}h target</div>
        </div>
      </div>

      <section className="section">
        <div className="section-head">
          <span className="section-title">{day?.study ? "Today's schedule" : 'Rest day'}</span>
          <span className="section-note">{day?.study ? `${slots.reduce((n, s) => n + s.minutes, 0)} minutes planned` : 'light revision only'}</span>
        </div>
        {day?.study ? (
          <div className="schedule">
            {slots.map((slot, index) => (
              <div className={`sched-row ${index === nowIndex ? 'now' : ''}`} key={slot.label + slot.kind}>
                <span className="sched-time">{clock(slot.start)}-{clock(slot.end)}</span>
                <span className="sched-block">
                  {slot.label}
                  {slot.topicId && (() => {
                    const topic = topicById.get(slot.topicId);
                    if (!topic) return null;
                    // the block label often already carries the topic name; then the
                    // second line names the module instead of repeating it
                    if (slot.label.includes(topic.title)) {
                      const module = modules.find((m) => m.id === topic.module);
                      return <span className="sched-topic">{module ? `Module ${module.id} / ${module.name}` : null}</span>;
                    }
                    return <span className="sched-topic">{topic.title}</span>;
                  })()}
                </span>
                <span className="sched-action">
                  <button className="sm ghost" onClick={() => logStudy(today, slot.minutes)}>Log {slot.minutes}m</button>
                </span>
              </div>
            ))}
            <div className="row wrap" style={{ marginTop: 16 }}>
              <button className="sm" onClick={() => logStudy(today, 30)}>Log 30 min</button>
              <button className="sm ghost" onClick={() => logStudy(today, 60)}>Log 60 min</button>
              {day.deliverable && <span className="section-note">Deliverable today: {day.deliverable}</span>}
            </div>
          </div>
        ) : (
          <p className="page-lede">Nothing new is scheduled. Answer what is due in the revision queue and stop there.</p>
        )}
      </section>

      <div className="grid grid-2" style={{ gap: 48 }}>
        <section className="section">
          <div className="section-head"><span className="section-title">This week</span></div>
          <div className="line-list">
            {week.topicIds.map((id) => {
              const topic = topicById.get(id);
              if (!topic) return null;
              const level = topicLevel(state, id);
              return (
                <div className="line" key={id}>
                  <a href={`#/topic/${id}`}>{topic.title}</a>
                  <span className="line-meta">{['not started', 'learning', 'practicing', 'explains', 'implements', 'debug'][level]}</span>
                </div>
              );
            })}
          </div>
          {focusProject && (
            <p className="section-note" style={{ marginTop: 12 }}>
              Project checkpoint this week: {focusProject.title.replace(/^\d+\.\s*/, '')} · <a href="#/projects">open tracker</a>
            </p>
          )}
        </section>

        <section className="section">
          <div className="section-head"><span className="section-title">Next deadlines</span></div>
          <div className="line-list">
            {nextDeadlines(plan, 4).map((item) => (
              <div className="line" key={item.week}>
                <a href="#/calendar">Week {item.week} · {weeks[item.week - 1].title}</a>
                <span className="line-meta">{fmtShort(item.date)}</span>
              </div>
            ))}
          </div>
          {summary.weakTopics.length > 0 && (
            <>
              <div className="section-head" style={{ marginTop: 24 }}><span className="section-title">Needs work</span></div>
              <div className="line-list">
                {summary.weakTopics.map((weak) => (
                  <div className="line" key={weak.topicId}>
                    <a href={`#/topic/${weak.topicId}`}>{weak.title}</a>
                    <span className="line-meta">{Math.round(weak.accuracy * 100)}%</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {summary.overdueWeeks.length > 0 && (
        <section className="section">
          <div className="section-head"><span className="section-title">Behind the plan</span></div>
          <div className="line-list">
            {summary.overdueWeeks.map((item) => (
              <div className="line" key={item.week}>
                <span>Week {item.week} · {item.missed} topic{item.missed === 1 ? '' : 's'} not at implement level</span>
                <span className="line-meta"><Pill tone="danger">{daysBetween(item.deadline, today)}d late</Pill></span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
