import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../store/state';
import { interviewCategories } from '../data/interview';
import { fmtDate } from '../store/dates';
import { Pill } from '../components/ui';

function pick<T>(items: T[], count: number): T[] {
  const copy = [...items];
  const out: T[] = [];
  while (copy.length > 0 && out.length < count) {
    out.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
  }
  return out;
}

export function InterviewPage() {
  const { state, addMock } = useApp();
  const [categoryId, setCategoryId] = useState(interviewCategories[0].id);
  const [running, setRunning] = useState(false);
  const [questions, setQuestions] = useState<string[]>([]);
  const [questionIds, setQuestionIds] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [answers, setAnswers] = useState<string[]>([]);
  const [remaining, setRemaining] = useState(0);
  const [selfScore, setSelfScore] = useState(3);
  const [notes, setNotes] = useState('');
  const [showPoints, setShowPoints] = useState<string | null>(null);
  const startedAt = useRef<string>(new Date().toISOString());
  const category = interviewCategories.find((c) => c.id === categoryId) ?? interviewCategories[0];

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setRemaining((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  const start = () => {
    const chosen = pick(category.prompts, 3);
    setQuestions(chosen.map((p) => p.question));
    setQuestionIds(chosen.map((p) => p.id));
    setIndex(0);
    setAnswers([]);
    setAnswer('');
    setRemaining(category.minutesPerQuestion * 60);
    setRunning(true);
    setNotes('');
    setSelfScore(3);
    startedAt.current = new Date().toISOString();
  };

  const advance = () => {
    const nextAnswers = [...answers, answer];
    setAnswers(nextAnswers);
    setAnswer('');
    if (index + 1 >= questions.length) {
      const minutes = Math.max(1, Math.round((Date.now() - new Date(startedAt.current).getTime()) / 60000));
      addMock({
        id: `mock-${Date.now()}`,
        at: new Date().toISOString(),
        category: category.title,
        questionIds,
        minutes,
        selfScore,
        notes: `${nextAnswers.join('\n---\n')}${notes ? `\n\nNotes: ${notes}` : ''}`,
      });
      setRunning(false);
      return;
    }
    setIndex((i) => i + 1);
    setRemaining(category.minutesPerQuestion * 60);
  };

  const mmss = useMemo(() => {
    const minutes = Math.floor(remaining / 60);
    const seconds = remaining % 60;
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
  }, [remaining]);

  return (
    <div className="page">
      <div className="topbar">
        <div>
          <div className="eyebrow">Interview preparation</div>
          <h1>Timed mocks</h1>
          <div className="sub">Three questions per mock, one timer per question, then a self-score against the key points.</div>
        </div>
        <Pill tone="accent">{state.mocks.length} mocks recorded</Pill>
      </div>

      {!running && (
        <section className="section"><div className="section-head"><span className="section-title">Start a mock</span></div>
          <div className="row wrap" style={{ alignItems: 'flex-end', gap: 10 }}>
            <label className="field" style={{ margin: 0, minWidth: 280 }}>
              <span>Category</span>
              <select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
                {interviewCategories.map((item) => (
                  <option key={item.id} value={item.id}>{item.title} ({item.prompts.length} questions)</option>
                ))}
              </select>
            </label>
            <button className="primary" onClick={start}>Start timed mock</button>
          </div>
          <p className="tiny dim" style={{ marginTop: 10 }}>
            {category.minutesPerQuestion} minutes per question. Answer out loud first, then type the outline of what you said.
          </p>
        </section>
      )}

      {running && (
        <section className="section">
          <div className="section-head">
            <span className="section-title">Question {index + 1} of {questions.length}</span>
            <span className="timer">{mmss}</span>
          </div>
          <p style={{ whiteSpace: 'pre-wrap', fontSize: 17 }}>{questions[index]}</p>
          <textarea
            value={answer}
            placeholder="Your answer: the mechanism, the complexity, the limits, the alternative you would consider."
            onChange={(event) => setAnswer(event.target.value)}
            style={{ minHeight: 140 }}
          />
          <div className="row wrap" style={{ marginTop: 12 }}>
            <button className="primary" onClick={advance}>{index + 1 >= questions.length ? 'Finish mock' : 'Next question'}</button>
            <label className="row small" style={{ gap: 6 }}>
              <span className="muted">Self-score</span>
              <select value={selfScore} onChange={(event) => setSelfScore(Number(event.target.value))} style={{ width: 90 }}>
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}/5</option>)}
              </select>
            </label>
          </div>
        </section>
      )}

      <div className="grid grid-2" style={{ marginTop: 16 }}>
        <section className="section"><div className="section-head"><span className="section-title">Question bank</span></div>
          <div className="stack">
            {category.prompts.map((prompt) => (
              <div key={prompt.id}>
                <div className="row-between">
                  <span className="small">{prompt.question}</span>
                  {prompt.keyPoints && (
                    <button className="sm ghost" onClick={() => setShowPoints(showPoints === prompt.id ? null : prompt.id)}>
                      {showPoints === prompt.id ? 'hide' : 'key points'}
                    </button>
                  )}
                </div>
                {showPoints === prompt.id && prompt.keyPoints && (
                  <ul style={{ marginTop: 6, marginBottom: 0 }}>
                    {prompt.keyPoints.map((point) => <li key={point} className="tiny muted">{point}</li>)}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="section"><div className="section-head"><span className="section-title">Mock history</span></div>
          {state.mocks.length === 0 ? (
            <p className="small dim">No mocks yet. Three timed mocks per category is the minimum before the interview weeks.</p>
          ) : (
            <div className="stack">
              {state.mocks.slice(0, 8).map((mock) => (
                <div key={mock.id} className="card card-tight inset">
                  <div className="row-between">
                    <span className="small">{mock.category}</span>
                    <span className="tiny mono dim">{mock.selfScore}/5</span>
                  </div>
                  <div className="tiny dim">{fmtDate(mock.at.slice(0, 10))} / {mock.minutes} min / {mock.questionIds.length} questions</div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
