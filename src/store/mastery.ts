import type { AppState, Question, TopicProgress } from '../types';
import { addDays, todayIso } from './dates';

export const LEVEL_NAMES = [
  'Not started',
  'Learning',
  'Practicing',
  'Can explain independently',
  'Can implement independently',
  'Can debug and apply in unfamiliar scenarios',
] as const;

export const LEVEL_SHORT = ['Not started', 'Learning', 'Practicing', 'Explains', 'Implements', 'Debug + apply'];

/** Spaced repetition ladder in days. */
export const INTERVALS = [1, 3, 7, 16, 35, 60];

export function emptyTopicProgress(): TopicProgress {
  return {
    level: 0,
    opened: false,
    quizAttempts: 0,
    quizCorrect: 0,
    practicalDone: false,
    explainDone: false,
    scenarioCorrect: 0,
    review: { interval: 0, dueAt: null, lastReviewedAt: null, lapses: 0 },
  };
}

/**
 * Mastery is evidence based. A level is only granted when its evidence exists:
 * the assessment is part of every level from 3 up, and a practical task is
 * required for level 4, exactly as the curriculum spec states.
 */
export function computeLevel(tp: TopicProgress | undefined): 0 | 1 | 2 | 3 | 4 | 5 {
  if (!tp) return 0;
  const accuracy = tp.quizAttempts > 0 ? tp.quizCorrect / tp.quizAttempts : 0;
  const assessmentPassed = !!tp.assessment && tp.assessment.total > 0 && tp.assessment.score / tp.assessment.total >= 0.8;

  if (!tp.opened && tp.quizAttempts === 0 && !tp.assessment && !tp.practicalDone) return 0;
  let level: 0 | 1 | 2 | 3 | 4 | 5 = 1;
  if ((tp.quizAttempts >= 3 && accuracy >= 0.6) || tp.practicalDone) level = 2;
  if (assessmentPassed && tp.explainDone) level = 3;
  if (assessmentPassed && tp.practicalDone) level = 4;
  if (level === 4 && tp.scenarioCorrect >= 2 && tp.review.interval >= 2) level = 5;
  return level;
}

export function levelEvidence(tp: TopicProgress | undefined) {
  if (!tp) return [];
  const accuracy = tp.quizAttempts > 0 ? Math.round((tp.quizCorrect / tp.quizAttempts) * 100) : 0;
  return [
    { label: 'Lesson opened', done: tp.opened },
    { label: `Quiz practice: ${tp.quizAttempts} answered, ${accuracy}% correct (needs 3 answers at 60%)`, done: tp.quizAttempts >= 3 && accuracy >= 60 },
    { label: 'Practical task completed', done: tp.practicalDone },
    { label: 'Explain-it-yourself check', done: tp.explainDone },
    {
      label: tp.assessment
        ? `Assessment: ${tp.assessment.score}/${tp.assessment.total} (${Math.round((tp.assessment.score / tp.assessment.total) * 100)}%, needs 80%)`
        : 'Assessment: not taken (needs 80%)',
      done: !!tp.assessment && tp.assessment.score / tp.assessment.total >= 0.8,
    },
    { label: `Scenario questions correct: ${tp.scenarioCorrect} of 2 (Practice tab, Debug and apply)`, done: tp.scenarioCorrect >= 2 },
    { label: `Revision interval reached: ${tp.review.interval} of 2 (pass a review in the revision queue, twice on different days)`, done: tp.review.interval >= 2 },
  ];
}

export function scheduleReview(tp: TopicProgress, passed: boolean): TopicProgress {
  const next: TopicProgress = { ...tp, review: { ...tp.review } };
  if (!passed) {
    next.review.interval = 0;
    next.review.lapses += 1;
    next.review.dueAt = addDays(todayIso(), INTERVALS[0]);
  } else {
    next.review.interval = Math.min(next.review.interval + 1, INTERVALS.length - 1);
    next.review.dueAt = addDays(todayIso(), INTERVALS[next.review.interval]);
  }
  next.review.lastReviewedAt = todayIso();
  return next;
}

export function dueReviews(state: AppState): { topicId: string; dueAt: string }[] {
  const today = todayIso();
  return Object.entries(state.topics)
    .filter(([, tp]) => tp.review.dueAt && tp.review.dueAt <= today)
    .map(([topicId, tp]) => ({ topicId, dueAt: tp.review.dueAt as string }))
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}

/**
 * Adaptive selection: weak recent performance serves easier questions with
 * hints first; strong performance moves difficulty up. Scenario and explain
 * kinds are held back until the topic is at least practicing.
 */
export function pickQuestions(questions: Question[], state: AppState, topicId: string, count: number): Question[] {
  const topicQuestions = questions.filter((q) => q.topicId === topicId);
  const tp = state.topics[topicId];
  const accuracy = tp && tp.quizAttempts > 0 ? tp.quizCorrect / tp.quizAttempts : 0.5;
  const targetDifficulty = accuracy < 0.5 ? 1 : accuracy < 0.8 ? 2 : 3;
  const openKindsAllowed = accuracy >= 0.6;
  const scored = topicQuestions
    .filter((q) => openKindsAllowed || (q.kind !== 'scenario' && q.kind !== 'tradeoff' && q.kind !== 'explain'))
    .map((q) => {
      const qp = state.questions[q.id];
      const unseen = !qp || qp.attempts === 0;
      const wrongRecently = !!qp?.lastWrongAt;
      let score = 0;
      if (q.difficulty === targetDifficulty) score += 4;
      if (Math.abs(q.difficulty - targetDifficulty) === 1) score += 2;
      if (unseen) score += 3;
      if (wrongRecently) score += 5;
      return { q, score: score + Math.random() };
    });
  return scored.sort((a, b) => b.score - a.score).slice(0, count).map((s) => s.q);
}
