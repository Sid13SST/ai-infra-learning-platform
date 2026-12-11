import { useMemo } from 'react';
import { useApp } from '../store/state';
import { projects } from '../data/projects';
import { makePlan } from '../store/selectors';
import { fmtShort } from '../store/dates';
import { Card, Pill, Bar } from '../components/ui';

export function ProjectsPage() {
  const { state, setProject, toggleMilestone } = useApp();
  const plan = useMemo(() => makePlan(state), [state.settings]);

  return (
    <div className="main-wide">
      <div className="topbar">
        <div>
          <div className="eyebrow">Five projects</div>
          <h1>Project tracker</h1>
          <div className="sub">Each project builds on the last. Milestones are the evidence that the topic work turned into something that runs.</div>
        </div>
      </div>

      <div className="stack">
        {projects.map((project) => {
          const progress = state.projects[project.id] ?? { status: 'not-started' as const, milestones: {}, note: '' };
          const done = project.milestones.filter((m) => progress.milestones[m.id]?.done).length;
          const pct = Math.round((done / project.milestones.length) * 100);
          const deadline = plan.weekDeadline[Math.max(...project.weeks)];
          return (
            <Card key={project.id} title={project.title} right={<Pill tone={progress.status === 'done' ? 'ok' : progress.status === 'in-progress' ? 'teal' : 'dim'}>{progress.status.replace('-', ' ')}</Pill>}>
              <p className="small">{project.goal}</p>
              <div className="row-between" style={{ marginBottom: 10 }}>
                <div className="tiny dim">
                  Weeks {project.weeks.join(', ')}{deadline ? ` / checkpoint due ${fmtShort(deadline)}` : ''}
                </div>
                <span className="tiny mono">{done}/{project.milestones.length}</span>
              </div>
              <Bar value={pct} tone="teal" />

              <div className="grid grid-2" style={{ marginTop: 14 }}>
                <div>
                  <div className="tiny muted" style={{ marginBottom: 8 }}>Milestones</div>
                  <div className="stack">
                    {project.milestones.map((milestone) => (
                      <label className="row" key={milestone.id} style={{ gap: 8, alignItems: 'flex-start' }}>
                        <input
                          type="checkbox"
                          style={{ width: 'auto', marginTop: 3 }}
                          checked={progress.milestones[milestone.id]?.done ?? false}
                          onChange={() => toggleMilestone(project.id, milestone.id)}
                        />
                        <span className="small">{milestone.title}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="tiny muted" style={{ marginBottom: 8 }}>Deliverables</div>
                  <ul>
                    {project.deliverables.map((item) => <li key={item} className="small">{item}</li>)}
                  </ul>
                  <div className="tiny muted" style={{ margin: '10px 0 6px' }}>Engineering review questions</div>
                  <ul style={{ marginBottom: 0 }}>
                    {project.reviewQuestions.map((question) => <li key={question} className="small muted">{question}</li>)}
                  </ul>
                </div>
              </div>

              <div className="row wrap" style={{ marginTop: 14, alignItems: 'flex-end', gap: 10 }}>
                <label className="field" style={{ margin: 0, minWidth: 180 }}>
                  <span>Status</span>
                  <select
                    value={progress.status}
                    onChange={(event) => setProject(project.id, { status: event.target.value as typeof progress.status })}
                  >
                    <option value="not-started">not started</option>
                    <option value="in-progress">in progress</option>
                    <option value="done">done</option>
                  </select>
                </label>
                <label className="field" style={{ margin: 0, flex: 1, minWidth: 240 }}>
                  <span>Decisions and notes (this is the review material)</span>
                  <textarea
                    value={progress.note}
                    placeholder="Why this design, what you rejected, what broke and how you found it."
                    onChange={(event) => setProject(project.id, { note: event.target.value })}
                  />
                </label>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
