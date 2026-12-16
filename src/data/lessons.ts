import type { Lesson } from '../types';
import { week1Lessons } from './lessons-week1';
import { week2Lessons } from './lessons-week2';
import { week3Lessons } from './lessons-week3';
import { week4Lessons } from './lessons-week4';
import { week5Lessons } from './lessons-week5';
import { week6Lessons } from './lessons-week6';

export const lessons: Lesson[] = [...week1Lessons, ...week2Lessons, ...week3Lessons, ...week4Lessons, ...week5Lessons, ...week6Lessons];
export const lessonByTopic = new Map(lessons.map((l) => [l.topicId, l]));
