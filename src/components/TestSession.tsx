import { useCallback, useEffect, useRef, useState } from 'react';
import type { Question, TestResult } from '../lib/types';
import type { Settings } from '../lib/settings';
import { shuffleQuiz } from '../lib/random';
import InfoBlock from './InfoBlock';
import QuestionCard from './QuestionCard';

interface Props {
  questions: Question[];
  fileName: string;
  settings: Settings;
  onFinish: (result: TestResult, fileName: string) => void;
}

export default function TestSession({ questions, fileName, settings, onFinish }: Props) {
  const [quiz] = useState(() =>
    shuffleQuiz(questions, { questions: settings.shuffleQuestions, options: settings.shuffleOptions }),
  );
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState(false);
  const finishedRef = useRef(false);

  const total = quiz.length;

  /** Переход к следующему вопросу или к результату. Срабатывает один раз на вопрос. */
  const goNext = useCallback(() => {
    if (!answered) return;
    if (index + 1 >= total) {
      if (finishedRef.current) return;
      finishedRef.current = true;
      onFinish({ correct: score, total }, fileName);
    } else {
      setIndex(index + 1);
      setAnswered(false);
    }
  }, [answered, index, total, score, onFinish, fileName]);

  // Автоматический переход после проверки. Нажатие «Следующий вопрос» меняет состояние,
  // и таймер отменяется в функции очистки.
  useEffect(() => {
    if (!answered) return;
    const timer = window.setTimeout(goNext, settings.delaySec * 1000);
    return () => window.clearTimeout(timer);
  }, [answered, goNext, settings.delaySec]);

  function handleAnswered(correct: boolean) {
    if (correct) setScore((s) => s + 1);
    setAnswered(true);
  }

  return (
    <>
      <InfoBlock
        title="Тренировочный тест"
        fileName={fileName}
        progressLabel="Вопрос"
        current={index + 1}
        total={total}
        progress={(index + (answered ? 1 : 0)) / total}
      />
      <QuestionCard
        key={index}
        name={`test-${index}`}
        question={quiz[index]}
        showCorrect={settings.showCorrect}
        delaySec={settings.delaySec}
        onAnswered={handleAnswered}
        onNext={goNext}
      />
    </>
  );
}
