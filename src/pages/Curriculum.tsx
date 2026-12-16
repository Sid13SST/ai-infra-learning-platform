import { useMemo, useState } from 'react';
import { useApp } from '../store/state';
import { makePlan, isUnlocked, missingPrereqs, topicLevel } from '../store/selectors';
import { topics, weeks, modules, topicById } from '../data/curriculum';
import { lessonByTopic } from '../data/lessons';
import { fmtShort } from '../store/dates';

export function Curriculum() {
  const { state } = useApp();
  const plan = useMemo(() => makePlan(state), [state.settings]);
  const [openWeek, setOpenWeek] = useState<number | null>(1);
  const [moduleFilter, setModuleFilter] = useState('all');

  return (
    <div className="page">
      <header className="page-head">
        <div className="page-kicker">24 weeks / {topics.length} topics</div>
        <h1 className="page-title">Curriculum</h1>
        <p className="page-lede">
          Nine modules, weighted the way the plan sets them. A topic unlocks when its foundations reach practicing level, so the
          order stays visible instead of assumed.
        </p>
        <div className="row wrap" style={{ marginTop: 16 }}>
          <select value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)} style={{ maxWidth: 280 }}>
            <option value="all">All modules</option>
            {modules.map((module) => (
              <option key={module.id} value={module.id}>{module.id}. {module.name}</option>
            ))}
          </select>
        </div>
      </header>

      <div>
        {weeks.map((week) => {
          const weekTopics = week.topicIds.map((id) => topicById.get(id)).filter((t): t is NonNullable<typeof t> => !!t);
          if (moduleFilter !== 'all' && !weekTopics.some((t) => t.module === moduleFilter)) return null;
          const open = openWeek === week.n;
          const done = weekTopics.filter((t) => topicLevel(state, t.id) >= 4).length;
          const allDone = done === weekTopics.length;
          return (
            <article className={`week-entry ${open ? 'open' : ''} ${allDone ? 'done' : ''}`} key={week.n}>
              <div>
                <div className="week-num">W{String(week.n).padStart(2, '0')}</div>
                <div className="week-meta" style={{ flexDirection: 'column', gap: 2, marginTop: 8 }}>
                  <span>{done}/{weekTopics.length} done</span>
                  <span>{plan.weekDeadline[week.n] ? `due ${fmtShort(plan.weekDeadline[week.n])}` : ''}</span>
                </div>
              </div>
              <div>
                <h2 className="week-name">
                  <button
                    onClick={() => setOpenWeek(open ? null : week.n)}
                    style={{ background: 'none', border: 0, padding: 0, color: 'inherit', font: 'inherit', cursor: 'pointer', textAlign: 'left' }}
                    aria-expanded={open}
                  >
                    {week.title}
                  </button>
                </h2>
                <p className="week-focus">{week.focus}</p>
                <div className="week-meta">
                  <span>month {week.month}</span>
                  <span>deliverable: {week.deliverable}</span>
                </div>
                {open && (
                  <div style={{ marginTop: 16 }}>
                    {weekTopics
                      .filter((topic) => moduleFilter === 'all' || topic.module === moduleFilter)
                      .map((topic) => {
                        const unlocked = isUnlocked(state, topic);
                        const missing = missingPrereqs(state, topic);
                        const due = plan.topicDue[topic.id];
                        return (
                          <div className={`topic-line ${unlocked ? '' : 'locked'}`} key={topic.id}>
                            <div>
                              <a href={`#/topic/${topic.id}`}>{topic.title}</a>
                              <div className="topic-note">
                                module {topic.module} · {topic.hours}h{due ? ` · planned ${fmtShort(due)}` : ''}
                                {!lessonByTopic.has(topic.id) ? ' · lesson in progress' : ''}
                                {!unlocked ? ` · needs ${missing.map((m) => m.title).join(', ')}` : ''}
                              </div>
                            </div>
                            <span className="line-meta">
                              {['not started', 'learning', 'practicing', 'explains', 'implements', 'debug'][topicLevel(state, topic.id)]}
                            </span>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
