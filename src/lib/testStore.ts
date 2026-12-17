import type { LoadedTest } from './importDocx';
import type { Question } from './types';

/**
 * Постоянное хранение импортированных тестов в IndexedDB этого браузера.
 * Хранится только разобранное содержимое (вопросы, варианты, правильные ответы),
 * исходные .docx не сохраняются. На сервер ничего не отправляется.
 */

const DB_NAME = 'exam-trainer';
const DB_VERSION = 1;
const STORE = 'tests';
const SELECTED_KEY = 'exam-trainer:selected-test';

/** Запись в хранилище — версия формата на случай будущих изменений. */
interface StoredTest extends LoadedTest {
  schema: 1;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB недоступна в этом браузере'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('не удалось открыть IndexedDB'));
    request.onblocked = () => reject(new Error('хранилище занято другой вкладкой с этим сайтом'));
  });
  // Если открыть не удалось, следующая попытка начнётся заново
  dbPromise.catch(() => {
    dbPromise = null;
  });
  return dbPromise;
}

function isQuestion(q: unknown): q is Question {
  if (!q || typeof q !== 'object') return false;
  const x = q as Question;
  return (
    typeof x.id === 'string' &&
    typeof x.text === 'string' &&
    typeof x.correctCount === 'number' &&
    Array.isArray(x.options) &&
    x.options.length >= 2 &&
    x.options.every((o) => o && typeof o.id === 'string' && typeof o.text === 'string' && typeof o.correct === 'boolean') &&
    x.options.filter((o) => o.correct).length === x.correctCount &&
    x.correctCount >= 1
  );
}

function isStoredTest(value: unknown): value is StoredTest {
  if (!value || typeof value !== 'object') return false;
  const t = value as StoredTest;
  return (
    typeof t.id === 'string' &&
    typeof t.fileName === 'string' &&
    typeof t.addedAt === 'string' &&
    typeof t.fingerprint === 'string' &&
    Array.isArray(t.questions) &&
    t.questions.length > 0 &&
    t.questions.every(isQuestion)
  );
}

/** Читает все сохранённые тесты (по дате добавления). Повреждённые записи пропускаются и считаются. */
export async function loadStoredTests(): Promise<{ tests: LoadedTest[]; broken: number }> {
  const db = await openDb();
  const records = await new Promise<unknown[]>((resolve, reject) => {
    const request = db.transaction(STORE, 'readonly').objectStore(STORE).getAll();
    request.onsuccess = () => resolve(request.result as unknown[]);
    request.onerror = () => reject(request.error ?? new Error('не удалось прочитать сохранённые тесты'));
  });

  const tests: LoadedTest[] = [];
  let broken = 0;
  for (const record of records) {
    if (isStoredTest(record)) {
      const { schema: _schema, ...test } = record;
      void _schema;
      tests.push({ ...test, skipped: typeof test.skipped === 'number' ? test.skipped : 0 });
    } else {
      broken++;
    }
  }
  tests.sort((a, b) => a.addedAt.localeCompare(b.addedAt));
  return { tests, broken };
}

/** Сохраняет один тест. Каждый тест — отдельная транзакция, чтобы ошибка одного не мешала другим. */
export async function saveStoredTest(test: LoadedTest): Promise<void> {
  const db = await openDb();
  const record: StoredTest = { ...test, schema: 1 };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('не удалось сохранить тест'));
    tx.onabort = () => reject(tx.error ?? new Error('сохранение теста прервано'));
  });
}

/** Просит браузер не удалять данные сайта при нехватке места (если браузер это поддерживает). */
export function requestPersistentStorage(): void {
  try {
    void navigator.storage?.persist?.();
  } catch {
    // не поддерживается — не страшно
  }
}

/** Понятный текст ошибки хранилища для пользователя. */
export function describeStorageError(error: unknown): string {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'QuotaExceededError') return 'в браузере закончилось место для данных сайта';
  if (name === 'SecurityError' || name === 'InvalidStateError')
    return 'браузер запретил сохранять данные (например, в режиме инкогнито)';
  // Наши сообщения уже написаны со строчной буквы и вставляются в середину фразы
  if (error instanceof Error && error.message) return error.message;
  return 'неизвестная ошибка хранилища';
}

export function loadSelectedId(): string | null {
  try {
    return window.localStorage.getItem(SELECTED_KEY);
  } catch {
    return null;
  }
}

export function saveSelectedId(id: string | null): void {
  try {
    if (id) window.localStorage.setItem(SELECTED_KEY, id);
    else window.localStorage.removeItem(SELECTED_KEY);
  } catch {
    // не страшно — просто не запомним выбор
  }
}
