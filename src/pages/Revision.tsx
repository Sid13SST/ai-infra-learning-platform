import { useMemo } from 'react';
import { useApp } from '../store/state';
import { dueReviews, INTERVALS } from '../store/mastery';
import { topicById } from '../data/curriculum';
import { daysBetween, fmtShort, todayIso } from '../store/dates';
import { MasteryBadge, Pill } from '../components/ui';
import { topicLevel } from '../store/selectors';

export function Revision() {
  const { state, reviewTopic } = useApp();
  const due = useMemo(() => dueReviews(state), [state]);
  const today = todayIso();

  const upcoming = Object.entries(state.topics)
    .filter(([, tp]) => tp.review.dueAt && tp.review.dueAt > today)
    .sort((a, b) => (a[1].review.dueAt ?? '').localeCompare(b[1].review.dueAt ?? ''))
    .slice(0, 8);

  const weak = Object.entries(state.questions)
    .filter(([, qp]) => qp.lastWrongAt)
    .sort((a, b) => (b[1].lastWrongAt ?? '').localeCompare(a[1].lastWrongAt ?? ''))
    .slice(0, 8);

  return (
    <div className="page">
      <div className="topbar">
        <div>
          <div className="eyebrow">Spaced repetition</div>
          <h1>Revision queue</h1>
          <div className="sub">
            Reviews are scheduled at {INTERVALS.join(', ')} day intervals. A failed review resets the interval and brings the topic back tomorrow.
          </div>
        </div>
        <Pill tone={due.length ? 'warn' : 'ok'}>{due.length} due now</Pill>
      </div>

      <div className="grid grid-2">
        <section className="section"><div className="section-head"><span className="section-title">Due now</span></div>
          {due.length === 0 ? (
            <p className="small dim">Nothing due. The queue fills as you study topics and answer questions.</p>
          ) : (
            <div className="stack">
              {due.map((item) => {
                const topic = topicById.get(item.topicId);
                const overdue = daysBetween(item.dueAt, today);
                return (
                  <div key={item.topicId} className="card card-tight inset">
                    <div className="row-between" style={{ marginBottom: 6 }}>
                      <a className="small" href={`#/topic/${item.topicId}`}>{topic?.title ?? item.topicId}</a>
                      <MasteryBadge level={topicLevel(state, item.topicId)} />
                    </div>
                    <div className="tiny dim" style={{ marginBottom: 8 }}>
                      due {fmtShort(item.dueAt)}{overdue > 0 ? ` (${overdue} day${overdue === 1 ? '' : 's'} late)` : ''}
                    </div>
                    <div className="row wrap">
                      <button className="sm primary" onClick={() => reviewTopic(item.topicId, true)}>I recalled it</button>
                      <button className="sm ghost" onClick={() => reviewTopic(item.topicId, false)}>Needs work</button>
                      <a className="btn sm ghost" href={`#/topic/${item.topicId}`} style={{ textDecoration: 'none' }}>Retest</a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="stack">
          <section className="section"><div className="section-head"><span className="section-title">Coming up</span></div>
            {upcoming.length === 0 ? (
              <p className="small dim">No scheduled reviews yet.</p>
            ) : (
              <div className="stack">
                {upcoming.map(([topicId, tp]) => (
                  <div className="row-between" key={topicId}>
                    <a className="small" href={`#/topic/${topicId}`}>{topicById.get(topicId)?.title ?? topicId}</a>
                    <span className="tiny mono dim">{tp.review.dueAt ? fmtShort(tp.review.dueAt) : ''}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="section"><div className="section-head"><span className="section-title">Questions you got wrong</span></div>
            {weak.length === 0 ? (
              <p className="small dim">No wrong answers recorded yet.</p>
            ) : (
              <div className="stack">
                {weak.map(([questionId, qp]) => (
                  <div className="row-between" key={questionId}>
                    <span className="small mono">{questionId}</span>
                    <span className="tiny dim">{qp.attempts} attempt{qp.attempts === 1 ? '' : 's'} / {qp.correct} correct</span>
                  </div>
                ))}
                <p className="tiny dim" style={{ marginTop: 4 }}>
                  Missed questions come back first in practice rounds for the same topic.
                </p>
              </div>
            )}
          </section>
        </div>
      </div>

      <section className="section"><div className="section-head"><span className="section-title">What to do on a review day</span></div>
        <p className="small muted" style={{ margin: 0 }}>
          Answer the topic's practice questions before pressing either button. Pressing "I recalled it" without testing yourself
          inflates the mastery numbers and hides the gaps the queue exists to find.
        </p>
      </section>
    </div>
  );
}
