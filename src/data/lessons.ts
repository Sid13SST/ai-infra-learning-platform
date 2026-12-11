import type { Lesson } from '../types';
import { week1Lessons } from './lessons-week1';
import { week2Lessons } from './lessons-week2';

export const lessons: Lesson[] = [...week1Lessons, ...week2Lessons];
export const lessonByTopic = new Map(lessons.map((l) => [l.topicId, l]));
