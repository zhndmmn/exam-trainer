import type { TestResult } from '../lib/types';
import InfoBlock from './InfoBlock';

interface Props {
  result: TestResult;
  fileName: string;
  onHome: () => void;
}

export default function TestResultScreen({ result, fileName, onHome }: Props) {
  const percent = result.total > 0 ? Math.round((result.correct / result.total) * 100) : 0;

  return (
    <>
      <InfoBlock title="Тренировочный тест" fileName={fileName} />
      <section className="card result-card">
        <h2 className="result-card__heading">Результат</h2>
        <p className="result-card__score">
          {result.correct} из {result.total}
        </p>
        <p className="result-card__percent">{percent}% правильных ответов</p>
        <button type="button" className="btn btn--primary" onClick={onHome}>
          На стартовую страницу
        </button>
      </section>
    </>
  );
}
