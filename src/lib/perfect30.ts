/**
 * Режим Perfect 30: вопросы теста идут блоками по 30 строго в исходном порядке.
 *
 * Внутри попытки блока работает та же очередь повторов, что в режиме заучивания (learnQueue):
 * вопрос с ошибкой возвращается через 5–10 других вопросов, пока на него не ответят верно.
 * Попытка заканчивается, когда все вопросы блока решены. Блок засчитывается ИДЕАЛЬНО
 * пройденным, только если в попытке не было ни одной ошибки (все вопросы верно с первого раза).
 * Иначе блок начинается заново — новая попытка с первого вопроса.
 *
 * Здесь только чистая логика (без React). Вопросы не копируются: в прогрессе хранятся
 * номера блока и id вопросов, сами вопросы берутся из сохранённого теста.
 */
import type { Question } from './types';
import { createLearnState, pickNext, recordAnswer, type LearnState } from './learnQueue';
import { shuffle } from './random';

export const BLOCK_SIZE = 30;

export type BlockOutcome = 'passed' | 'skipped';

export interface BlockRecord {
  /** passed — пройден идеально; skipped — пропущен пользователем добровольно */
  status: BlockOutcome;
  /** Сколько попыток было начато в этом блоке */
  attempts: number;
}

/** Состояние очереди текущей попытки — только id вопросов, без их копий. */
export interface RunSnapshot {
  newQueue: string[];
  repeat: { id: string; dueAt: number }[];
  shown: number;
  learned: string[];
  attemptsById: Record<string, number>;
  wrongById: Record<string, number>;
  attempts: number;
  correctTotal: number;
  correctFirstTry: number;
  wrong: number;
  repeatAttempts: number;
  currentId: string | null;
  /** Какой раз показывается текущий вопрос (1, 2, 3…) */
  currentShow: number;
  /** На текущий вопрос уже ответили: при восстановлении сразу открывается следующий */
  answered: boolean;
}

export interface PerfectProgress {
  version: 2;
  testId: string;
  /** Сколько вопросов было в тесте, когда прогресс создан (для проверки при восстановлении) */
  questionCount: number;
  blockIndex: number;
  /** Номер попытки в текущем блоке, с 1 */
  attempt: number;
  /** Все попытки за прохождение */
  totalAttempts: number;
  /** Все неверные ответы за прохождение */
  totalWrong: number;
  /** Правильных ответов подряд в текущей попытке */
  streak: number;
  /** Итоги закрытых блоков: пройденные и пропущенные хранятся раздельно */
  blocks: Record<number, BlockRecord>;
  run: RunSnapshot | null;
  finished: boolean;
  updatedAt: string;
}

/* ---------- Блоки ---------- */

export function blockCount(questionCount: number): number {
  return Math.max(1, Math.ceil(questionCount / BLOCK_SIZE));
}

/** Диапазон вопросов блока: [start, end) по индексам теста. */
export function blockRange(blockIndex: number, questionCount: number): { start: number; end: number } {
  const start = blockIndex * BLOCK_SIZE;
  return { start, end: Math.min(start + BLOCK_SIZE, questionCount) };
}

export function blockLength(blockIndex: number, questionCount: number): number {
  const { start, end } = blockRange(blockIndex, questionCount);
  return Math.max(0, end - start);
}

export function blockQuestions(questions: readonly Question[], blockIndex: number): Question[] {
  const { start, end } = blockRange(blockIndex, questions.length);
  return questions.slice(start, end);
}

/* ---------- Очередь попытки (на основе learnQueue) ---------- */

export function snapshotOf(learn: LearnState, answered: boolean): RunSnapshot {
  return {
    newQueue: learn.newQueue.slice(),
    repeat: learn.repeat.map((r) => ({ ...r })),
    shown: learn.shown,
    learned: learn.learned.slice(),
    attemptsById: { ...learn.attemptsById },
    wrongById: { ...learn.wrongById },
    attempts: learn.attempts,
    correctTotal: learn.correctTotal,
    correctFirstTry: learn.correctFirstTry,
    wrong: learn.wrong,
    repeatAttempts: learn.repeatAttempts,
    currentId: learn.current?.question.id ?? null,
    currentShow: learn.current?.attempt ?? 0,
    answered,
  };
}

/** Новая попытка блока: вопросы строго по порядку, варианты — по настройке. */
function newRun(questions: readonly Question[], blockIndex: number, shuffleOptions: boolean): RunSnapshot {
  const learn = createLearnState(blockQuestions(questions, blockIndex), { questions: false, options: shuffleOptions });
  return snapshotOf(learn, false);
}

