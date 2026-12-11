import type { Settings, Topic, Week } from '../types';
import { addDays } from './dates';

export interface PlanBlock {
  kind: 'concept' | 'build' | 'test' | 'review' | 'deliverable';
  label: string;
  minutes: number;
  topicId?: string;
}

export interface PlanDay {
  date: string;
  week: number;
  dayIndex: number;
  study: boolean;
  topicIds: string[];
  blocks: PlanBlock[];
  deliverable?: string;
  isWeekDeadline: boolean;
}

export interface Plan {
  days: PlanDay[];
  byDate: Record<string, PlanDay>;
  weekDeadline: Record<number, string>;
  topicDue: Record<string, string>;
}

/**
 * Builds the day-by-day plan: 24 weeks, `daysPerWeek` study days per week,
 * four blocks per study day (concept, build, test, revision), a weekly
 * deliverable on the last study day, and a dated deadline per topic.
 */
export function buildPlan(settings: Settings, weeks: Week[], topics: Topic[]): Plan {
  const topicById = new Map(topics.map((t) => [t.id, t]));
  const days: PlanDay[] = [];
  const byDate: Record<string, PlanDay> = {};
  const weekDeadline: Record<number, string> = {};
  const topicDue: Record<string, string> = {};
  const studyDays = Math.min(7, Math.max(1, settings.daysPerWeek));

  for (const week of weeks) {
    const weekStart = addDays(settings.startDate, (week.n - 1) * 7 + settings.shiftDays);
    const weekTopics = week.topicIds.filter((id) => topicById.has(id));
    const perDay: Record<number, string[]> = {};
    weekTopics.forEach((id, i) => {
      const slot = Math.min(i, studyDays - 1);
      perDay[slot] = perDay[slot] ? [...perDay[slot], id] : [id];
    });

    for (let d = 0; d < 7; d++) {
      const date = addDays(weekStart, d);
      const study = d < studyDays;
      const dayTopicIds = perDay[d] ?? [];
      const isLastStudyDay = d === studyDays - 1;
      const blocks: PlanBlock[] = [];
      if (study) {
        const primary = dayTopicIds[0];
        const title = primary ? topicById.get(primary)?.title ?? '' : '';
        blocks.push({ kind: 'concept', label: `New concept: ${title}`, minutes: 60, topicId: primary });
        blocks.push({ kind: 'build', label: `Build / implement: ${title}`, minutes: 60, topicId: primary });
        blocks.push({ kind: 'test', label: 'Exercises, quizzes, debugging', minutes: 30, topicId: primary });
        blocks.push({ kind: 'review', label: 'Revision, recall and interview questions', minutes: 30, topicId: primary });
        if (isLastStudyDay) {
          blocks.push({ kind: 'deliverable', label: `Weekly deliverable: ${week.deliverable}`, minutes: 45, topicId: primary });
        }
      }
      const planDay: PlanDay = {
        date, week: week.n, dayIndex: d, study, topicIds: dayTopicIds, blocks,
        deliverable: isLastStudyDay ? week.deliverable : undefined,
        isWeekDeadline: isLastStudyDay,
      };
      days.push(planDay);
      byDate[date] = planDay;
      if (isLastStudyDay) weekDeadline[week.n] = date;
      for (const id of dayTopicIds) {
        const delay = settings.topicDelay[id] ?? 0;
        topicDue[id] = addDays(date, delay);
      }
    }
  }
  return { days, byDate, weekDeadline, topicDue };
}

export function planForDate(plan: Plan, date: string): PlanDay | undefined {
  return plan.byDate[date];
}

export function weekDays(plan: Plan, week: number): PlanDay[] {
  return plan.days.filter((d) => d.week === week);
}

export function currentWeekNumber(plan: Plan, date: string): number {
  const day = plan.byDate[date];
  if (day) return day.week;
  const first = plan.days[0]?.date;
  if (first && date < first) return 1;
  return plan.days[plan.days.length - 1]?.week ?? 24;
}
