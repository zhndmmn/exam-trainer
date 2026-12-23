import { useEffect, useRef, useState } from 'react';
import type { Question } from '../lib/types';
import { pluralAnswers } from '../lib/random';
import { MOBILE_QUERY, useMediaQuery } from '../lib/useMediaQuery';

interface Props {
  question: Question;
  /** Уникальное имя группы инпутов для текущего показа */
  name: string;
  /** Подсвечивать правильные ответы после ошибки */
  showCorrect: boolean;
  /** Через сколько секунд откроется следующий вопрос (для подписи) */
  delaySec: number;
  /** Метка попытки над вопросом, например «2-я попытка» (только в режиме заучивания) */
  attemptLabel?: string;
  /** Дополнительная строка под «Верно» (например, «Блок пройден без ошибок!») */
  correctMessage?: string;
  /** Дополнительная строка под «Неверно» (например, «Ошибка! Попытка начинается заново») */
  wrongMessage?: string;
  onAnswered: (correct: boolean) => void;
  /** Перейти к следующему вопросу, не дожидаясь автоматического перехода */
  onNext: () => void;
}

export default function QuestionCard({
  question,
  name,
  showCorrect,
  delaySec,
  attemptLabel,
  correctMessage,
  wrongMessage,
  onAnswered,
  onNext,
}: Props) {
  const [selected, setSelected] = useState<string[]>([]);
  const [result, setResult] = useState<boolean | null>(null);

  const feedbackRef = useRef<HTMLDivElement>(null);
  // На телефоне кнопка «Следующий вопрос» закрепляется внизу экрана
  const isMobile = useMediaQuery(MOBILE_QUERY);

  const multiple = question.correctCount > 1;
  const checked = result !== null;

  // На телефоне после проверки докручиваем до сообщения «Верно» / «Неверно»,
  // чтобы оно было видно над закреплённой кнопкой
  useEffect(() => {
    if (!checked || !isMobile || !feedbackRef.current) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    feedbackRef.current.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
    // Прокручиваем один раз — сразу после проверки
  }, [checked]);

  function check(ids: string[]) {
    const correct = ids.every((id) => question.options.find((o) => o.id === id)?.correct);
    setResult(correct);
    onAnswered(correct);
  }

  function handleChange(optionId: string) {
    if (checked) return;

    if (!multiple) {
      setSelected([optionId]);
      check([optionId]);
      return;
    }

    const next = selected.includes(optionId)
      ? selected.filter((id) => id !== optionId)
      : [...selected, optionId];
    setSelected(next);
    if (next.length === question.correctCount) check(next);
  }

  function optionClass(optionId: string, correct: boolean): string {
    const classes = ['option'];
    const isSelected = selected.includes(optionId);
    if (isSelected) classes.push('option--selected');
    if (!checked) return classes.join(' ');

    classes.push('option--locked');
    if (isSelected && !correct) {
      // Неверно выбранный вариант всегда красный
      classes.push('option--wrong');
    } else if (result === true || showCorrect) {
      // Ответ верный — выбранные варианты зелёные.
      // После ошибки правильные варианты подсвечиваются, только если это включено в настройках.
      if (isSelected && correct) classes.push('option--correct');
      else if (!isSelected && correct) classes.push('option--missed');
    } else if (isSelected) {
      // Ошибка при выключенной подсказке: верно выбранный вариант не выдаём
      classes.push('option--neutral');
    }
    return classes.join(' ');
  }

  const nextButton = (
    <button
      type="button"
      className="btn btn--primary feedback__next"
      onClick={onNext}
      autoFocus={!isMobile}
    >
      Следующий вопрос
    </button>
  );

  return (
    <>
      <section className="card question-card" aria-live="polite">
        {attemptLabel && <span className="attempt-badge">{attemptLabel}</span>}

        <h2 className="question-text">{question.text}</h2>

        {multiple && (
          <p className="question-hint">
            Выберите {question.correctCount} {pluralAnswers(question.correctCount)}
            {!checked && selected.length > 0 && (
              <span className="question-hint__count">
                {' '}
                · выбрано {selected.length} из {question.correctCount}
              </span>
            )}
          </p>
        )}

        <ul className="options">
          {question.options.map((option) => (
            <li key={option.id}>
              <label className={optionClass(option.id, option.correct)}>
                <input
                  type={multiple ? 'checkbox' : 'radio'}
                  name={name}
                  checked={selected.includes(option.id)}
                  disabled={checked}
                  onChange={() => handleChange(option.id)}
                />
                <span className={multiple ? 'mark mark--checkbox' : 'mark mark--radio'} aria-hidden="true" />
                <span className="option__text">{option.text}</span>
              </label>
            </li>
          ))}
        </ul>

        {checked && (
          <div
            ref={feedbackRef}
            className={result ? 'feedback feedback--correct' : 'feedback feedback--wrong'}
            role="status"
          >
            <div className="feedback__body">
              <span className="feedback__title">{result ? 'Верно' : 'Неверно'}</span>
              {(result ? correctMessage : wrongMessage) && (
                <span className="feedback__message">{result ? correctMessage : wrongMessage}</span>
              )}
              <span className="feedback__note">Автоматический переход через {delaySec} с</span>
            </div>
            {!isMobile && nextButton}
          </div>
        )}
      </section>

      {checked && isMobile && (
        <>
          {/* Место под закреплённой кнопкой, чтобы она не перекрывала варианты и сообщение */}
          <div className="next-bar-spacer" aria-hidden="true" />
          <div className="next-bar">{nextButton}</div>
        </>
      )}
    </>
  );
}
