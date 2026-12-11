import type { Source } from '../types';
import { lessons } from '../data/lessons';
import { questions } from '../data/questions';
import { topicById } from '../data/curriculum';

export interface Chunk {
  id: string;
  topicId: string;
  topicTitle: string;
  kind: 'lesson' | 'example' | 'mistake' | 'exercise' | 'quiz';
  text: string;
  sources: Source[];
}

const STOP = new Set(['the', 'and', 'for', 'with', 'what', 'why', 'how', 'does', 'did', 'are', 'was', 'were', 'can', 'could', 'should', 'would', 'this', 'that', 'these', 'those', 'from', 'into', 'about', 'when', 'which', 'while', 'have', 'has', 'had', 'not', 'you', 'your', 'its', 'but', 'all', 'any', 'one', 'two', 'use', 'using', 'used', 'get', 'got', 'there', 'then', 'than', 'them', 'they', 'will', 'would']);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9_+\-.#\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP.has(t));
}

let index: { chunk: Chunk; terms: Map<string, number>; length: number }[] | null = null;
let docFreq: Map<string, number> | null = null;

function buildIndex() {
  const chunks: Chunk[] = [];
  for (const lesson of lessons) {
    const topic = topicById.get(lesson.topicId);
    const title = topic?.title ?? lesson.topicId;
    lesson.sections.forEach((section, i) => {
      chunks.push({
        id: `${lesson.topicId}-s${i}`,
        topicId: lesson.topicId,
        topicTitle: title,
        kind: 'lesson',
        text: [section.heading, ...section.paragraphs, ...(section.bullets ?? [])].join(' '),
        sources: lesson.sources,
      });
    });
    lesson.examples.forEach((example, i) => {
      chunks.push({
        id: `${lesson.topicId}-e${i}`,
        topicId: lesson.topicId,
        topicTitle: title,
        kind: 'example',
        text: `${example.title}. ${example.note} ${example.code}`,
        sources: lesson.sources,
      });
    });
    lesson.mistakes.forEach((mistake, i) => {
      chunks.push({
        id: `${lesson.topicId}-m${i}`,
        topicId: lesson.topicId,
        topicTitle: title,
        kind: 'mistake',
        text: `${mistake.mistake} ${mistake.why} ${mistake.fix}`,
        sources: lesson.sources,
      });
    });
    lesson.exercises.forEach((exercise, i) => {
      chunks.push({
        id: `${lesson.topicId}-x${i}`,
        topicId: lesson.topicId,
        topicTitle: title,
        kind: 'exercise',
        text: `${exercise.prompt} ${exercise.solution}`,
        sources: lesson.sources,
      });
    });
  }
  for (const question of questions) {
    const topic = topicById.get(question.topicId);
    chunks.push({
      id: question.id,
      topicId: question.topicId,
      topicTitle: topic?.title ?? question.topicId,
      kind: 'quiz',
      text: `${question.prompt} ${question.code ?? ''} ${question.explanation} ${question.modelAnswer ?? ''}`,
      sources: topic?.sources ?? [],
    });
  }

  const df = new Map<string, number>();
  const built = chunks.map((chunk) => {
    const tokens = tokenize(`${chunk.topicTitle} ${chunk.text}`);
    const terms = new Map<string, number>();
    for (const token of tokens) terms.set(token, (terms.get(token) ?? 0) + 1);
    for (const term of terms.keys()) df.set(term, (df.get(term) ?? 0) + 1);
    return { chunk, terms, length: tokens.length };
  });
  index = built;
  docFreq = df;
}

/** Lightweight BM25-style retrieval over the platform's own content. */
export function retrieve(query: string, k = 6): Chunk[] {
  return retrieveScored(query, k).map((hit) => hit.chunk);
}

/** Same retrieval with the BM25 score, so callers can judge relevance. */
export function retrieveScored(query: string, k = 6): { chunk: Chunk; score: number }[] {
  if (!index || !docFreq) buildIndex();
  const docs = index as { chunk: Chunk; terms: Map<string, number>; length: number }[];
  const df = docFreq as Map<string, number>;
  const queryTerms = tokenize(query);
  if (queryTerms.length === 0) return [];
  const avgLen = docs.reduce((sum, d) => sum + d.length, 0) / docs.length;
  const N = docs.length;
  const scored = docs.map((doc) => {
    let score = 0;
    for (const term of queryTerms) {
      const tf = doc.terms.get(term) ?? 0;
      if (tf === 0) continue;
      const idf = Math.log(1 + (N - (df.get(term) ?? 0) + 0.5) / ((df.get(term) ?? 0) + 0.5));
      score += idf * ((tf * 2.2) / (tf + 1.2 * (0.25 + 0.75 * (doc.length / avgLen))));
    }
    return { chunk: doc.chunk, score };
  });
  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k);
}

export function nearestTopics(query: string, k = 3) {
  const chunks = retrieve(query, 12);
  const seen = new Set<string>();
  const out: { topicId: string; topicTitle: string }[] = [];
  for (const chunk of chunks) {
    if (seen.has(chunk.topicId)) continue;
    seen.add(chunk.topicId);
    out.push({ topicId: chunk.topicId, topicTitle: chunk.topicTitle });
    if (out.length >= k) break;
  }
  return out;
}
