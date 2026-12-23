import { useCallback, useState } from 'react';
import type { LoadedTest } from '../lib/importDocx';
import { blockCount, blockLength, getPerfectStats, loadProgress } from '../lib/perfect30';
import { plural } from '../lib/random';
import ConfirmDialog from './ConfirmDialog';

interface Props {
  test: LoadedTest;
  onStart: () => void;
  onRestart: (test: LoadedTest) => void;
}

/** Запуск режима Perfect 30 на стартовой странице, с сохранённым прогрессом выбранного теста. */
export default function PerfectLaunch({ test, onStart, onRestart }: Props) {
  const [confirmRestart, setConfirmRestart] = useState(false);
  const total = test.questions.length;
  const blocks = blockCount(total);
  const progress = loadProgress(test.id, test.questions);
  const inProgress = progress !== null && !progress.finished;
  const finished = progress?.finished === true;

  let status: string;
  if (inProgress) {
    const len = blockLength(progress.blockIndex, total);
    const solved = progress.run?.learned.length ?? 0;
    status = `Сохранённый прогресс: блок ${progress.blockIndex + 1} из ${blocks}, решено верно ${solved} из ${len}, попытка ${progress.attempt}.`;
  } else if (finished) {
    const stats = getPerfectStats(progress);
    status = `Последнее прохождение завершено: идеально пройдено ${stats.questionsPassed} из ${total} вопросов.`;
  } else {
    status =
      total > 30
        ? `Вопросы идут по порядку блоками по 30: в этом тесте ${blocks} ${plural(blocks, 'блок', 'блока', 'блоков')}.`
        : `В этом тесте ${total} ${plural(total, 'вопрос', 'вопроса', 'вопросов')} — это один блок.`;
  }

  const closeConfirm = useCallback(() => setConfirmRestart(false), []);

  return (
    <div className="perfect-launch">
      <div className="perfect-launch__text">
        <h3 className="perfect-launch__title">Perfect 30</h3>
        <p className="perfect-launch__desc">Пройди 30 вопросов подряд без единой ошибки.</p>
        <p className="perfect-launch__status">{status}</p>
      </div>
      <div className="perfect-launch__actions">
        {inProgress ? (
          <>
            <button type="button" className="btn btn--primary" onClick={onStart}>
              Продолжить Perfect 30
            </button>
            <button type="button" className="btn btn--text" onClick={() => setConfirmRestart(true)}>
              Начать сначала
            </button>
          </>
        ) : (
          <button type="button" className="btn btn--primary" onClick={finished ? () => onRestart(test) : onStart}>
            {finished ? 'Пройти Perfect 30 заново' : 'Perfect 30'}
          </button>
        )}
      </div>

      {confirmRestart && (
        <ConfirmDialog
          title="Начать Perfect 30 сначала?"
          text="Сохранённый прогресс этого теста в Perfect 30 будет сброшен, прохождение начнётся с первого блока."
          confirmLabel="Начать сначала"
          cancelLabel="Отмена"
          onCancel={closeConfirm}
          onConfirm={() => {
            setConfirmRestart(false);
            onRestart(test);
          }}
        />
      )}
    </div>
  );
}