/** Восстанавливает очередь попытки из сохранённых id и вопросов теста. */
export function hydrateRun(p: PerfectProgress, questions: readonly Question[], shuffleOptions: boolean): LearnState {
  const run = p.run!;
  const block = blockQuestions(questions, p.blockIndex);
  const byId: Record<string, Question> = {};
  block.forEach((q) => (byId[q.id] = shuffleOptions ? { ...q, options: shuffle(q.options) } : q));
  const learn: LearnState = {
    byId,
    order: block.map((q) => q.id),
    newQueue: run.newQueue.slice(),
    repeat: run.repeat.map((r) => ({ ...r })),
    shown: run.shown,
    shuffleOptions,
    current: run.currentId ? { question: byId[run.currentId], key: run.shown, attempt: run.currentShow } : null,
    learned: run.learned.slice(),
    attemptsById: { ...run.attemptsById },
    wrongById: { ...run.wrongById },
    attempts: run.attempts,
    correctTotal: run.correctTotal,
    correctFirstTry: run.correctFirstTry,
    wrong: run.wrong,
    repeatAttempts: run.repeatAttempts,
  };
  // Обновили страницу после ответа — открываем следующий вопрос, ответ уже учтён
  return run.answered && learn.current ? pickNext(learn, learn.current.question.id) : learn;
}

/* ---------- Прогресс ---------- */

export function createProgress(testId: string, questions: readonly Question[], shuffleOptions: boolean): PerfectProgress {
  return {
    version: 2,
    testId,
    questionCount: questions.length,
    blockIndex: 0,
    attempt: 1,
    totalAttempts: 1,
    totalWrong: 0,
    streak: 0,
    blocks: {},
    run: newRun(questions, 0, shuffleOptions),
    finished: false,
    updatedAt: new Date().toISOString(),
  };
}

/** Закрывает текущий блок с итогом и открывает следующий (или завершает тест). */
function closeBlock(
  p: PerfectProgress,
  status: BlockOutcome,
  questions: readonly Question[],
  shuffleOptions: boolean,
): PerfectProgress {
  const blocks = { ...p.blocks, [p.blockIndex]: { status, attempts: p.attempt } };
  const next = p.blockIndex + 1;
  const now = new Date().toISOString();
  if (next >= blockCount(p.questionCount)) {
    return { ...p, blocks, run: null, streak: 0, finished: true, updatedAt: now };
  }
  return {
    ...p,
    blocks,
    blockIndex: next,
    attempt: 1,
    totalAttempts: p.totalAttempts + 1,
    streak: 0,
    run: newRun(questions, next, shuffleOptions),
    updatedAt: now,
  };
}

export type AnswerEffect =
  /** верно, попытка продолжается */
  | 'next'
  /** неверно: вопрос вернётся через 5–10 вопросов, идеальной попытка уже не будет */
  | 'wrong'
  /** все вопросы блока решены без единой ошибки — блок засчитан */
  | 'blockPerfect'
  /** все вопросы блока решены, но с ошибками — блок начнётся заново */
  | 'blockWithErrors';

/**
 * Применяет ответ на текущий вопрос. Возвращает новый прогресс (его сразу сохраняют)
 * и очередь с учтённым ответом — она нужна, пока на экране виден результат.
 */
export function applyAnswer(
  p: PerfectProgress,
  learn: LearnState,
  correct: boolean,
  questions: readonly Question[],
  shuffleOptions: boolean,
): { progress: PerfectProgress; learn: LearnState; effect: AnswerEffect } {
  const answered = recordAnswer(learn, correct);
  const base: PerfectProgress = {
    ...p,
    streak: correct ? p.streak + 1 : 0,
    totalWrong: p.totalWrong + (correct ? 0 : 1),
    updatedAt: new Date().toISOString(),
  };

  const attemptDone = correct && answered.newQueue.length === 0 && answered.repeat.length === 0;
  if (attemptDone && answered.wrong === 0) {
    return { progress: closeBlock(base, 'passed', questions, shuffleOptions), learn: answered, effect: 'blockPerfect' };
  }
  if (attemptDone) {
    // Блок решён, но не идеально — новая попытка того же блока с первого вопроса
    return {
      progress: {
        ...base,
        attempt: p.attempt + 1,
        totalAttempts: p.totalAttempts + 1,
        streak: 0,
        run: newRun(questions, p.blockIndex, shuffleOptions),
      },
      learn: answered,
      effect: 'blockWithErrors',
    };
  }
  return { progress: { ...base, run: snapshotOf(answered, true) }, learn: answered, effect: correct ? 'next' : 'wrong' };
}

/** Следующий вопрос той же попытки (после 'next' или 'wrong'). */
export function advance(p: PerfectProgress, learn: LearnState): { progress: PerfectProgress; learn: LearnState } {
  const next = pickNext(learn, learn.current?.question.id ?? null);
  return { progress: { ...p, run: snapshotOf(next, false), updatedAt: new Date().toISOString() }, learn: next };
}

/** «Я знаю эти вопросы — перейти дальше»: блок отмечается пропущенным, не пройденным. */
export function skipBlock(p: PerfectProgress, questions: readonly Question[], shuffleOptions: boolean): PerfectProgress {
  if (p.finished) return p;
  return closeBlock(p, 'skipped', questions, shuffleOptions);
}

