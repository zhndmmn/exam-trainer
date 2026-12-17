import type { Option, ParseResult, Question } from './types';

/**
 * Теги разметки. Регулярка допускает пробелы внутри угловых скобок
 * и любой регистр: <question>, < Variant >, <VARIANTRIGHT> и т. п.
 * Порядок важен: variantright проверяется раньше variant.
 */
const TAG_RE = /<\s*(question|variantright|variant)\s*>/gi;

type Tag = 'question' | 'variantright' | 'variant';

interface RawBlock {
  text: string;
  options: { text: string; correct: boolean }[];
}

/** Убирает пустые строки и лишние пробелы, склеивая многострочный текст в одну строку. */
function clean(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/[\s ]+/g, ' ').trim())
    .filter((line) => line.length > 0)
    .join(' ')
    .trim();
}

/**
 * Разбирает текст, извлечённый из Word-файла.
 * Текст до первого <question> игнорируется.
 */
export function parseQuestions(raw: string): ParseResult {
  const blocks: RawBlock[] = [];
  let current: RawBlock | null = null;

  // Разрезаем текст по тегам: [до тега, тег1, текст1, тег2, текст2, ...]
  const parts = raw.split(TAG_RE);

  for (let i = 1; i < parts.length; i += 2) {
    const tag = parts[i].toLowerCase() as Tag;
    const text = clean(parts[i + 1] ?? '');

    if (tag === 'question') {
      current = { text, options: [] };
      blocks.push(current);
      continue;
    }

    // Вариант без вопроса или пустой вариант — пропускаем
    if (!current || !text) continue;
    current.options.push({ text, correct: tag === 'variantright' });
  }

  const questions: Question[] = [];
  let skipped = 0;

  blocks.forEach((block, qIndex) => {
    const correctCount = block.options.filter((o) => o.correct).length;
    const valid = block.text.length > 0 && correctCount >= 1 && block.options.length >= 2;
    if (!valid) {
      skipped++;
      return;
    }
    const id = `q${qIndex}`;
    const options: Option[] = block.options.map((o, oIndex) => ({
      id: `${id}-o${oIndex}`,
      text: o.text,
      correct: o.correct,
    }));
    questions.push({ id, text: block.text, options, correctCount });
  });

  return { questions, skipped };
}
