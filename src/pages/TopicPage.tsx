import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../store/state';
import { makePlan, isUnlocked, missingPrereqs, topicLevel } from '../store/selectors';
import { levelEvidence, LEVEL_NAMES } from '../store/mastery';
import { topicById, modules } from '../data/curriculum';
import { lessonByTopic } from '../data/lessons';
import { questionsByTopic } from '../data/questions';
import { fmtShort } from '../store/dates';
import { Card, MasteryBadge, Pill, PromptText, Rich, SourceList } from '../components/ui';
import { QuizRunner } from '../components/Quiz';

type Tab = 'learn' | 'practice' | 'test' | 'assess';

export function TopicPage({ topicId }: { topicId: string }) {
  const { state, markOpened, setPractical, setExplain, setExercise } = useApp();
  const [tab, setTab] = useState<Tab>('learn');
  const topic = topicById.get(topicId);
  const plan = useMemo(() => makePlan(state), [state.settings]);

  useEffect(() => {
    if (topic) markOpened(topic.id);
  }, [topicId]);

  if (!topic) {
    return (
      <div className="main-wide">
        <h1>Topic not found</h1>
        <a href="#/curriculum">Back to curriculum</a>
      </div>
    );
  }

  const lesson = lessonByTopic.get(topic.id);
  const tp = state.topics[topic.id];
  const unlocked = isUnlocked(state, topic);
  const missing = missingPrereqs(state, topic);
  const module = modules.find((m) => m.id === topic.module);
  const due = plan.topicDue[topic.id];
  const questionCount = questionsByTopic(topic.id).length;

  return (
    <div className="main-wide">
      <div className="topbar">
        <div style={{ minWidth: 0 }}>
          <div className="eyebrow">
            <a href="#/curriculum">Curriculum</a> / week {topic.week} / module {topic.module}
          </div>
          <h1>{topic.title}</h1>
          <div className="row wrap sub" style={{ gap: 6 }}>
            <Pill>{module?.name}</Pill>
            <Pill>{topic.hours}h planned</Pill>
            {due && <Pill tone="warn">planned {fmtShort(due)}</Pill>}
            <Pill tone={topic.hasLesson ? 'teal' : 'dim'}>{topic.hasLesson ? 'full lesson' : 'lesson in progress'}</Pill>
            <Pill>{questionCount} questions</Pill>
          </div>
        </div>
        <MasteryBadge level={topicLevel(state, topic.id)} />
      </div>

      {!unlocked && (
        <Card className="card-tight" title="Prerequisites not met">
          <p className="small">
            This topic unlocks once its foundations reach practicing level: {missing.map((m) => m.title).join(', ')}.
            You can still read ahead; the platform keeps the order visible because later material assumes it.
          </p>
        </Card>
      )}

      <div className="tabs">
        {(['learn', 'practice', 'test', 'assess'] as Tab[]).map((item) => (
          <button key={item} className={tab === item ? 'active' : ''} onClick={() => setTab(item)}>
            {item === 'learn' ? 'Learn' : item === 'practice' ? 'Practice' : item === 'test' ? 'Test yourself' : 'Final assessment'}
          </button>
        ))}
      </div>

      {tab === 'learn' && (
        <div className="stack">
          <Card title="Learning objectives">
            <ul style={{ marginBottom: 0 }}>
              {topic.objectives.map((objective) => <li key={objective} className="small">{objective}</li>)}
            </ul>
          </Card>

          {lesson ? (
            <>
              {lesson.sections.map((section) => (
                <Card key={section.heading} title={section.heading}>
                  {section.paragraphs.map((paragraph) => (
                    <p className="small" key={paragraph.slice(0, 40)}><Rich text={paragraph} /></p>
                  ))}
                  {section.bullets && (
                    <ul style={{ marginBottom: 0 }}>
                      {section.bullets.map((bullet) => <li key={bullet} className="small"><Rich text={bullet} /></li>)}
                    </ul>
                  )}
                </Card>
              ))}

              <Card title="Worked examples">
                <div className="stack">
                  {lesson.examples.map((example) => (
                    <div key={example.title}>
                      <div className="small" style={{ marginBottom: 6 }}>{example.title}</div>
                      <pre><code>{example.code}</code></pre>
                      <p className="tiny muted">{example.note}</p>
                    </div>
                  ))}
                </div>
              </Card>

              <div className="grid grid-2">
                <Card title="Where this shows up in real work">
                  <ul style={{ marginBottom: 0 }}>
                    {lesson.useCases.map((useCase) => <li key={useCase} className="small"><Rich text={useCase} /></li>)}
                  </ul>
                </Card>
                <Card title="Common mistakes">
                  <div className="stack">
                    {lesson.mistakes.map((mistake) => (
                      <div key={mistake.mistake}>
                        <div className="small"><Rich text={mistake.mistake} /></div>
                        <div className="tiny muted">Why: <Rich text={mistake.why} /></div>
                        <div className="tiny dim">Fix: <Rich text={mistake.fix} /></div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>

              <Card title="Interview questions to be able to answer">
                <ul style={{ marginBottom: 0 }}>
                  {lesson.interviewQuestions.map((question) => <li key={question} className="small">{question}</li>)}
                </ul>
              </Card>
            </>
          ) : (
            <Card title="Lesson in progress">
              <p className="small">
                The lesson for this topic is being written. What exists now is the structure: objectives, prerequisites,
                the planned date and deadline, and the reference sources the lesson will be built from. Nothing here is
                presented as taught material until the lesson itself ships.
              </p>
              <p className="small muted">
                You can still use the topic for planning: mark it when you have studied it elsewhere, and the schedule and
                prerequisites stay honest.
              </p>
            </Card>
          )}

          <Card title="Sources">
            <SourceList
              sources={lesson?.sources ?? topic.sources}
              note={lesson ? 'Every claim in this lesson was written against these references; links were checked on the date shown.' : 'These are the references the lesson will be written against. They are official documentation or the project repository itself.'}
            />
          </Card>
        </div>
      )}

      {tab === 'practice' && (
        <div className="stack">
          {lesson ? (
            <>
              {lesson.exercises.map((exercise, index) => {
                const key = `${topic.id}#${index}`;
                const status = state.exercises[key]?.status;
                return (
                  <Card key={exercise.prompt.slice(0, 40)} title={exercise.kind === 'coding' ? 'Coding exercise' : 'Debugging exercise'}>
                    <PromptText text={exercise.prompt} />
                    <details>
                      <summary className="small" style={{ cursor: 'pointer' }}>Show the reference solution</summary>
                      <pre style={{ marginTop: 10 }}><code>{exercise.solution}</code></pre>
                      <p className="tiny muted">{exercise.note}</p>
                    </details>
                    <div className="row wrap" style={{ marginTop: 10 }}>
                      <span className="tiny dim">Record it, so exercise performance shows up in analytics:</span>
                      <button className={status === 'done' ? 'sm primary' : 'sm'} onClick={() => setExercise(key, 'done')}>
                        {status === 'done' ? 'Solved' : 'I solved it'}
                      </button>
                      <button className={status === 'needs-work' ? 'sm danger' : 'sm ghost'} onClick={() => setExercise(key, 'needs-work')}>
                        {status === 'needs-work' ? 'Needs another pass' : 'Needs another pass'}
                      </button>
                    </div>
                  </Card>
                );
              })}
              <Card title="Practical task evidence">
                <p className="small muted">
                  Level 4 needs a practical task, not only quiz answers. Tick this when you have written and run the exercise yourself.
                </p>
                <label className="row" style={{ gap: 8 }}>
                  <input type="checkbox" checked={!!tp?.practicalDone} onChange={(e) => setPractical(topic.id, e.target.checked)} style={{ width: 'auto' }} />
                  <span className="small">I completed the practical task for this topic</span>
                </label>
                <label className="row" style={{ gap: 8, marginTop: 10 }}>
                  <input type="checkbox" checked={!!tp?.explainDone} onChange={(e) => setExplain(topic.id, e.target.checked)} style={{ width: 'auto' }} />
                  <span className="small">I can explain this topic out loud without notes (level 3 evidence)</span>
                </label>
              </Card>
            </>
          ) : (
            <div className="empty">Exercises ship with the lesson for this topic.</div>
          )}
        </div>
      )}

      {tab === 'test' && <QuizRunner topicId={topic.id} mode="practice" />}
      {tab === 'assess' && (
        <div className="stack">
          <Card title="Final assessment">
            <p className="small muted">
              Closed questions only, no hints, 80% to pass. Passing records the assessment that levels 3 and 4 depend on.
              Open-ended questions stay in practice mode, where the model answer and rubric are visible after you answer.
            </p>
          </Card>
          <QuizRunner topicId={topic.id} mode="assessment" />
        </div>
      )}

      <Card title="Mastery evidence" className="card-tight">
        <div className="evidence">
          {levelEvidence(tp).map((item) => (
            <div className={`evidence-item ${item.done ? 'done' : ''}`} key={item.label}>
              <span className="dot" />
              <span className="small">{item.label}</span>
            </div>
          ))}
        </div>
        <p className="tiny dim" style={{ marginTop: 10 }}>
          Current level: {LEVEL_NAMES[topicLevel(state, topic.id)]}. Levels are granted by evidence, not by opening a page.
        </p>
      </Card>
    </div>
  );
}