/* ---------- Статистика ---------- */

export interface PerfectStats {
  totalQuestions: number;
  blocksTotal: number;
  blocksPassed: number;
  blocksSkipped: number;
  /** Вопросы в блоках, пройденных идеально */
  questionsPassed: number;
  /** Вопросы в пропущенных блоках — в «пройденные» не входят */
  questionsSkipped: number;
  totalAttempts: number;
  totalWrong: number;
  /** Последний блок пройден идеально (для поздравления) */
  lastBlockPassed: boolean;
  perBlock: { index: number; start: number; end: number; status: BlockOutcome | 'open'; attempts: number }[];
}

export function getPerfectStats(p: PerfectProgress): PerfectStats {
  const total = blockCount(p.questionCount);
  const perBlock: PerfectStats['perBlock'] = [];
  let blocksPassed = 0;
  let blocksSkipped = 0;
  let questionsPassed = 0;
  let questionsSkipped = 0;
  for (let i = 0; i < total; i++) {
    const { start, end } = blockRange(i, p.questionCount);
    const record = p.blocks[i];
    if (record?.status === 'passed') {
      blocksPassed++;
      questionsPassed += end - start;
    } else if (record?.status === 'skipped') {
      blocksSkipped++;
      questionsSkipped += end - start;
    }
    perBlock.push({ index: i, start: start + 1, end, status: record?.status ?? 'open', attempts: record?.attempts ?? 0 });
  }
  return {
    totalQuestions: p.questionCount,
    blocksTotal: total,
    blocksPassed,
    blocksSkipped,
    questionsPassed,
    questionsSkipped,
    totalAttempts: p.totalAttempts,
    totalWrong: p.totalWrong,
    lastBlockPassed: p.blocks[total - 1]?.status === 'passed',
    perBlock,
  };
}

/* ---------- Сохранение прогресса (localStorage, отдельно для каждого теста) ---------- */

const STORAGE_KEY = 'exam-trainer:perfect30';

type ProgressMap = Record<string, unknown>;

function readAll(): ProgressMap {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const data = raw ? (JSON.parse(raw) as unknown) : {};
    return data && typeof data === 'object' ? (data as ProgressMap) : {};
  } catch {
    return {};
  }
}

function writeAll(map: ProgressMap): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

const isInt = (v: unknown, min = 0) => Number.isInteger(v) && (v as number) >= min;

/** Прогресс подходит к этому тесту: тот же тест, те же вопросы блока, без чужих id. */
function isValid(p: unknown, testId: string, questions: readonly Question[]): p is PerfectProgress {
  if (!p || typeof p !== 'object') return false;
  const x = p as PerfectProgress;
  if (
    x.version !== 2 ||
    x.testId !== testId ||
    x.questionCount !== questions.length ||
    !isInt(x.blockIndex) ||
    x.blockIndex >= blockCount(questions.length) ||
    !isInt(x.attempt, 1) ||
    !isInt(x.totalAttempts, 1) ||
    !isInt(x.totalWrong) ||
    !isInt(x.streak) ||
    !x.blocks ||
    typeof x.blocks !== 'object' ||
    typeof x.finished !== 'boolean'
  )
    return false;
  if (x.finished) return true;
  const r = x.run;
  if (!r || !Array.isArray(r.newQueue) || !Array.isArray(r.repeat) || !Array.isArray(r.learned)) return false;
  const ids = new Set(blockQuestions(questions, x.blockIndex).map((q) => q.id));
  const all = [...r.newQueue, ...r.repeat.map((i) => i.id), ...r.learned, ...(r.currentId ? [r.currentId] : [])];
  return all.every((id) => ids.has(id)) && r.currentId !== null && isInt(r.shown, 1) && isInt(r.currentShow, 1);
}

/** Сохранённый прогресс теста или null, если его нет или он не подходит к тесту. */
export function loadProgress(testId: string, questions: readonly Question[]): PerfectProgress | null {
  const p = readAll()[testId];
  return isValid(p, testId, questions) ? p : null;
}

export function saveProgress(p: PerfectProgress): boolean {
  const map = readAll();
  map[p.testId] = p;
  return writeAll(map);
}

export function clearProgress(testId: string): void {
  const map = readAll();
  delete map[testId];
  writeAll(map);
}

/* ---------- Активное прохождение: чтобы после обновления страницы вернуться в режим ---------- */

const ACTIVE_KEY = 'exam-trainer:perfect30-active';

export function setActivePerfect(testId: string | null): void {
  try {
    if (testId) window.localStorage.setItem(ACTIVE_KEY, testId);
    else window.localStorage.removeItem(ACTIVE_KEY);
  } catch {
    // без хранилища просто не вернёмся в режим автоматически
  }
}

export function getActivePerfect(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_KEY);
  } catch {
    return null;
  }
}
