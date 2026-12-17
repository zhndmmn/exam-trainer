import type { Question } from './types';

/** Перемешивание Фишера — Йетса. Возвращает новый массив. */
export function shuffle<T>(items: readonly T[]): T[] {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** Случайное целое в диапазоне [min, max] включительно. */
export function randomInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

export interface ShuffleOptions {
  questions: boolean;
  options: boolean;
}

/**
 * Готовит вопросы к запуску: по настройкам перемешивает порядок вопросов
 * и/или порядок вариантов. Выключенная настройка сохраняет порядок из Word-файла.
 */
export function shuffleQuiz(
  questions: readonly Question[],
  mode: ShuffleOptions = { questions: true, options: true },
): Question[] {
  const ordered = mode.questions ? shuffle(questions) : questions.slice();
  return mode.options ? ordered.map((q) => ({ ...q, options: shuffle(q.options) })) : ordered;
}

/** Русское склонение по числу: plural(2, 'ответ', 'ответа', 'ответов') → «ответа». */
export function plural(n: number, one: string, few: string, many: string): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

/** «ответ / ответа / ответов» для числа n. */
export function pluralAnswers(n: number): string {
  return plural(n, 'ответ', 'ответа', 'ответов');
}
