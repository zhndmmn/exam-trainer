import { getPerfectStats, type PerfectProgress } from '../lib/perfect30';
import { plural } from '../lib/random';
import InfoBlock from './InfoBlock';

interface Props {
  progress: PerfectProgress;
  fileName: string;
  onRestart: () => void;
  onHome: () => void;
}

function attemptText(n: number): string {
  return n === 1 ? 'с первой попытки' : `с ${n}-й попытки`;
}

export default function PerfectResultScreen({ progress, fileName, onRestart, onHome }: Props) {
  const stats = getPerfectStats(progress);
  const allPassed = stats.blocksSkipped === 0;

  const rows: [string, string][] = [
    ['Пройдено вопросов идеально', `${stats.questionsPassed} из ${stats.totalQuestions}`],
    ['Всего попыток', String(stats.totalAttempts)],
    ['Ошибок за прохождение', String(stats.totalWrong)],
    ['Блоков пройдено идеально', `${stats.blocksPassed} из ${stats.blocksTotal}`],
  ];
  if (stats.blocksSkipped > 0) {
    rows.push(['Блоков пропущено', String(stats.blocksSkipped)]);
    rows.push(['Вопросов в пропущенных блоках', String(stats.questionsSkipped)]);
  }

  return (
    <>
      <InfoBlock
        title="Perfect 30"
        fileName={fileName}
        progressLabel="Пройдено"
        current={stats.questionsPassed}
        total={stats.totalQuestions}
        progress={stats.totalQuestions ? stats.questionsPassed / stats.totalQuestions : 0}
      />

      <section className="card result-card result-card--learn perfect-result">
        <div
          className={stats.lastBlockPassed ? 'result-card__badge' : 'result-card__badge result-card__badge--neutral'}
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" width="32" height="32">
            <path fill="currentColor" d="M9.2 16.6 4.6 12l-1.4 1.4 6 6L21 7.6l-1.4-1.4z" />
          </svg>
        </div>
        <h2 className="result-card__heading result-card__heading--big">
          {stats.lastBlockPassed ? 'Поздравляем! Ты успешно прошёл весь тест!' : 'Прохождение завершено'}
        </h2>
        {!allPassed && (
          <p className="perfect-result__note">
            {stats.blocksSkipped === 1 ? 'Один блок был пропущен' : `Пропущено блоков: ${stats.blocksSkipped}`} — они
            не засчитаны как пройденные.
          </p>
        )}

        <dl className="stats">
          {rows.map(([label, value]) => (
            <div className="stats__item" key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        <div className="hardest">
          <h3 className="hardest__title">Блоки</h3>
          <ol className="hardest__list">
            {stats.perBlock.map((b) => (
              <li key={b.index} className="hardest__item">
                <span className="hardest__text">
                  Блок {b.index + 1} · {b.start === b.end ? `вопрос ${b.end}` : `вопросы ${b.start}–${b.end}`}
                </span>
                <span className={b.status === 'passed' ? 'block-status block-status--passed' : 'block-status'}>
                  {b.status === 'passed'
                    ? `пройден идеально ${attemptText(b.attempts)}`
                    : b.status === 'skipped'
                      ? 'пропущен'
                      : 'не начат'}
                </span>
              </li>
            ))}
          </ol>
          <p className="perfect-result__total">
            Всего в тесте {stats.totalQuestions} {plural(stats.totalQuestions, 'вопрос', 'вопроса', 'вопросов')},{' '}
            {stats.blocksTotal} {plural(stats.blocksTotal, 'блок', 'блока', 'блоков')}.
          </p>
        </div>

        <div className="perfect-result__actions">
          <button type="button" className="btn btn--primary" onClick={onRestart}>
            Пройти заново
          </button>
          <button type="button" className="btn btn--outline" onClick={onHome}>
            К выбору тестов
          </button>
        </div>
      </section>
    </>
  );
}
