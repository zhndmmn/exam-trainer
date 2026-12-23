import { useCallback, useEffect, useRef, useState } from 'react';
import type { LoadedTest } from '../lib/importDocx';
import type { LearnState } from '../lib/learnQueue';
import type { Settings } from '../lib/settings';
import { plural } from '../lib/random';
import {
  advance,
  applyAnswer,
  blockCount,
  blockLength,
  blockRange,
  createProgress,
  hydrateRun,
  loadProgress,
  saveProgress,
  skipBlock,
  snapshotOf,
  type AnswerEffect,
  type PerfectProgress,
} from '../lib/perfect30';
import InfoBlock from './InfoBlock';
import QuestionCard from './QuestionCard';
import ConfirmDialog from './ConfirmDialog';

interface Props {
  test: LoadedTest;
  settings: Settings;
  onFinish: (progress: PerfectProgress, test: LoadedTest) => void;
}

/** Что показывать в шапке. Отдельно от прогресса: после последнего ответа блока прогресс
 *  уже перешёл к следующему блоку, а на экране ещё виден отвеченный вопрос. */
interface Meta {
  blockIndex: number;
  attempt: number;
  streak: number;
}

type Notice = { kind: 'passed' | 'retry' | 'skipped'; text: string } | null;

function rangeText(blockIndex: number, total: number): string {
  const { start, end } = blockRange(blockIndex, total);
  return start + 1 === end ? `вопрос ${end}` : `вопросы ${start + 1}–${end}`;
}

function init(test: LoadedTest, shuffleOptions: boolean): { progress: PerfectProgress; learn: LearnState } {
  const saved = loadProgress(test.id, test.questions);
  // Завершённое прохождение при новом запуске начинается заново
  const base = saved && !saved.finished ? saved : createProgress(test.id, test.questions, shuffleOptions);
  const learn = hydrateRun(base, test.questions, shuffleOptions);
  return { progress: { ...base, run: snapshotOf(learn, false) }, learn };
}

