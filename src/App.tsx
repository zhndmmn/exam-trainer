import { useCallback, useEffect, useLayoutEffect, useState, type CSSProperties } from 'react';
import type { LearnStats, TestResult } from './lib/types';
import { applyTheme, loadSettings, saveSettings, textScale, type Settings } from './lib/settings';
import type { LoadedTest } from './lib/importDocx';
import {
  describeStorageError,
  loadSelectedId,
  loadStoredTests,
  requestPersistentStorage,
  saveSelectedId,
  saveStoredTest,
} from './lib/testStore';
import StartScreen, { type StorageState } from './components/StartScreen';
import ConfirmDialog from './components/ConfirmDialog';
import TestSession from './components/TestSession';
import LearnSession from './components/LearnSession';
import TestResultScreen from './components/TestResultScreen';
import LearnResultScreen from './components/LearnResultScreen';
import PerfectSession from './components/PerfectSession';
import PerfectResultScreen from './components/PerfectResultScreen';
import { clearProgress, getActivePerfect, loadProgress, setActivePerfect, type PerfectProgress } from './lib/perfect30';

// Каждый запуск хранит свой тест и уникальный run: сессия создаётся заново,
// поэтому вопросы, очередь повторов и статистика разных тестов не смешиваются
type Screen =
  | { name: 'start' }
  | { name: 'test'; run: number; test: LoadedTest }
  | { name: 'learn'; run: number; test: LoadedTest }
  | { name: 'testResult'; result: TestResult; fileName: string }
  | { name: 'learnResult'; stats: LearnStats; fileName: string }
  | { name: 'perfect'; run: number; test: LoadedTest }
  | { name: 'perfectResult'; progress: PerfectProgress; test: LoadedTest };

