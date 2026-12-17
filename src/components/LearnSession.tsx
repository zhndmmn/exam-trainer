import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import type { LearnStats, Question } from '../lib/types';
import type { Settings } from '../lib/settings';
import { createLearnState, getStats, isFinished, pickNext, recordAnswer } from '../lib/learnQueue';
import InfoBlock from './InfoBlock';
import QuestionCard from './QuestionCard';

interface Props {
  questions: Question[];
  fileName: string;
  settings: Settings;
  onFinish: (stats: LearnStats, fileName: string) => void;
}

export default function LearnSession({ questions, fileName, settings, onFinish }: Props) {
  const [state, setState] = useState(() =>
    createLearnState(questions, { questions: settings.shuffleQuestions, options: settings.shuffleOptions }),
  );
  /** Ключ показа, на который уже дан ответ (null — ответа ещё нет) */
  const [answeredKey, setAnsweredKey] = useState<number | null>(null);

  /** Следующий вопрос из очереди. Срабатывает один раз на показ. */
  const goNext = useCallback(() => {
    if (answeredKey === null) return;
    setState((s) => (s.current?.key === answeredKey ? pickNext(s, s.current.question.id) : s));
    setAnsweredKey(null);
  }, [answeredKey]);

  // Автоматический переход после проверки; кнопка «Следующий вопрос» отменяет таймер
  useEffect(() => {
    if (answeredKey === null) return;
    const timer = window.setTimeout(goNext, settings.delaySec * 1000);
    return () => window.clearTimeout(timer);
  }, [answeredKey, goNext, settings.delaySec]);

  // Все вопросы усвоены и очередь повторов пуста. useLayoutEffect — чтобы не мелькал пустой экран
  useLayoutEffect(() => {
    if (isFinished(state)) onFinish(getStats(state), fileName);
  }, [state, onFinish, fileName]);

  function handleAnswered(correct: boolean) {
    // Ошибочный вопрос попадает в очередь повторов независимо от настройки подсветки
    setState((s) => recordAnswer(s, correct));
    setAnsweredKey(state.current?.key ?? null);
  }

  const total = state.order.length;
  const learned = state.learned.length;

  if (!state.current) return null;

  return (
    <>
      <InfoBlock
        title="Режим заучивания"
        fileName={fileName}
        progressLabel="Усвоено"
        current={learned}
        total={total}
        progress={learned / total}
      />
      <QuestionCard
        key={state.current.key}
        name={`learn-${state.current.key}`}
        question={state.current.question}
        attemptLabel={`${state.current.attempt}-я попытка`}
        showCorrect={settings.showCorrect}
        delaySec={settings.delaySec}
        onAnswered={handleAnswered}
        onNext={goNext}
      />
    </>
  );
}
