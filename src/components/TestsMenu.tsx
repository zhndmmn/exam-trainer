import type { LoadedTest } from '../lib/importDocx';
import { plural } from '../lib/random';

const dateFormat = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : dateFormat.format(date);
}

interface Props {
  tests: LoadedTest[];
  /** Идёт восстановление сохранённых тестов */
  loading?: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

/** Меню «Мои тесты»: каждый загруженный Word-файл — отдельная карточка. */
export default function TestsMenu({ tests, loading = false, selectedId, onSelect }: Props) {
  return (
    <section className="card tests-card" aria-labelledby="tests-title">
      <div className="tests-card__head">
        <h2 className="tests-card__title" id="tests-title">
          Мои тесты
        </h2>
        {tests.length > 0 && <span className="tests-card__count">{tests.length}</span>}
      </div>

      {tests.length === 0 && loading ? (
        <p className="tests-card__empty">Загрузка сохранённых тестов…</p>
      ) : tests.length === 0 ? (
        <p className="tests-card__empty">Пока нет загруженных тестов. Добавьте один или несколько Word-файлов.</p>
      ) : (
        <>
          <p className="tests-card__hint">Нажмите на тест, чтобы выбрать его.</p>
          <ul className="tests-list" role="radiogroup" aria-labelledby="tests-title">
            {tests.map((test) => {
              const selected = test.id === selectedId;
              const count = test.questions.length;
              return (
                <li key={test.id}>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={selected ? 'test-item test-item--selected' : 'test-item'}
                    onClick={() => onSelect(test.id)}
                  >
                    <span className="test-item__radio" aria-hidden="true" />
                    <span className="test-item__body">
                      <span className="test-item__name">{test.fileName}</span>
                      <span className="test-item__meta">
                        <span>
                          {count} {plural(count, 'вопрос', 'вопроса', 'вопросов')}
                        </span>
                        {formatDate(test.addedAt) && <span>добавлен {formatDate(test.addedAt)}</span>}
                        {selected && <span className="test-item__badge">Выбран</span>}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
