export type ModuleId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I';

export interface Module {
  id: ModuleId;
  name: string;
  weightPct: number;
  summary: string;
}

export type SourceType = 'official-docs' | 'pep' | 'repo' | 'primary';

export interface Source {
  title: string;
  url: string;
  type: SourceType;
  /** Date the link was last checked by the platform author, ISO yyyy-mm-dd. */
  checked: string;
}

export interface Topic {
  id: string;
  week: number;
  title: string;
  module: ModuleId;
  hours: number;
  objectives: string[];
  prereqs: string[];
  /** True only when a full lesson is shipped. Placeholders say so in the UI. */
  hasLesson: boolean;
  sources: Source[];
}

export interface Week {
  n: number;
  month: number;
  title: string;
  focus: string;
  topicIds: string[];
  deliverable: string;
  projectId?: string;
}

export interface LessonSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LessonExample {
  title: string;
  code: string;
  note: string;
}

export interface Exercise {
  kind: 'coding' | 'debugging';
  prompt: string;
  starter?: string;
  solution: string;
  note: string;
}

export interface Lesson {
  topicId: string;
  objectives: string[];
  sections: LessonSection[];
  examples: LessonExample[];
  useCases: string[];
  mistakes: { mistake: string; why: string; fix: string }[];
  exercises: Exercise[];
  interviewQuestions: string[];
  sources: Source[];
}

export type QuestionKind =
  | 'mcq'
  | 'multi'
  | 'predict-output'
  | 'find-bug'
  | 'explain'
  | 'scenario'
  | 'tradeoff'
  | 'short-code';

export interface Question {
  id: string;
  topicId: string;
  kind: QuestionKind;
  difficulty: 1 | 2 | 3;
  prompt: string;
  code?: string;
  choices?: { id: string; text: string }[];
  correct?: string[];
  explanation: string;
  misconception?: string;
  hints: string[];
  modelAnswer?: string;
  rubric?: string[];
  sources: string[];
}

export interface ProjectMilestone {
  id: string;
  title: string;
}

export interface Project {
  id: string;
  title: string;
  weeks: number[];
  goal: string;
  milestones: ProjectMilestone[];
  deliverables: string[];
  reviewQuestions: string[];
}

export interface InterviewCategory {
  id: string;
  title: string;
  minutesPerQuestion: number;
  prompts: { id: string; question: string; keyPoints?: string[]; topicId?: string }[];
}

export interface TopicProgress {
  level: 0 | 1 | 2 | 3 | 4 | 5;
  opened: boolean;
  quizAttempts: number;
  quizCorrect: number;
  assessment?: { score: number; total: number; at: string };
  practicalDone: boolean;
  explainDone: boolean;
  scenarioCorrect: number;
  lastStudiedAt?: string;
  review: { interval: number; dueAt: string | null; lastReviewedAt: string | null; lapses: number };
  note?: string;
}

export interface QuestionProgress {
  attempts: number;
  correct: number;
  streak: number;
  lastWrongAt?: string;
  lastSeenAt?: string;
}

export interface ProjectProgress {
  status: 'not-started' | 'in-progress' | 'done';
  milestones: Record<string, { done: boolean; at?: string }>;
  note: string;
}

export interface MockRecord {
  id: string;
  at: string;
  category: string;
  questionIds: string[];
  minutes: number;
  selfScore: number;
  notes: string;
}

export interface Settings {
  startDate: string;
  hoursPerDay: number;
  daysPerWeek: number;
  weeklyTargetHours: number;
  shiftDays: number;
  topicDelay: Record<string, number>;
  provider: 'openrouter' | 'sarvam';
  apiKey: string;
  model: string;
}

export interface ExerciseProgress {
  status: 'done' | 'needs-work';
  at: string;
}

export interface AppState {
  version: number;
  settings: Settings;
  topics: Record<string, TopicProgress>;
  questions: Record<string, QuestionProgress>;
  projects: Record<string, ProjectProgress>;
  exercises: Record<string, ExerciseProgress>;
  mocks: MockRecord[];
  studyLog: Record<string, number>;
}
