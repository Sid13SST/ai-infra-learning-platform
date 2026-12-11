import { useMemo, useState } from 'react';
import { useApp } from '../store/state';
import { makePlan } from '../store/selectors';
import { weeks, topicById } from '../data/curriculum';
import { addDays, fmtDate, iso, parseIso, todayIso, weekday } from '../store/dates';
import { Card, MasteryBadge, Pill } from '../components/ui';
import { topicLevel } from '../store/selectors';

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function mondayOf(date: string): string {
  const day = parseIso(date).getUTCDay(); // 0 = Sunday
  const offset = day === 0 ? -6 : 1 - day;
  return addDays(date, offset);
}

export function Calendar() {
  const { state } = useApp();
  const plan = useMemo(() => makePlan(state), [state.settings]);
  const today = todayIso();
  const [mode, setMode] = useState<'month' | 'week'>('month');
  const [cursor, setCursor] = useState(today);
  const [selected, setSelected] = useState(today);

  const dueByDate = useMemo(() => {
    const map: Record<string, string[]> = {};
    for (const [topicId, date] of Object.entries(plan.topicDue)) {
      (map[date] = map[date] ?? []).push(topicId);
    }
    return map;
  }, [plan]);

  const deadlineByDate = useMemo(() => {
    const map: Record<string, number> = {};
    for (const [week, date] of Object.entries(plan.weekDeadline)) map[date] = Number(week);
    return map;
  }, [plan]);

  const gridStart = mode === 'month'
    ? mondayOf(`${cursor.slice(0, 7)}-01`)
    : mondayOf(cursor);
  const cellCount = mode === 'month' ? 42 : 7;
  const cells = Array.from({ length: cellCount }, (_, i) => addDays(gridStart, i));
  const monthLabel = parseIso(`${cursor.slice(0, 7)}-01`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const weekLabel = `${fmtDate(gridStart)} - ${fmtDate(addDays(gridStart, 6))}`;

  const move = (delta: number) => {
    if (mode === 'month') {
      const d = parseIso(`${cursor.slice(0, 7)}-01`);
      const next = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + delta, 1));
      setCursor(iso(next));
    } else {
      setCursor(addDays(cursor, delta * 7));
    }
  };

  const dayDetail = (date: string) => {
    const day = plan.byDate[date];
    const week = day ? weeks.find((w) => w.n === day.week) : undefined;
    const dueTopics = dueByDate[date] ?? [];
    const deadlineWeek = deadlineByDate[date];
    return (
      <Card title={fmtDate(date)} right={<Pill tone={day?.study ? 'teal' : 'dim'}>{day ? (day.study ? 'study day' : 'rest day') : 'outside the plan'}</Pill>}>
        {day && week ? (
          <div className="stack">
            <div className="tiny dim">Week {week.n}: {week.title}</div>
            {day.study ? (
              day.blocks.map((block) => (
                <div className="row-between" key={block.label + block.kind}>
                  <div style={{ minWidth: 0 }}>
                    <div className="small">{block.label}</div>
                    <div className="tiny dim">
                      {block.minutes} min{block.topicId ? ` / ${topicById.get(block.topicId)?.title}` : ''}
                    </div>
                  </div>
                  {block.topicId && <a className="tiny" href={`#/topic/${block.topicId}`}>open</a>}
                </div>
              ))
            ) : (
              <p className="small muted">Rest or light revision. Nothing new is scheduled.</p>
            )}
            {day.deliverable && (
              <div>
                <div className="tiny muted">Weekly deliverable</div>
                <div className="small">{day.deliverable}</div>
              </div>
            )}
            {deadlineWeek && <Pill tone="warn">week {deadlineWeek} deadline</Pill>}
            {dueTopics.length > 0 && (
              <div>
                <div className="tiny muted" style={{ marginBottom: 4 }}>Topic checkpoints planned for this day</div>
                {dueTopics.map((id) => (
                  <div className="row-between" key={id}>
                    <a className="small" href={`#/topic/${id}`}>{topicById.get(id)?.title}</a>
                    <MasteryBadge level={topicLevel(state, id)} />
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <p className="small dim">This date is outside the 24-week plan. Change the start date in Settings to move the plan.</p>
        )}
      </Card>
    );
  };

  return (
    <div className="main-wide">
      <div className="topbar">
        <div>
          <div className="eyebrow">Schedule</div>
          <h1>Calendar</h1>
          <div className="sub">{mode === 'month' ? monthLabel : weekLabel} / generated from your start date and study settings</div>
        </div>
        <div className="row wrap">
          <button className="sm" onClick={() => setMode(mode === 'month' ? 'week' : 'month')}>
            {mode === 'month' ? 'Week view' : 'Month view'}
          </button>
          <button className="sm ghost" onClick={() => { setCursor(today); setSelected(today); }}>Today</button>
        </div>
      </div>

      <Card className="card-tight">
        <div className="cal-toolbar">
          <div className="row">
            <button className="sm ghost" onClick={() => move(-1)}>{mode === 'month' ? 'Previous month' : 'Previous week'}</button>
            <button className="sm ghost" onClick={() => move(1)}>{mode === 'month' ? 'Next month' : 'Next week'}</button>
          </div>
          <div className="cal-legend">
            <span><span className="mark study" /> study block</span>
            <span><span className="mark deliverable" /> deliverable</span>
            <span><span className="mark due" /> topic checkpoint</span>
          </div>
        </div>

        {mode === 'month' ? (
          <>
            <div className="cal-grid" style={{ marginBottom: 6 }}>
              {DOW.map((d) => <div className="cal-dow" key={d}>{d}</div>)}
            </div>
            <div className="cal-grid">
              {cells.map((date) => {
                const day = plan.byDate[date];
                const due = dueByDate[date] ?? [];
                const inMonth = date.slice(0, 7) === cursor.slice(0, 7);
                const classes = ['cal-cell'];
                if (!inMonth) classes.push('out');
                if (day?.study) classes.push('study');
                if (date === today) classes.push('today');
                if (date === selected) classes.push('sel');
                return (
                  <button className={classes.join(' ')} key={date} onClick={() => setSelected(date)}>
                    <span className="d">{parseIso(date).getUTCDate()}</span>
                    <span className="cal-marks">
                      {day?.study && <span className="mark study" />}
                      {day?.deliverable && <span className="mark deliverable" />}
                      {due.length > 0 && <span className="mark due" />}
                    </span>
                    {day?.study && <span className="cal-topic">{day.topicIds.map((id) => topicById.get(id)?.title).filter(Boolean).slice(0, 1).join('')}</span>}
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div className="stack">
            {cells.map((date) => {
              const day = plan.byDate[date];
              const due = dueByDate[date] ?? [];
              const classes = ['cal-week-row'];
              if (date === today) classes.push('today');
              if (date === selected) classes.push('sel');
              return (
                <button className={classes.join(' ')} key={date} onClick={() => setSelected(date)}>
                  <div className="cal-week-date">
                    <span className="mono tiny dim">{weekday(date)}</span>
                    <span className="small">{fmtDate(date).replace(/^\w+ /, '')}</span>
                  </div>
                  <div style={{ minWidth: 0, textAlign: 'left' }}>
                    {day?.study ? (
                      <>
                        <div className="small">{day.topicIds.map((id) => topicById.get(id)?.title).filter(Boolean).join(', ') || 'Study block'}</div>
                        <div className="tiny dim">{day.blocks.length} blocks / {day.blocks.reduce((n, b) => n + b.minutes, 0)} min{day.deliverable ? ' / deliverable' : ''}</div>
                      </>
                    ) : (
                      <div className="tiny dim">rest day</div>
                    )}
                    {due.length > 0 && <div className="tiny" style={{ color: 'var(--danger)' }}>{due.length} checkpoint{due.length === 1 ? '' : 's'}</div>}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </Card>

      <div style={{ marginTop: 16 }}>{dayDetail(selected)}</div>
    </div>
  );
}
