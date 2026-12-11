import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { AppState, MockRecord, Question, Settings } from '../types';
import { computeLevel, emptyTopicProgress, scheduleReview } from './mastery';
import { addDays, todayIso } from './dates';
import { PROXY_MODEL } from '../ai/proxy';

const STORAGE_KEY = 'ai-infra-learning-platform-v1';

export const DEFAULT_SETTINGS: Settings = {
  startDate: todayIso(),
  hoursPerDay: 3,
  daysPerWeek: 6,
  weeklyTargetHours: 18,
  shiftDays: 0,
  topicDelay: {},
  provider: 'openrouter',
  apiKey: '',
  model: PROXY_MODEL,
};

export function defaultState(): AppState {
  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS },
    topics: {},
    questions: {},
    projects: {},
    exercises: {},
    mocks: [],
    studyLog: {},
  };
}

// Older builds defaulted to a Gemini key. Free mode needs no key at all, so a
// stored Gemini setting moves to the proxy instead of failing quietly.
function migrateSettings(settings: Settings): Settings {
  const provider = String(settings.provider);
  if (provider !== 'openrouter' && provider !== 'sarvam') {
    return { ...settings, provider: 'openrouter', model: PROXY_MODEL };
  }
  return settings;
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw) as AppState;
    return {
      ...defaultState(),
      ...parsed,
      settings: migrateSettings({ ...DEFAULT_SETTINGS, ...parsed.settings }),
      topics: parsed.topics ?? {},
      questions: parsed.questions ?? {},
      projects: parsed.projects ?? {},
      exercises: parsed.exercises ?? {},
      mocks: parsed.mocks ?? [],
      studyLog: parsed.studyLog ?? {},
    };
  } catch {
    return defaultState();
  }
}

interface Ctx {
  state: AppState;
  update: (fn: (draft: AppState) => AppState) => void;
  markOpened: (topicId: string) => void;
  recordAnswer: (topicId: string, question: Question, correct: boolean) => void;
  recordAssessment: (topicId: string, score: number, total: number) => void;
  setPractical: (topicId: string, done: boolean) => void;
  setExplain: (topicId: string, done: boolean) => void;
  reviewTopic: (topicId: string, passed: boolean) => void;
  setSettings: (patch: Partial<Settings>) => void;
  setTopicDelay: (topicId: string, days: number) => void;
  setProject: (projectId: string, patch: Partial<AppState['projects'][string]>) => void;
  toggleMilestone: (projectId: string, milestoneId: string) => void;
  setExercise: (key: string, status: 'done' | 'needs-work') => void;
  addMock: (mock: MockRecord) => void;
  logStudy: (date: string, minutes: number) => void;
  importState: (json: string) => string;
  resetAll: () => void;
}

