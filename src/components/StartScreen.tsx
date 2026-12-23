import { useRef, useState, type ChangeEvent } from 'react';
import { importFiles, type ImportReport, type LoadedTest } from '../lib/importDocx';
import { plural } from '../lib/random';
import type { Settings } from '../lib/settings';
import InfoBlock from './InfoBlock';
import SettingsPanel from './SettingsPanel';
import TestsMenu from './TestsMenu';
import PerfectLaunch from './PerfectLaunch';

/** Состояние восстановления сохранённых тестов из браузера */
export type StorageState = { status: 'loading' } | { status: 'ready' } | { status: 'error'; message: string };

interface Props {
  tests: LoadedTest[];
  storage: StorageState;
  selectedId: string | null;
  /** Добавляет тесты; возвращает ошибки сохранения в браузере по id теста */
  onTestsAdded: (added: LoadedTest[]) => Promise<Record<string, string>>;
  onSelect: (id: string) => void;
  settings: Settings;
  onSettingsChange: (settings: Settings) => void;
  onStartTest: () => void;
  onStartLearn: () => void;
  onStartPerfect: () => void;
  onRestartPerfect: (test: LoadedTest) => void;
}

function questionsLabel(n: number): string {
  return `${n} ${plural(n, 'вопрос', 'вопроса', 'вопросов')}`;
}

export default function StartScreen({
  tests,
  storage,
  selectedId,
  onTestsAdded,
  onSelect,
  settings,
  onSettingsChange,
  onStartTest,
  onStartLearn,
  onStartPerfect,
  onRestartPerfect,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [reports, setReports] = useState<ImportReport[]>([]);
  const [loading, setLoading] = useState(false);

  const selected = tests.find((t) => t.id === selectedId) ?? null;

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = ''; // чтобы можно было снова выбрать те же файлы
    if (files.length === 0) return;

    setLoading(true);
    try {
      const { added, reports } = await importFiles(files, tests);
      setReports(reports);
      if (added.length > 0) {
        const saveErrors = await onTestsAdded(added);
        if (Object.keys(saveErrors).length > 0) {
          setReports((current) =>
            current.map((r) => (r.status === 'ok' && saveErrors[r.id] ? { ...r, saveError: saveErrors[r.id] } : r)),
          );
        }
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <InfoBlock
        title="Подготовка к экзамену"
        meta={
          <p className="info-block__meta">
            Загрузите один или несколько Word-файлов, выберите тест в списке «Мои тесты» и режим прохождения.
          </p>
        }
      />

      <section className="card start-card">
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="visually-hidden"
          onChange={handleFiles}
          tabIndex={-1}
        />
        <button
          type="button"
          className="btn btn--primary btn--large"
          onClick={() => inputRef.current?.click()}
          disabled={loading}
        >
          {loading ? 'Чтение файлов…' : tests.length > 0 ? 'Добавить Word-файлы' : 'Загрузить Word-файлы'}
        </button>
        <p className="start-card__hint">
          Можно выбрать сразу несколько файлов .docx. Новые файлы добавляются к уже загруженным и сохраняются
          в этом браузере.
        </p>

        {reports.length > 0 && (
          <div className="import-report" aria-live="polite">
            <h3 className="import-report__title">Результат загрузки</h3>
            <ul className="import-report__list">
              {reports.map((r, i) => (
                <li key={i} className={`import-report__item import-report__item--${r.status}`}>
                  <span className="import-report__name">{r.fileName}</span>
                  {r.status === 'ok' && (
                    <span className="import-report__status">
                      Распознано: {questionsLabel(r.count)}
                      {r.skipped > 0 && <> · пропущено некорректных: {r.skipped}</>}
                    </span>
                  )}
                  {r.status === 'ok' && r.saveError && (
                    <span className="import-report__warning">
                      Тест можно пройти сейчас, но он не сохранён в браузере ({r.saveError}) и пропадёт после
                      обновления страницы.
                    </span>
                  )}
                  {r.status === 'duplicate' && (
                    <span className="import-report__status">Этот файл уже загружен</span>
                  )}
                  {r.status === 'error' && <span className="import-report__status">{r.message}</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {storage.status === 'error' && (
        <div className="alert alert--error storage-alert" role="alert">
          {storage.message}
        </div>
      )}

      <TestsMenu tests={tests} loading={storage.status === 'loading'} selectedId={selectedId} onSelect={onSelect} />

      <SettingsPanel settings={settings} onChange={onSettingsChange}>
        {selected ? (
          <div className="launch">
            <p className="launch__selected">
              Выбран тест: <strong>{selected.fileName}</strong> · {questionsLabel(selected.questions.length)}
            </p>
            <div className="loaded__actions">
              <button type="button" className="btn btn--primary" onClick={onStartTest}>
                Обычный тест
              </button>
              <button type="button" className="btn btn--outline" onClick={onStartLearn}>
                Режим заучивания
              </button>
            </div>
            <PerfectLaunch key={selected.id} test={selected} onStart={onStartPerfect} onRestart={onRestartPerfect} />
          </div>
        ) : (
          <p className="settings-card__note">
            {tests.length > 0
              ? 'Выберите тест в списке «Мои тесты», чтобы запустить его.'
              : 'Загрузите Word-файл, чтобы запустить тест.'}
          </p>
        )}
      </SettingsPanel>

      <section className="card format-card">
        <h2 className="format-card__title">Как оформить файл</h2>
        <pre className="format-card__example">{`<question> Текст вопроса

<variantright> Правильный ответ

<variantright> Ещё один правильный ответ (если есть)

<variant> Неправильный вариант

<variant> Ещё один неправильный вариант`}</pre>
        <p className="format-card__note">
          Если правильных ответов несколько, в тесте появятся флажки и подсказка, сколько ответов нужно выбрать.
        </p>
      </section>
    </>
  );
}