export default function App() {
  const [tests, setTests] = useState<LoadedTest[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(loadSelectedId);
  const [screen, setScreen] = useState<Screen>({ name: 'start' });
  const [settings, setSettings] = useState<Settings>(loadSettings);
  const [storage, setStorage] = useState<StorageState>({ status: 'loading' });
  const [confirmExit, setConfirmExit] = useState(false);

  // При открытии сайта восстанавливаем «Мои тесты» из IndexedDB
  useEffect(() => {
    let cancelled = false;
    loadStoredTests()
      .then(({ tests: stored, broken }) => {
        if (cancelled) return;
        setTests((current) => {
          // Тесты, добавленные до окончания загрузки, не теряем
          const known = new Set(stored.map((t) => t.id));
          return [...stored, ...current.filter((t) => !known.has(t.id))];
        });
        setSelectedId((id) => (id && stored.some((t) => t.id === id) ? id : (stored[0]?.id ?? null)));

        // Если страницу обновили во время Perfect 30 — продолжаем ту же попытку
        const activeId = getActivePerfect();
        const activeTest = activeId ? stored.find((t) => t.id === activeId) : undefined;
        const saved = activeTest ? loadProgress(activeTest.id, activeTest.questions) : null;
        if (activeTest && saved && !saved.finished) {
          setSelectedId(activeTest.id);
          setScreen({ name: 'perfect', run: Date.now(), test: activeTest });
        } else if (activeId) {
          setActivePerfect(null);
        }
        setStorage(
          broken > 0
            ? {
                status: 'error',
                message: `Не удалось прочитать сохранённых тестов: ${broken}. Они повреждены и не показаны — загрузите эти файлы заново.`,
              }
            : { status: 'ready' },
        );
      })
      .catch((error) => {
        if (cancelled) return;
        setStorage({
          status: 'error',
          message: `Не удалось открыть сохранённые тесты: ${describeStorageError(error)}. Тесты можно загружать и проходить, но после обновления страницы они не сохранятся.`,
        });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Выбранный тест запоминается, чтобы после обновления страницы он остался выбранным
  useEffect(() => saveSelectedId(selectedId), [selectedId]);

  // Настройки сохраняются в localStorage при каждом изменении
  useEffect(() => saveSettings(settings), [settings]);

  // Тема применяется к <html>, чтобы фон всей страницы (и за краями) тоже менялся
  useLayoutEffect(() => applyTheme(settings.theme), [settings.theme]);

  const goHome = useCallback(() => {
    setActivePerfect(null);
    setScreen({ name: 'start' });
    window.scrollTo({ top: 0 });
  }, []);

  const finishTest = useCallback((result: TestResult, fileName: string) => {
    setScreen({ name: 'testResult', result, fileName });
    window.scrollTo({ top: 0 });
  }, []);

  const finishLearn = useCallback((stats: LearnStats, fileName: string) => {
    setScreen({ name: 'learnResult', stats, fileName });
    window.scrollTo({ top: 0 });
  }, []);

  /** Добавляет тесты и сохраняет каждый в браузере. Возвращает ошибки сохранения по id теста. */
  async function addTests(added: LoadedTest[]): Promise<Record<string, string>> {
    setTests((prev) => [...prev, ...added]);
    // Если ничего не выбрано — выбираем первый из новых тестов
    setSelectedId((current) => (current && tests.some((t) => t.id === current) ? current : added[0]?.id ?? null));

    requestPersistentStorage();
    const errors: Record<string, string> = {};
    await Promise.all(
      added.map((test) =>
        saveStoredTest(test).catch((error) => {
          errors[test.id] = describeStorageError(error);
        }),
      ),
    );
    return errors;
  }

  const finishPerfect = useCallback((progress: PerfectProgress, test: LoadedTest) => {
    setActivePerfect(null);
    setScreen({ name: 'perfectResult', progress, test });
    window.scrollTo({ top: 0 });
  }, []);

  function start(mode: 'test' | 'learn' | 'perfect') {
    const test = tests.find((t) => t.id === selectedId);
    if (!test) return;
    openMode(mode, test);
  }

  function openMode(mode: 'test' | 'learn' | 'perfect', test: LoadedTest) {
    const run = Date.now();
    if (mode === 'perfect') {
      setActivePerfect(test.id);
      setScreen({ name: 'perfect', run, test });
    } else {
      setScreen(mode === 'test' ? { name: 'test', run, test } : { name: 'learn', run, test });
    }
    window.scrollTo({ top: 0 });
  }

  /** «Пройти заново» / «Начать сначала»: прогресс Perfect 30 этого теста сбрасывается. */
  function restartPerfect(test: LoadedTest) {
    clearProgress(test.id);
    openMode('perfect', test);
  }

  const inSession = screen.name === 'test' || screen.name === 'learn' || screen.name === 'perfect';

  const closeConfirm = useCallback(() => setConfirmExit(false), []);

  return (
    <div className="app" style={{ '--scale': textScale(settings.textSize) } as CSSProperties}>
      <header className="topbar">
        <div className="topbar__inner">
          <span className="topbar__mode">
            {screen.name === 'test' || screen.name === 'testResult'
              ? 'Обычный тест'
              : screen.name === 'learn' || screen.name === 'learnResult'
                ? 'Режим заучивания'
                : screen.name === 'perfect' || screen.name === 'perfectResult'
                  ? 'Perfect 30'
                  : 'Стартовая страница'}
          </span>
          {inSession && (
            <button type="button" className="topbar__exit" onClick={() => setConfirmExit(true)}>
              Выйти
            </button>
          )}
        </div>
      </header>

      <main className="page">
        {screen.name === 'start' && (
          <StartScreen
            tests={tests}
            storage={storage}
            selectedId={selectedId}
            onTestsAdded={addTests}
            onSelect={setSelectedId}
            settings={settings}
            onSettingsChange={setSettings}
            onStartTest={() => start('test')}
            onStartLearn={() => start('learn')}
            onStartPerfect={() => start('perfect')}
            onRestartPerfect={(test) => restartPerfect(test)}
          />
        )}

        {screen.name === 'test' && (
          <TestSession
            key={screen.run}
            questions={screen.test.questions}
            fileName={screen.test.fileName}
            settings={settings}
            onFinish={finishTest}
          />
        )}

        {screen.name === 'learn' && (
          <LearnSession
            key={screen.run}
            questions={screen.test.questions}
            fileName={screen.test.fileName}
            settings={settings}
            onFinish={finishLearn}
          />
        )}

        {screen.name === 'perfect' && (
          <PerfectSession key={screen.run} test={screen.test} settings={settings} onFinish={finishPerfect} />
        )}

        {screen.name === 'perfectResult' && (
          <PerfectResultScreen
            progress={screen.progress}
            fileName={screen.test.fileName}
            onRestart={() => restartPerfect(screen.test)}
            onHome={goHome}
          />
        )}

        {screen.name === 'testResult' && (
          <TestResultScreen result={screen.result} fileName={screen.fileName} onHome={goHome} />
        )}

        {screen.name === 'learnResult' && (
          <LearnResultScreen stats={screen.stats} fileName={screen.fileName} onHome={goHome} />
        )}
      </main>

      {confirmExit && inSession && (
        <ConfirmDialog
          title={screen.name === 'perfect' ? 'Выйти из Perfect 30?' : 'Прервать прохождение?'}
          text={
            screen.name === 'perfect'
              ? 'Прогресс сохранён: вы сможете продолжить с этого же места, нажав «Продолжить Perfect 30» на стартовой странице.'
              : 'Вы вернётесь на стартовую страницу. Прогресс этого прохождения не сохранится.'
          }
          confirmLabel="Выйти"
          cancelLabel="Продолжить"
          onCancel={closeConfirm}
          onConfirm={() => {
            setConfirmExit(false);
            goHome();
          }}
        />
      )}
    </div>
  );
}
