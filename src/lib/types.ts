export interface Option {
  id: string;
  text: string;
  correct: boolean;
}

export interface Question {
  id: string;
  text: string;
  options: Option[];
  /** Число правильных вариантов (<variantright>) */
  correctCount: number;
}

export interface ParseResult {
  questions: Question[];
  /** Сколько блоков <question> отброшено как некорректные */
  skipped: number;
}

export interface TestResult {
  correct: number;
  total: number;
}

export interface LearnStats {
  unique: number;
  learned: number;
  attempts: number;
  correctFirstTry: number;
  wrong: number;
  repeatAttempts: number;
  correctTotal: number;
  /** Максимальное число попыток, потребовавшееся для одного вопроса */
  maxAttempts: number;
  solvedSecondTry: number;
  solvedThirdOrLater: number;
  /** Вопросы с ошибками, отсортированные по убыванию числа ошибок */
  hardest: { text: string; wrong: number }[];
}
