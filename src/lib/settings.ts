export type TextSize = 'normal' | 'large' | 'xlarge';
export type Theme = 'light' | 'dark';

export interface Settings {
  /** Через сколько секунд после проверки открывается следующий вопрос */
  delaySec: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  /** Подсвечивать правильные ответы после ошибки */
  showCorrect: boolean;
  textSize: TextSize;
  theme: Theme;
}

export const MIN_DELAY_SEC = 1;
export const MAX_DELAY_SEC = 60;

export const DEFAULT_SETTINGS: Settings = {
  delaySec: 5,
  shuffleQuestions: true,
  shuffleOptions: true,
  showCorrect: true,
  textSize: 'normal',
  theme: 'light',
};

export const THEMES: { value: Theme; label: string }[] = [
  { value: 'light', label: 'Светлая' },
  { value: 'dark', label: 'Тёмная' },
];

/** Если тема ещё не выбиралась, берём системную (так же делает скрипт в index.html). */
function systemTheme(): Theme {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export const TEXT_SIZES: { value: TextSize; label: string; scale: number }[] = [
  { value: 'normal', label: 'Обычный', scale: 1 },
  { value: 'large', label: 'Крупный', scale: 1.18 },
  { value: 'xlarge', label: 'Очень крупный', scale: 1.36 },
];

export const STORAGE_KEY = 'exam-trainer:settings';

export function clampDelay(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_SETTINGS.delaySec;
  return Math.min(MAX_DELAY_SEC, Math.max(MIN_DELAY_SEC, Math.round(value)));
}

export function textScale(size: TextSize): number {
  return TEXT_SIZES.find((s) => s.value === size)?.scale ?? 1;
}

/** Читает настройки; повреждённые или отсутствующие значения заменяются значениями по умолчанию. */
export function loadSettings(): Settings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS, theme: systemTheme() };
    const data = JSON.parse(raw) as Partial<Record<keyof Settings, unknown>>;
    const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
    return {
      delaySec: typeof data.delaySec === 'number' ? clampDelay(data.delaySec) : DEFAULT_SETTINGS.delaySec,
      shuffleQuestions: bool(data.shuffleQuestions, DEFAULT_SETTINGS.shuffleQuestions),
      shuffleOptions: bool(data.shuffleOptions, DEFAULT_SETTINGS.shuffleOptions),
      showCorrect: bool(data.showCorrect, DEFAULT_SETTINGS.showCorrect),
      textSize: TEXT_SIZES.some((s) => s.value === data.textSize)
        ? (data.textSize as TextSize)
        : DEFAULT_SETTINGS.textSize,
      theme: data.theme === 'dark' || data.theme === 'light' ? data.theme : systemTheme(),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: Settings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Хранилище недоступно (например, приватный режим) — настройки просто не сохранятся
  }
}

/**
 * Применяет тему к <html>. На время переключения отключает CSS-переходы,
 * чтобы элементы не «проплывали» через светлые цвета.
 */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.classList.add('theme-switching');
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  // Фон, выставленный скриптом в index.html до загрузки стилей, больше не нужен
  root.style.removeProperty('background-color');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#000000' : '#d32f2f');
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
}
