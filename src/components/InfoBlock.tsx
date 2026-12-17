import type { ReactNode } from 'react';

interface Props {
  title: string;
  fileName?: string;
  meta?: ReactNode;
  /** Подпись прогресса, например «Вопрос» или «Усвоено» */
  progressLabel?: string;
  current?: number;
  total?: number;
  /** Доля заполнения полосы прогресса, 0…1 */
  progress?: number;
}

export default function InfoBlock({ title, fileName, meta, progressLabel, current, total, progress }: Props) {
  const showProgress = progressLabel !== undefined && current !== undefined && total !== undefined;

  return (
    <section className="card info-block">
      <div className="info-block__main">
        <div className="info-block__icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="40" height="40">
            <path
              fill="currentColor"
              d="M6 2h9l5 5v13a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Zm8 1.5V8h4.5L14 3.5ZM8 12v1.6h8V12H8Zm0 3.4V17h8v-1.6H8Z"
            />
          </svg>
        </div>
        <div className="info-block__text">
          <h1 className="info-block__title">{title}</h1>
          {fileName && (
            <p className="info-block__meta">
              Файл: <strong>{fileName}</strong>
            </p>
          )}
          {meta}
        </div>
      </div>

      {showProgress && (
        <div className="info-block__progress">
          <p className="progress-caption">
            {progressLabel} <span className="progress-caption__num">{current}</span> из{' '}
            <span className="progress-caption__num">{total}</span>
          </p>
          <div
            className="progress-bar"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round((progress ?? 0) * 100)}
          >
            <div className="progress-bar__fill" style={{ width: `${(progress ?? 0) * 100}%` }} />
          </div>
        </div>
      )}
    </section>
  );
}