const AppContext = createContext<Ctx | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => load());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* storage full or blocked: progress stays in memory for this session */
    }
  }, [state]);

  const update = useCallback((fn: (draft: AppState) => AppState) => {
    setState((prev) => fn(structuredClone(prev)));
  }, []);

  const touchTopic = (draft: AppState, topicId: string) => {
    if (!draft.topics[topicId]) draft.topics[topicId] = emptyTopicProgress();
    draft.topics[topicId].lastStudiedAt = new Date().toISOString();
    return draft.topics[topicId];
  };

  const markOpened = useCallback((topicId: string) => {
    update((draft) => {
      const tp = touchTopic(draft, topicId);
      tp.opened = true;
      tp.level = computeLevel(tp);
      if (tp.review.dueAt === null) tp.review.dueAt = addDays(todayIso(), 1);
      return draft;
    });
  }, [update]);

  const recordAnswer = useCallback((topicId: string, question: Question, correct: boolean) => {
    update((draft) => {
      const tp = touchTopic(draft, topicId);
      tp.quizAttempts += 1;
      if (correct) tp.quizCorrect += 1;
      if (question.kind === 'scenario' && correct) tp.scenarioCorrect = Math.min(2, tp.scenarioCorrect + 1);
      const qp = draft.questions[question.id] ?? { attempts: 0, correct: 0, streak: 0 };
      qp.attempts += 1;
      if (correct) {
        qp.correct += 1;
        qp.streak += 1;
      } else {
        qp.streak = 0;
        qp.lastWrongAt = new Date().toISOString();
      }
      qp.lastSeenAt = new Date().toISOString();
      draft.questions[question.id] = qp;
      tp.level = computeLevel(tp);
      return draft;
    });
  }, [update]);

  const recordAssessment = useCallback((topicId: string, score: number, total: number) => {
    update((draft) => {
      const tp = touchTopic(draft, topicId);
      tp.assessment = { score, total, at: new Date().toISOString() };
      tp.level = computeLevel(tp);
      return draft;
    });
  }, [update]);

  const setPractical = useCallback((topicId: string, done: boolean) => {
    update((draft) => {
      const tp = touchTopic(draft, topicId);
      tp.practicalDone = done;
      tp.level = computeLevel(tp);
      return draft;
    });
  }, [update]);

  const setExplain = useCallback((topicId: string, done: boolean) => {
    update((draft) => {
      const tp = touchTopic(draft, topicId);
      tp.explainDone = done;
      tp.level = computeLevel(tp);
      return draft;
    });
  }, [update]);

  const reviewTopic = useCallback((topicId: string, passed: boolean) => {
    update((draft) => {
      const tp = touchTopic(draft, topicId);
      draft.topics[topicId] = scheduleReview(tp, passed);
      draft.topics[topicId].level = computeLevel(draft.topics[topicId]);
      return draft;
    });
  }, [update]);

  const setSettings = useCallback((patch: Partial<Settings>) => {
    update((draft) => {
      draft.settings = { ...draft.settings, ...patch };
      return draft;
    });
  }, [update]);

  const setTopicDelay = useCallback((topicId: string, days: number) => {
    update((draft) => {
      if (days === 0) delete draft.settings.topicDelay[topicId];
      else draft.settings.topicDelay[topicId] = days;
      return draft;
    });
  }, [update]);

  const setProject = useCallback((projectId: string, patch: Partial<AppState['projects'][string]>) => {
    update((draft) => {
      const current = draft.projects[projectId] ?? { status: 'not-started', milestones: {}, note: '' };
      draft.projects[projectId] = { ...current, ...patch };
      return draft;
    });
  }, [update]);

  const toggleMilestone = useCallback((projectId: string, milestoneId: string) => {
    update((draft) => {
      const current = draft.projects[projectId] ?? { status: 'not-started', milestones: {}, note: '' };
      const prev = current.milestones[milestoneId]?.done ?? false;
      current.milestones[milestoneId] = { done: !prev, at: !prev ? new Date().toISOString() : undefined };
      draft.projects[projectId] = current;
      return draft;
    });
  }, [update]);

  const setExercise = useCallback((key: string, status: 'done' | 'needs-work') => {
    update((draft) => {
      if (draft.exercises[key]?.status === status) delete draft.exercises[key];
      else draft.exercises[key] = { status, at: new Date().toISOString() };
      return draft;
    });
  }, [update]);

  const addMock = useCallback((mock: MockRecord) => {
    update((draft) => {
      draft.mocks = [mock, ...draft.mocks].slice(0, 200);
      return draft;
    });
  }, [update]);

  const logStudy = useCallback((date: string, minutes: number) => {
    update((draft) => {
      draft.studyLog[date] = Math.max(0, (draft.studyLog[date] ?? 0) + minutes);
      return draft;
    });
  }, [update]);

  const importState = useCallback((json: string) => {
    try {
      const parsed = JSON.parse(json) as AppState;
      if (!parsed || typeof parsed !== 'object' || !parsed.settings) return 'That file is not a platform export.';
      setState({ ...defaultState(), ...parsed, settings: { ...DEFAULT_SETTINGS, ...parsed.settings } });
      return 'Imported.';
    } catch {
      return 'Could not read that file as JSON.';
    }
  }, []);

  const resetAll = useCallback(() => {
    setState(defaultState());
  }, []);

  const value = useMemo<Ctx>(() => ({
    state, update, markOpened, recordAnswer, recordAssessment, setPractical, setExplain, reviewTopic,
    setSettings, setTopicDelay, setProject, toggleMilestone, setExercise, addMock, logStudy, importState, resetAll,
  }), [state, update, markOpened, recordAnswer, recordAssessment, setPractical, setExplain, reviewTopic,
    setSettings, setTopicDelay, setProject, toggleMilestone, setExercise, addMock, logStudy, importState, resetAll]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): Ctx {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
