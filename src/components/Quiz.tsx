import { useMemo, useState } from 'react';
import type { Question } from '../types';
import { useApp } from '../store/state';
import { pickQuestions } from '../store/mastery';
import { questionsByTopic } from '../data/questions';
import { Pill, Rich } from './ui';

const CLOSED = new Set(['mcq', 'multi', 'predict-output', 'find-bug']);

function sameSet(a: string[], b: string[]) {
  if (a.length !== b.length) return false;
  const sa = [...a].sort();
  const sb = [...b].sort();
  return sa.every((v, i) => v === sb[i]);
}

function QuestionCard({ question, onAnswered }: { question: Question; onAnswered: (correct: boolean) => void }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [hintIndex, setHintIndex] = useState(0);
  const [rubric, setRubric] = useState<boolean[]>(() => (question.rubric ?? []).map(() => false));
  const closed = CLOSED.has(question.kind);

  const toggle = (id: string) => {
    if (submitted) return;
    if (question.kind === 'multi') {
      setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    } else {
      setSelected([id]);
    }
  };

  const submitClosed = () => {
    if (selected.length === 0) return;
    const correct = sameSet(selected, question.correct ?? []);
    setSubmitted(true);
    onAnswered(correct);
  };

  const submitOpen = (coveredAll: boolean) => {
    setSubmitted(true);
    onAnswered(coveredAll);
  };

  const isCorrect = closed ? sameSet(selected, question.correct ?? []) : rubric.every(Boolean);

  return (
    <div className="card">
      <div className="row-between" style={{ marginBottom: 12 }}>
        <div className="row wrap" style={{ gap: 6 }}>
          <Pill tone="accent">{question.kind}</Pill>
          <Pill>difficulty {question.difficulty}</Pill>
        </div>
        <span className="tiny dim">{question.id}</span>
      </div>
      <p style={{ whiteSpace: 'pre-wrap' }}><Rich text={question.prompt} /></p>
      {question.code && <pre><code>{question.code}</code></pre>}

      {closed && question.choices && (
        <div style={{ marginTop: 12 }}>
          {question.choices.map((choice) => {
            const chosen = selected.includes(choice.id);
            const right = (question.correct ?? []).includes(choice.id);
            const cls = submitted ? (right ? 'choice correct' : chosen ? 'choice wrong' : 'choice') : chosen ? 'choice selected' : 'choice';
            return (
              <label className={cls} key={choice.id}>
                <input
                  type={question.kind === 'multi' ? 'checkbox' : 'radio'}
                  name={question.id}
                  checked={chosen}
                  onChange={() => toggle(choice.id)}
                  disabled={submitted}
                />
                <span><Rich text={choice.text} /></span>
              </label>
            );
          })}
        </div>
      )}

      {!closed && (
        <div style={{ marginTop: 12 }}>
          <textarea placeholder="Write your answer in your own words. You will grade it against the points below." />
          {question.rubric && (
            <div className="stack" style={{ marginTop: 10 }}>
              <div className="tiny muted">Grade yourself honestly: tick each point your answer actually covered.</div>
              {question.rubric.map((point, i) => (
                <label className="choice" key={point} style={{ marginBottom: 0 }}>
                  <input
                    type="checkbox"
                    checked={rubric[i]}
                    disabled={submitted}
                    onChange={() => setRubric((prev) => prev.map((v, j) => (j === i ? !v : v)))}
                  />
                  <span><Rich text={point} /></span>
                </label>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="row wrap" style={{ marginTop: 14 }}>
        {!submitted && closed && (
          <button className="primary" onClick={submitClosed} disabled={selected.length === 0}>Check answer</button>
        )}
        {!submitted && !closed && (
          <>
            <button className="primary" onClick={() => submitOpen(rubric.every(Boolean))} disabled={(question.rubric ?? []).length > 0 && !rubric.every(Boolean)}>
              Check answer
            </button>
            <button className="ghost" onClick={() => submitOpen(false)}>I missed key points</button>
          </>
        )}
        {!submitted && question.hints.length > 0 && (
          <button
            className="ghost"
            onClick={() => setHintIndex((i) => Math.min(i + 1, question.hints.length))}
            disabled={hintIndex >= question.hints.length}
          >
            {hintIndex === 0 ? 'Show a hint' : hintIndex >= question.hints.length ? 'No more hints' : 'Another hint'}
          </button>
        )}
        {hintIndex > 0 && !submitted && (
          <div className="small muted" style={{ width: '100%' }}>
            {question.hints.slice(0, hintIndex).map((hint) => <div key={hint}>- {hint}</div>)}
          </div>
        )}
      </div>

      {submitted && (
        <div className={`feedback ${isCorrect ? 'ok' : 'bad'}`}>
          <h4>{isCorrect ? 'Correct' : 'Not quite'}</h4>
          <p className="small"><Rich text={question.explanation} /></p>
          {!isCorrect && question.misconception && (
            <p className="small muted"><strong>Misconception:</strong> <Rich text={question.misconception} /></p>
          )}
          {!closed && question.modelAnswer && (
            <div style={{ marginTop: 10 }}>
              <div className="tiny muted" style={{ marginBottom: 4 }}>Model answer</div>
              <p className="small" style={{ whiteSpace: 'pre-wrap' }}><Rich text={question.modelAnswer} /></p>
            </div>
          )}
          <div className="tiny dim" style={{ marginTop: 8 }}>
            Sources: {question.sources.map((url, i) => (
              <span key={url}>{i > 0 ? ' / ' : ''}<a href={url} target="_blank" rel="noreferrer">{url.replace(/^https?:\/\//, '').slice(0, 60)}</a></span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function QuizRunner({ topicId, mode }: { topicId: string; mode: 'practice' | 'assessment' }) {
  const { state, recordAnswer, recordAssessment } = useApp();
  const [runId, setRunId] = useState(0);
  const [index, setIndex] = useState(0);
  const [results, setResults] = useState<boolean[]>([]);
  const [done, setDone] = useState(false);

  const all = questionsByTopic(topicId);
  const set = useMemo(() => {
    if (mode === 'assessment') {
      return all.filter((q) => CLOSED.has(q.kind)).slice(0, 8);
    }
    return pickQuestions(all, state, topicId, 5);
  }, [topicId, mode, runId]);

  if (all.length === 0) {
    return <div className="empty">No questions for this topic yet. The question bank ships with the lesson.</div>;
  }

  const restart = () => {
    setRunId((r) => r + 1);
    setIndex(0);
    setResults([]);
    setDone(false);
  };

  const current = set[index];
  const score = results.filter(Boolean).length;

  if (done || !current) {
    const total = results.length || 1;
    const pct = Math.round((score / total) * 100);
    const passed = pct >= 80;
    return (
      <div className="card">
        <h3>{mode === 'assessment' ? 'Assessment result' : 'Practice round complete'}</h3>
        <p className="muted small">
          {score} of {results.length} correct ({pct}%).
          {mode === 'assessment' && (passed ? ' Assessment passed at the 80% bar.' : ' Below the 80% bar, so this topic is not marked as assessed yet.')}
        </p>
        <div className="row" style={{ marginTop: 10 }}>
          <button className="primary" onClick={restart}>{mode === 'assessment' ? 'Retake assessment' : 'New practice round'}</button>
          <a className="btn" href={`#/topic/${topicId}`} style={{ textDecoration: 'none' }}>Back to topic</a>
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="row-between">
        <span className="tiny muted">Question {index + 1} of {set.length} / {mode === 'assessment' ? 'assessment' : 'adaptive practice'}</span>
        <span className="tiny muted">Correct so far: {score}</span>
      </div>
      <QuestionCard
        key={current.id}
        question={current}
        onAnswered={(correct) => {
          recordAnswer(topicId, current, correct);
          const next = [...results, correct];
          setResults(next);
          if (index + 1 >= set.length) {
            setDone(true);
            if (mode === 'assessment') recordAssessment(topicId, next.filter(Boolean).length, next.length);
          }
        }}
      />
      {index + 1 < set.length && (
        <div className="row">
          <button onClick={() => setIndex((i) => i + 1)}>Next question</button>
          <button className="ghost" onClick={() => { setDone(true); if (mode === 'assessment') recordAssessment(topicId, score, results.length); }}>End round</button>
        </div>
      )}
    </div>
  );
}

/**
 * Scenario questions, surfaced directly instead of through adaptive selection.
 * Level 5 requires two correct scenario answers, so this list has to be
 * reachable without passing a gate first.
 */
export function ScenarioPractice({ topicId }: { topicId: string }) {
  const { state, recordAnswer } = useApp();
  const scenarios = questionsByTopic(topicId).filter((q) => q.kind === 'scenario');
  const correct = state.topics[topicId]?.scenarioCorrect ?? 0;

  if (scenarios.length === 0) {
    return <div className="empty">No scenario questions for this topic yet.</div>;
  }

  return (
    <div className="stack">
      <p className="small muted">
        {correct} of 2 correct recorded for this topic. These are open questions: answer out loud or in writing first, then open the
        model answer and tick the rubric honestly.
      </p>
      {scenarios.map((question, index) => (
        <div key={question.id}>
          <div className="tiny dim" style={{ marginBottom: 6 }}>Scenario {index + 1} of {scenarios.length}</div>
          <QuestionCard question={question} onAnswered={(isCorrect) => recordAnswer(topicId, question, isCorrect)} />
        </div>
      ))}
    </div>
  );
}
