import type { LearnStats } from '../lib/types';
import { plural } from '../lib/random';
import InfoBlock from './InfoBlock';

interface Props {
  stats: LearnStats;
  fileName: string;
  onHome: () => void;
}

function formatNumber(value: number, digits = 1): string {
  return value.toLocaleString('ru-RU', { maximumFractionDigits: digits });
}

export default function LearnResultScreen({ stats, fileName, onHome }: Props) {
  const accuracy = stats.attempts > 0 ? (stats.correctTotal / stats.attempts) * 100 : 0;
  const avgAttempts = stats.unique > 0 ? stats.attempts / stats.unique : 0;

  const rows: [string, string][] = [
    ['Уникальных вопросов', String(stats.unique)],
    ['Усвоено вопросов', String(stats.learned)],
    ['Всего попыток', String(stats.attempts)],
    ['Правильно с первой попытки', String(stats.correctFirstTry)],
    ['Неверных ответов', String(stats.wrong)],
    ['Повторных попыток', String(stats.repeatAttempts)],
    ['Итоговая точность', `${formatNumber(accuracy)}%`],
    ['Среднее число попыток на вопрос', formatNumber(avgAttempts, 2)],
    ['Максимум попыток на один вопрос', String(stats.maxAttempts)],
    ['Решено со второй попытки', String(stats.solvedSecondTry)],
    ['Решено с третьей попытки и позже', String(stats.solvedThirdOrLater)],
  ];

  return (
    <>
      <InfoBlock
        title="Режим заучивания"
        fileName={fileName}
        progressLabel="Усвоено"
        current={stats.learned}
        total={stats.unique}
        progress={1}
      />

      <section className="card result-card result-card--learn">
        <div className="result-card__badge" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="32" height="32">
            <path fill="currentColor" d="M9.2 16.6 4.6 12l-1.4 1.4 6 6L21 7.6l-1.4-1.4z" />
          </svg>
        </div>
        <h2 className="result-card__heading result-card__heading--big">Все вопросы усвоены</h2>

        <dl className="stats">
          {rows.map(([label, value]) => (
            <div className="stats__item" key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>

        <div className="hardest">
          <h3 className="hardest__title">Вопросы, где было больше всего ошибок</h3>
          {stats.hardest.length === 0 ? (
            <p className="hardest__empty">Ошибок не было — все вопросы решены верно с первой попытки.</p>
          ) : (
            <ol className="hardest__list">
              {stats.hardest.map((item, i) => (
                <li key={i} className="hardest__item">
                  <span className="hardest__text">{item.text}</span>
                  <span className="hardest__count">
                    {item.wrong} {plural(item.wrong, 'ошибка', 'ошибки', 'ошибок')}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>

        <button type="button" className="btn btn--primary" onClick={onHome}>
          На стартовую страницу
        </button>
      </section>
    </>
  );
}
