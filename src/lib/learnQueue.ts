import type { LearnStats, Question } from './types';
import { randomInt, shuffle, shuffleQuiz, type ShuffleOptions } from './random';

export const MIN_DELAY = 5;
export const MAX_DELAY = 10;

interface RepeatItem {
  id: string;
  /** Вопрос можно показать, когда счётчик показов достигнет этого значения */
  dueAt: number;
}

export interface LearnState {
  byId: Record<string, Question>;
  order: string[];
  /** Ещё ни разу не показанные вопросы (в перемешанном порядке) */
  newQueue: string[];
  /** Очередь повторов */
  repeat: RepeatItem[];
  /** Сколько раз вообще показывался какой-либо вопрос */
  shown: number;
  /** Перемешивать ли варианты при каждом показе */
  shuffleOptions: boolean;
  /**
   * Текущий показ: вопрос, уникальный ключ показа и номер попытки для этого вопроса
   * (1 — первый показ, 2 — первый повтор и т. д.)
   */
  current: { question: Question; key: number; attempt: number } | null;
  learned: string[];
  attemptsById: Record<string, number>;
  wrongById: Record<string, number>;
  attempts: number;
  correctTotal: number;
  correctFirstTry: number;
  wrong: number;
  repeatAttempts: number;
}

export function createLearnState(
  questions: readonly Question[],
  mode: ShuffleOptions = { questions: true, options: true },
): LearnState {
  const shuffled = shuffleQuiz(questions, mode);
  const byId: Record<string, Question> = {};
  shuffled.forEach((q) => (byId[q.id] = q));
  const order = shuffled.map((q) => q.id);
  const state: LearnState = {
    byId,
    order,
    newQueue: order.slice(),
    repeat: [],
    shown: 0,
    shuffleOptions: mode.options,
    current: null,
    learned: [],
    attemptsById: {},
    wrongById: {},
    attempts: 0,
    correctTotal: 0,
    correctFirstTry: 0,
    wrong: 0,
    repeatAttempts: 0,
  };
  return pickNext(state, null);
}

/**
 * Выбирает следующий вопрос:
 * 1) повтор, у которого истекла задержка (самый «старый» первым);
 * 2) иначе — новый вопрос;
 * 3) если новых нет, а задержки ещё не истекли — ближайший повтор,
 *    по возможности не тот же самый вопрос, что был только что.
 */
export function pickNext(state: LearnState, lastId: string | null): LearnState {
  const repeat = state.repeat.slice().sort((a, b) => a.dueAt - b.dueAt);
  let nextId: string | null = null;
  let newQueue = state.newQueue;

  const ready = repeat.find((r) => r.dueAt <= state.shown);
  if (ready) {
    nextId = ready.id;
  } else if (newQueue.length > 0) {
    nextId = newQueue[0];
    newQueue = newQueue.slice(1);
  } else if (repeat.length > 0) {
    const other = repeat.find((r) => r.id !== lastId);
    nextId = (other ?? repeat[0]).id;
  }

  if (nextId === null) {
    return { ...state, current: null };
  }

  const isRepeat = repeat.some((r) => r.id === nextId);
  const base = state.byId[nextId];
  // При повторном показе заново перемешиваем варианты (если это включено),
  // чтобы запоминать ответ, а не его позицию
  const question = isRepeat && state.shuffleOptions ? { ...base, options: shuffle(base.options) } : base;
  // Номер попытки: сколько раз вопрос уже открывался + 1. Сохраняется, пока вопрос в очереди повторов
  const attempt = (state.attemptsById[nextId] ?? 0) + 1;

  return {
    ...state,
    newQueue,
    repeat: repeat.filter((r) => r.id !== nextId),
    shown: state.shown + 1,
    current: { question, key: state.shown + 1, attempt },
  };
}

/** Фиксирует ответ на текущий вопрос (без перехода к следующему). */
export function recordAnswer(
  state: LearnState,
  correct: boolean,
  delay: () => number = () => randomInt(MIN_DELAY, MAX_DELAY),
): LearnState {
  if (!state.current) return state;
  const id = state.current.question.id;
  const prevAttempts = state.attemptsById[id] ?? 0;
  const isFirst = prevAttempts === 0;

  const next: LearnState = {
    ...state,
    attempts: state.attempts + 1,
    attemptsById: { ...state.attemptsById, [id]: prevAttempts + 1 },
    repeatAttempts: state.repeatAttempts + (isFirst ? 0 : 1),
  };

  if (correct) {
    next.correctTotal = state.correctTotal + 1;
    if (isFirst) next.correctFirstTry = state.correctFirstTry + 1;
    next.learned = state.learned.includes(id) ? state.learned : [...state.learned, id];
  } else {
    next.wrong = state.wrong + 1;
    next.wrongById = { ...state.wrongById, [id]: (state.wrongById[id] ?? 0) + 1 };
    // Вопрос вернётся после 5–10 других вопросов. Стараемся не ставить два повтора
    // на одну и ту же позицию, иначе один из них «уедет» дальше 10 вопросов.
    const taken = new Set(state.repeat.map((r) => r.dueAt));
    let dueAt = state.shown + delay();
    for (let tries = 0; tries < 20 && taken.has(dueAt); tries++) {
      dueAt = state.shown + delay();
    }
    next.repeat = [...state.repeat, { id, dueAt }];
  }
  return next;
}

export function isFinished(state: LearnState): boolean {
  return state.current === null && state.newQueue.length === 0 && state.repeat.length === 0;
}

export function getStats(state: LearnState): LearnStats {
  const hardest = Object.entries(state.wrongById)
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([id, n]) => ({ text: state.byId[id].text, wrong: n }));

  // Вопрос считается решённым на той попытке, которая была для него последней
  const attemptCounts = state.learned.map((id) => state.attemptsById[id] ?? 0);

  return {
    unique: state.order.length,
    learned: state.learned.length,
    attempts: state.attempts,
    correctFirstTry: state.correctFirstTry,
    wrong: state.wrong,
    repeatAttempts: state.repeatAttempts,
    correctTotal: state.correctTotal,
    maxAttempts: attemptCounts.length ? Math.max(...attemptCounts) : 0,
    solvedSecondTry: attemptCounts.filter((n) => n === 2).length,
    solvedThirdOrLater: attemptCounts.filter((n) => n >= 3).length,
    hardest,
  };
}
