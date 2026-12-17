import mammoth from 'mammoth';
import { parseQuestions } from './parser';
import type { Question } from './types';

/** Загруженный тест — один Word-файл со своими вопросами. */
export interface LoadedTest {
  /** Уникальный идентификатор теста (сохраняется вместе с тестом) */
  id: string;
  fileName: string;
  /** Дата добавления, ISO-строка */
  addedAt: string;
  questions: Question[];
  /** Сколько блоков <question> отброшено как некорректные */
  skipped: number;
  /** Отпечаток файла, чтобы не добавить один и тот же файл дважды */
  fingerprint: string;
}

/** Итог обработки одного файла из пачки — для отчёта под кнопкой загрузки. */
export type ImportReport =
  | {
      status: 'ok';
      id: string;
      fileName: string;
      count: number;
      skipped: number;
      /** Ошибка сохранения в браузере, если тест не удалось сохранить */
      saveError?: string;
    }
  | { status: 'duplicate'; fileName: string }
  | { status: 'error'; fileName: string; message: string };

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function fingerprintOf(file: File): string {
  return `${file.name}|${file.size}|${file.lastModified}`;
}

async function importOne(file: File): Promise<LoadedTest> {
  if (!file.name.toLowerCase().endsWith('.docx')) {
    throw new Error('Не формат .docx. Если это файл .doc, пересохраните его в Word как .docx.');
  }

  let text: string;
  try {
    const arrayBuffer = await file.arrayBuffer();
    text = (await mammoth.extractRawText({ arrayBuffer })).value;
  } catch {
    throw new Error('Не удалось прочитать файл. Убедитесь, что это неповреждённый документ Word.');
  }

  const { questions, skipped } = parseQuestions(text);
  if (questions.length === 0) {
    throw new Error(
      'Не найдено ни одного корректного вопроса. Проверьте разметку <question>, <variantright>, <variant>.',
    );
  }

  return {
    id: makeId(),
    fileName: file.name,
    addedAt: new Date().toISOString(),
    questions,
    skipped,
    fingerprint: fingerprintOf(file),
  };
}

/**
 * Разбирает каждый файл отдельно. Ошибка в одном файле не мешает остальным.
 * Файлы, которые уже есть среди загруженных (`existing`), повторно не добавляются.
 */
export async function importFiles(
  files: File[],
  existing: LoadedTest[],
): Promise<{ added: LoadedTest[]; reports: ImportReport[] }> {
  const known = new Set(existing.map((t) => t.fingerprint));
  const added: LoadedTest[] = [];
  const reports: ImportReport[] = [];

  const results = await Promise.allSettled(files.map((file) => importOne(file)));

  results.forEach((result, i) => {
    const fileName = files[i].name;
    if (result.status === 'rejected') {
      const message = result.reason instanceof Error ? result.reason.message : 'Не удалось загрузить файл.';
      reports.push({ status: 'error', fileName, message });
      return;
    }
    const test = result.value;
    if (known.has(test.fingerprint)) {
      reports.push({ status: 'duplicate', fileName });
      return;
    }
    known.add(test.fingerprint);
    added.push(test);
    reports.push({ status: 'ok', id: test.id, fileName, count: test.questions.length, skipped: test.skipped });
  });

  return { added, reports };
}
