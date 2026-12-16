import type { Question } from '../types';
import { week1Questions } from './questions-week1';
import { week2Questions } from './questions-week2';
import { week3Questions } from './questions-week3';
import { week4Questions } from './questions-week4';
import { week5Questions } from './questions-week5';
import { week6Questions } from './questions-week6';

export const questions: Question[] = [...week1Questions, ...week2Questions, ...week3Questions, ...week4Questions, ...week5Questions, ...week6Questions];
export const questionsByTopic = (topicId: string) => questions.filter((q) => q.topicId === topicId);
export const questionById = new Map(questions.map((q) => [q.id, q]));