export default function PerfectSession({ test, settings, onFinish }: Props) {
  const total = test.questions.length;
  const blocks = blockCount(total);
  const shuffleOptions = settings.shuffleOptions;

  const [{ progress, learn }, setState] = useState(() => init(test, shuffleOptions));
  const [meta, setMeta] = useState<Meta>(() => ({
    blockIndex: progress.blockIndex,
    attempt: progress.attempt,
    streak: progress.streak,
  }));
  const [answered, setAnswered] = useState<{ correct: boolean; effect: AnswerEffect } | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [confirmSkip, setConfirmSkip] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  // Защита от двойной обработки: ответ на показ принимается один раз
  const handledKey = useRef<string | null>(null);
  const finishedRef = useRef(false);

  const persist = useCallback((p: PerfectProgress) => setSaveFailed(!saveProgress(p)), []);

  // Прогресс сохраняется сразу при входе: обновление страницы продолжит с этого места
  const initialProgress = useRef(progress);
  useEffect(() => {
    persist(initialProgress.current);
  }, [persist]);

  const current = learn.current!;
  const viewKey = `${meta.blockIndex}-${meta.attempt}-${current.key}`;
  const blockLen = blockLength(meta.blockIndex, total);
  const position = learn.order.indexOf(current.question.id) + 1;
  const isLastBlock = meta.blockIndex === blocks - 1;

  function handleAnswered(correct: boolean) {
    if (handledKey.current === viewKey) return;
    handledKey.current = viewKey;
    // Прогресс меняется и сохраняется сразу: обновление страницы не отменит ошибку
    const r = applyAnswer(progress, learn, correct, test.questions, shuffleOptions);
    setState({ progress: r.progress, learn: r.learn });
    persist(r.progress);
    setAnswered({ correct, effect: r.effect });
    setNotice(null);
    setMeta((m) => ({ ...m, streak: correct ? m.streak + 1 : 0 }));
  }

  const goNext = useCallback(() => {
    if (!answered) return;
    if (progress.finished) {
      if (finishedRef.current) return;
      finishedRef.current = true;
      onFinish(progress, test);
      return;
    }
    if (answered.effect === 'next' || answered.effect === 'wrong') {
      // Следующий вопрос той же попытки (ошибочный вернётся из очереди повторов)
      const r = advance(progress, learn);
      setState(r);
      persist(r.progress);
    } else {
      // Попытка закончилась: либо следующий блок, либо тот же блок заново
      const prevBlock = meta.blockIndex;
      if (answered.effect === 'blockPerfect') {
        setNotice({
          kind: 'passed',
          text: `Блок ${prevBlock + 1} пройден идеально! Дальше блок ${progress.blockIndex + 1} из ${blocks}: ${rangeText(progress.blockIndex, total)}.`,
        });
      } else {
        setNotice({
          kind: 'retry',
          text: `Блок ${prevBlock + 1} решён, но с ошибками (${learn.wrong}) — идеальным он не засчитан. Попытка ${progress.attempt}: снова с первого вопроса блока.`,
        });
      }
      setState({ progress, learn: hydrateRun(progress, test.questions, shuffleOptions) });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    setMeta({ blockIndex: progress.blockIndex, attempt: progress.attempt, streak: progress.streak });
    setAnswered(null);
  }, [answered, progress, learn, meta.blockIndex, onFinish, test, blocks, total, shuffleOptions, persist]);

  // Автоматический переход, как в других режимах; «Следующий вопрос» отменяет таймер
  useEffect(() => {
    if (!answered) return;
    const timer = window.setTimeout(goNext, settings.delaySec * 1000);
    return () => window.clearTimeout(timer);
  }, [answered, goNext, settings.delaySec]);

  function doSkip() {
    setConfirmSkip(false);
    if (answered) return; // во время показа результата пропуск недоступен
    const skippedIndex = progress.blockIndex;
    const next = skipBlock(progress, test.questions, shuffleOptions);
    persist(next);
    if (next.finished) {
      finishedRef.current = true;
      onFinish(next, test);
      return;
    }
    setNotice({
      kind: 'skipped',
      text: `Блок ${skippedIndex + 1} пропущен и не засчитан как пройденный. Дальше блок ${next.blockIndex + 1} из ${blocks}: ${rangeText(next.blockIndex, total)}.`,
    });
    setState({ progress: next, learn: hydrateRun(next, test.questions, shuffleOptions) });
    setMeta({ blockIndex: next.blockIndex, attempt: next.attempt, streak: next.streak });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const closeSkip = useCallback(() => setConfirmSkip(false), []);

  let correctMessage: string | undefined;
  if (answered?.effect === 'blockPerfect') {
    correctMessage = isLastBlock
      ? 'Последний блок пройден идеально!'
      : `Блок ${meta.blockIndex + 1} пройден идеально — все вопросы верно с первого раза!`;
  } else if (answered?.effect === 'blockWithErrors') {
    correctMessage = 'Все вопросы блока решены, но были ошибки — блок начнётся заново.';
  } else if (current.attempt > 1) {
    correctMessage = 'Вопрос решён, но в идеальный зачёт не идёт.';
  }

  const learned = learn.learned.length;
  const perfectStillPossible = learn.wrong === 0;

  return (
    <div className="perfect-session">
      <InfoBlock
        title="Perfect 30"
        fileName={test.fileName}
        meta={
          <>
            <p className="info-block__meta">
              Блок <strong>{meta.blockIndex + 1}</strong> из {blocks} · {rangeText(meta.blockIndex, total)}
            </p>
            <p className="info-block__meta">
              Попытка <strong>{meta.attempt}</strong> · правильно подряд: <strong>{meta.streak}</strong> · ошибок:{' '}
              <strong>{learn.wrong}</strong>
              {learn.repeat.length > 0 && <> · на повторе: {learn.repeat.length}</>}
            </p>
            <p className={perfectStillPossible ? 'perfect-state perfect-state--ok' : 'perfect-state perfect-state--broken'}>
              {perfectStillPossible
                ? 'Идеальная попытка: пока без ошибок'
                : 'Попытка уже не идеальная — дорешай блок, затем он начнётся заново'}
            </p>
          </>
        }
        progressLabel="Решено верно"
        current={learned}
        total={blockLen}
        progress={blockLen > 0 ? learned / blockLen : 0}
      />

      {notice && (
        <div className={notice.kind === 'passed' ? 'alert alert--success' : 'alert alert--info'} role="status">
          {notice.text}
        </div>
      )}

      {saveFailed && (
        <div className="alert alert--error" role="alert">
          Не удалось сохранить прогресс в этом браузере. Проходить можно, но после обновления страницы прогресс
          Perfect 30 потеряется.
        </div>
      )}

      <QuestionCard
        key={viewKey}
        name={`perfect-${viewKey}`}
        question={current.question}
        attemptLabel={`Вопрос ${position}/${blockLen}${current.attempt > 1 ? ` · ${current.attempt}-й раз` : ''}`}
        showCorrect={settings.showCorrect}
        delaySec={settings.delaySec}
        correctMessage={correctMessage}
        wrongMessage="Ошибка! Вопрос вернётся через несколько вопросов — эта попытка уже не идеальная."
        onAnswered={handleAnswered}
        onNext={goNext}
      />

      <section className="card skip-card">
        <p className="skip-card__text">
          Уверены, что знаете этот блок? Его можно пропустить — он не будет засчитан как пройденный.
        </p>
        <button
          type="button"
          className="btn btn--outline skip-card__button"
          onClick={() => setConfirmSkip(true)}
          disabled={answered !== null}
        >
          {blockLen === 1
            ? 'Я знаю этот вопрос — перейти дальше'
            : `Я знаю эти ${blockLen} ${plural(blockLen, 'вопрос', 'вопроса', 'вопросов')} — перейти дальше`}
        </button>
      </section>

      {confirmSkip && (
        <ConfirmDialog
          title="Пропустить блок?"
          text={
            isLastBlock
              ? `Блок ${meta.blockIndex + 1} (${rangeText(meta.blockIndex, total)}) последний. Он будет отмечен как пропущенный, и прохождение завершится.`
              : `Блок ${meta.blockIndex + 1} (${rangeText(meta.blockIndex, total)}) будет отмечен как пропущенный, не пройденный. Откроется блок ${meta.blockIndex + 2}: ${rangeText(meta.blockIndex + 1, total)}.`
          }
          confirmLabel="Пропустить блок"
          cancelLabel="Остаться"
          onCancel={closeSkip}
          onConfirm={doSkip}
        />
      )}
    </div>
  );
}
