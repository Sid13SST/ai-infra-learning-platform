import { useMemo, useState } from 'react';
import { useApp } from '../store/state';
import { makePlan, isUnlocked, missingPrereqs, topicLevel } from '../store/selectors';
import { topics, weeks, modules, topicById } from '../data/curriculum';
import { fmtShort } from '../store/dates';
import { MasteryBadge, Pill } from '../components/ui';

export function Curriculum() {
  const { state } = useApp();
  const plan = useMemo(() => makePlan(state), [state.settings]);
  const [openWeek, setOpenWeek] = useState<number | null>(1);
  const [moduleFilter, setModuleFilter] = useState<string>('all');

  return (
    <div className="main-wide">
      <div className="topbar">
        <div>
          <div className="eyebrow">24 weeks</div>
          <h1>Curriculum</h1>
          <div className="sub">{topics.length} topics across {modules.length} modules. Prerequisites lock a topic until its foundations are at practicing level.</div>
        </div>
        <select value={moduleFilter} onChange={(e) => setModuleFilter(e.target.value)} style={{ maxWidth: 260 }}>
          <option value="all">All modules</option>
          {modules.map((module) => (
            <option key={module.id} value={module.id}>{module.id}. {module.name}</option>
          ))}
        </select>
      </div>

      <div className="stack">
        {weeks.map((week) => {
          const weekTopics = week.topicIds.map((id) => topicById.get(id)).filter((t): t is NonNullable<typeof t> => !!t);
          if (moduleFilter !== 'all' && !weekTopics.some((t) => t.module === moduleFilter)) return null;
          const open = openWeek === week.n;
          const done = weekTopics.filter((t) => topicLevel(state, t.id) >= 4).length;
          return (
            <div className="week-block" key={week.n}>
              <button className="week-head" onClick={() => setOpenWeek(open ? null : week.n)}>
                <div className="row" style={{ minWidth: 0 }}>
                  <span className="mono tiny dim" style={{ width: 52 }}>W{String(week.n).padStart(2, '0')}</span>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>{week.title}</div>
                    <div className="tiny muted">Month {week.month} · {week.focus}</div>
                  </div>
                </div>
                <div className="row" style={{ flexShrink: 0 }}>
                  <span className="tiny dim mono">{done}/{weekTopics.length}</span>
                  <Pill tone={done === weekTopics.length ? 'ok' : ''}>{plan.weekDeadline[week.n] ? `due ${fmtShort(plan.weekDeadline[week.n])}` : 'no deadline'}</Pill>
                  <span className="dim">{open ? '-' : '+'}</span>
                </div>
              </button>
              {open && (
                <div className="week-body">
                  <div className="tiny muted" style={{ margin: '10px 0' }}>Deliverable: {week.deliverable}</div>
                  {weekTopics
                    .filter((topic) => moduleFilter === 'all' || topic.module === moduleFilter)
                    .map((topic) => {
                      const unlocked = isUnlocked(state, topic);
                      const missing = missingPrereqs(state, topic);
                      const due = plan.topicDue[topic.id];
                      return (
                        <div className={`topic-row ${unlocked ? '' : 'locked'}`} key={topic.id}>
                          <span className="lock">{unlocked ? '·' : 'lock'}</span>
                          <div style={{ minWidth: 0 }}>
                            <a href={`#/topic/${topic.id}`}>{topic.title}</a>
                            <div className="tiny dim">
                              Module {topic.module} · {topic.hours}h
                              {due && ` · planned ${fmtShort(due)}`}
                              {!topic.hasLesson && ' · lesson in progress'}
                              {!unlocked && ` · needs ${missing.map((m) => m.title).join(', ')}`}
                            </div>
                          </div>
                          <div className="row">
                            {!topic.hasLesson && <Pill tone="dim">placeholder</Pill>}
                            <MasteryBadge level={topicLevel(state, topic.id)} />
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
