import type { Question } from '../types';
import { week1Questions } from './questions-week1';
import { week2Questions } from './questions-week2';

export const questions: Question[] = [...week1Questions, ...week2Questions];
export const questionsByTopic = (topicId: string) => questions.filter((q) => q.topicId === topicId);
export const questionById = new Map(questions.map((q) => [q.id, q]));
