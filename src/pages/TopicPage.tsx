import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../store/state';
import { makePlan, isUnlocked, missingPrereqs, topicLevel } from '../store/selectors';
import { levelEvidence, LEVEL_NAMES } from '../store/mastery';
import { topicById, modules } from '../data/curriculum';
import { lessonByTopic } from '../data/lessons';
import { questionsByTopic } from '../data/questions';
import { fmtShort } from '../store/dates';
import { MasteryBadge, Pill, PromptText, Rich, SourceList } from '../components/ui';
import { QuizRunner, ScenarioPractice } from '../components/Quiz';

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
      <div className="page">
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
    <div className="page">
      <header className="page-head">
        <div style={{ minWidth: 0 }}>
          <div className="page-kicker">
            <a href="#/curriculum">Curriculum</a> / week {topic.week} / module {topic.module}
          </div>
          <h1 className="page-title">{topic.title}</h1>
          <div className="week-meta" style={{ gap: 12 }}>
            <Pill>{module?.name}</Pill>
            <Pill>{topic.hours}h planned</Pill>
            {due && <Pill tone="warn">planned {fmtShort(due)}</Pill>}
            <Pill tone={topic.hasLesson ? 'teal' : 'dim'}>{topic.hasLesson ? 'full lesson' : 'lesson in progress'}</Pill>
            <Pill>{questionCount} questions</Pill>
          </div>
        </div>
        <MasteryBadge level={topicLevel(state, topic.id)} />
      </header>

      {!unlocked && (
        <section className="section"><div className="section-head"><span className="section-title">Prerequisites not met</span></div>
          <p className="small">
            This topic unlocks once its foundations reach practicing level: {missing.map((m) => m.title).join(', ')}.
            You can still read ahead; the platform keeps the order visible because later material assumes it.
          </p>
        </section>
      )}

      <div className="tabs">
        {(['learn', 'practice', 'test', 'assess'] as Tab[]).map((item) => (
          <button key={item} className={tab === item ? 'active' : ''} onClick={() => setTab(item)}>
            {item === 'learn' ? 'Learn' : item === 'practice' ? 'Practice' : item === 'test' ? 'Test yourself' : 'Final assessment'}
          </button>
        ))}
      </div>

      {tab === 'learn' && (
        <div className="reading">
          <section className="section"><div className="section-head"><span className="section-title">Learning objectives</span></div>
            <ul style={{ marginBottom: 0 }}>
              {topic.objectives.map((objective) => <li key={objective} className="small">{objective}</li>)}
            </ul>
          </section>

          {lesson ? (
            <>
              {lesson.sections.map((section) => (
                <section className="section"><div className="section-head"><span className="section-title">Details</span></div>
                  {section.paragraphs.map((paragraph) => (
                    <p className="small" key={paragraph.slice(0, 40)}><Rich text={paragraph} /></p>
                  ))}
                  {section.bullets && (
                    <ul style={{ marginBottom: 0 }}>
                      {section.bullets.map((bullet) => <li key={bullet} className="small"><Rich text={bullet} /></li>)}
                    </ul>
                  )}
                </section>
              ))}

              <section className="section"><div className="section-head"><span className="section-title">Worked examples</span></div>
                <div className="stack">
                  {lesson.examples.map((example) => (
                    <div key={example.title}>
                      <div className="small" style={{ marginBottom: 6 }}>{example.title}</div>
                      <pre><code>{example.code}</code></pre>
                      <p className="tiny muted">{example.note}</p>
                    </div>
                  ))}
                </div>
              </section>

              <div className="grid grid-2">
                <section className="section"><div className="section-head"><span className="section-title">Where this shows up in real work</span></div>
                  <ul style={{ marginBottom: 0 }}>
                    {lesson.useCases.map((useCase) => <li key={useCase} className="small"><Rich text={useCase} /></li>)}
                  </ul>
                </section>
                <section className="section"><div className="section-head"><span className="section-title">Common mistakes</span></div>
                  <div className="stack">
                    {lesson.mistakes.map((mistake) => (
                      <div key={mistake.mistake}>
                        <div className="small"><Rich text={mistake.mistake} /></div>
                        <div className="tiny muted">Why: <Rich text={mistake.why} /></div>
                        <div className="tiny dim">Fix: <Rich text={mistake.fix} /></div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              <section className="section"><div className="section-head"><span className="section-title">Interview questions to be able to answer</span></div>
                <ul style={{ marginBottom: 0 }}>
                  {lesson.interviewQuestions.map((question) => <li key={question} className="small">{question}</li>)}
                </ul>
              </section>
            </>
          ) : (
            <section className="section"><div className="section-head"><span className="section-title">Lesson in progress</span></div>
              <p className="small">
                The lesson for this topic is being written. What exists now is the structure: objectives, prerequisites,
                the planned date and deadline, and the reference sources the lesson will be built from. Nothing here is
                presented as taught material until the lesson itself ships.
              </p>
              <p className="small muted">
                You can still use the topic for planning: mark it when you have studied it elsewhere, and the schedule and
                prerequisites stay honest.
              </p>
            </section>
          )}

          <section className="section"><div className="section-head"><span className="section-title">Sources</span></div>
            <SourceList
              sources={lesson?.sources ?? topic.sources}
              note={lesson ? 'Every claim in this lesson was written against these references; links were checked on the date shown.' : 'These are the references the lesson will be written against. They are official documentation or the project repository itself.'}
            />
          </section>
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
                  <section className="section"><div className="section-head"><span className="section-title">Details</span></div>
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
                  </section>
                );
              })}
              <section className="section"><div className="section-head"><span className="section-title">Practical task evidence</span></div>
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
              </section>
            </>
          ) : (
            <div className="empty">Exercises ship with the lesson for this topic.</div>
          )}
        </div>
      )}

      {tab === 'practice' && (
        <section className="section" id="scenario">
          <div className="section-head"><span className="section-title">Debug and apply</span></div>
          <p className="small muted">
            Level 5 needs two correct scenario answers and a revision interval of 2. Scenario questions are open-ended: they are listed
            here in full rather than mixed into a random practice round.
          </p>
          <ScenarioPractice topicId={topic.id} />
        </section>
      )}

      {tab === 'test' && <QuizRunner topicId={topic.id} mode="practice" />}
      {tab === 'assess' && (
        <div className="reading">
          <section className="section"><div className="section-head"><span className="section-title">Final assessment</span></div>
            <p className="small muted">
              Closed questions only, no hints, 80% to pass. Passing records the assessment that levels 3 and 4 depend on.
              Open-ended questions stay in practice mode, where the model answer and rubric are visible after you answer.
            </p>
          </section>
          <QuizRunner topicId={topic.id} mode="assessment" />
        </div>
      )}

      <section className="section"><div className="section-head"><span className="section-title">Mastery evidence</span></div>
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
        <div className="row wrap" style={{ marginTop: 12 }}>
          <button
            className="sm"
            onClick={() => {
              setTab('practice');
              window.setTimeout(() => document.getElementById('scenario')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
            }}
          >
            Answer the scenario questions
          </button>
          <a className="btn sm ghost" href="#/revision" style={{ textDecoration: 'none' }}>Open the revision queue</a>
        </div>
        <p className="tiny dim" style={{ marginTop: 8 }}>
          The revision interval moves one step each time you press "I recalled it" in the revision queue. The first review is due the day
          after you open a topic, the next three days after that, so reaching 2 takes two passed reviews on two different days. "Needs work"
          resets it to zero.
        </p>
      </section>
    </div>
  );
}
