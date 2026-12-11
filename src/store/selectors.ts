import type { AppState, Topic } from '../types';
import { topics, weeks, modules, topicById } from '../data/curriculum';
import { buildPlan, type Plan } from './schedule';
import { computeLevel, dueReviews } from './mastery';
import { addDays, todayIso, daysBetween } from './dates';

export function makePlan(state: AppState): Plan {
  return buildPlan(state.settings, weeks, topics);
}

export function topicLevel(state: AppState, topicId: string): number {
  return computeLevel(state.topics[topicId]);
}

export function missingPrereqs(state: AppState, topic: Topic): Topic[] {
  return topic.prereqs
    .map((id) => topicById.get(id))
    .filter((t): t is Topic => !!t)
    .filter((t) => topicLevel(state, t.id) < 2);
}

export function isUnlocked(state: AppState, topic: Topic): boolean {
  return missingPrereqs(state, topic).length === 0;
}

export interface Summary {
  total: number;
  started: number;
  mastered: number;
  practicing: number;
  completionPct: number;
  quizAttempts: number;
  quizCorrect: number;
  assessmentAvg: number | null;
  assessmentsTaken: number;
  due: number;
  weakTopics: { topicId: string; title: string; accuracy: number; attempts: number }[];
  moduleMastery: { id: string; name: string; weight: number; pct: number; topics: number }[];
  weeklyMinutes: number;
  targetMinutes: number;
  overdueWeeks: { week: number; deadline: string; missed: number }[];
}

export function summarise(state: AppState, plan: Plan): Summary {
  const total = topics.length;
  let started = 0;
  let mastered = 0;
  let practicing = 0;
  let quizAttempts = 0;
  let quizCorrect = 0;
  let assessmentSum = 0;
  let assessmentsTaken = 0;
  const weakTopics: Summary['weakTopics'] = [];

  for (const topic of topics) {
    const tp = state.topics[topic.id];
    const level = computeLevel(tp);
    if (level >= 1) started += 1;
    if (level >= 2) practicing += 1;
    if (level >= 4) mastered += 1;
    if (tp) {
      quizAttempts += tp.quizAttempts;
      quizCorrect += tp.quizCorrect;
      if (tp.assessment && tp.assessment.total > 0) {
        assessmentsTaken += 1;
        assessmentSum += tp.assessment.score / tp.assessment.total;
      }
      if (tp.quizAttempts >= 3) {
        const accuracy = tp.quizCorrect / tp.quizAttempts;
        if (accuracy < 0.7) weakTopics.push({ topicId: topic.id, title: topic.title, accuracy, attempts: tp.quizAttempts });
      }
    }
  }
  weakTopics.sort((a, b) => a.accuracy - b.accuracy);

  const moduleMastery = modules.map((module) => {
    const moduleTopics = topics.filter((t) => t.module === module.id);
    const sum = moduleTopics.reduce((acc, t) => acc + computeLevel(state.topics[t.id]), 0);
    const max = moduleTopics.length * 5;
    return {
      id: module.id,
      name: module.name,
      weight: module.weightPct,
      topics: moduleTopics.length,
      pct: max === 0 ? 0 : Math.round((sum / max) * 100),
    };
  });

  const today = todayIso();
  const weekStart = addDays(today, -6);
  let weeklyMinutes = 0;
  for (const [date, minutes] of Object.entries(state.studyLog)) {
    if (date >= weekStart && date <= today) weeklyMinutes += minutes;
  }

  const overdueWeeks: Summary['overdueWeeks'] = [];
  for (const week of weeks) {
    const deadline = plan.weekDeadline[week.n];
    if (!deadline || deadline >= today) continue;
    const missed = week.topicIds.filter((id) => topicLevel(state, id) < 4).length;
    if (missed > 0) overdueWeeks.push({ week: week.n, deadline, missed });
  }

  return {
    total,
    started,
    mastered,
    practicing,
    completionPct: Math.round((mastered / total) * 100),
    quizAttempts,
    quizCorrect,
    assessmentAvg: assessmentsTaken ? Math.round((assessmentSum / assessmentsTaken) * 100) : null,
    assessmentsTaken,
    due: dueReviews(state).length,
    weakTopics: weakTopics.slice(0, 4),
    moduleMastery,
    weeklyMinutes,
    targetMinutes: state.settings.weeklyTargetHours * 60,
    overdueWeeks: overdueWeeks.slice(-6).reverse(),
  };
}

export function daysUntil(date: string): number {
  return daysBetween(todayIso(), date);
}

export function nextDeadlines(plan: Plan, count = 4) {
  const today = todayIso();
  return Object.entries(plan.weekDeadline)
    .filter(([, date]) => date >= today)
    .sort((a, b) => a[1].localeCompare(b[1]))
    .slice(0, count)
    .map(([week, date]) => ({ week: Number(week), date }));
}
