import { useEffect, useState, type ReactNode } from 'react';
import {
  MAX_DELAY_SEC,
  MIN_DELAY_SEC,
  TEXT_SIZES,
  THEMES,
  clampDelay,
  type Settings,
} from '../lib/settings';

interface Props {
  settings: Settings;
  onChange: (settings: Settings) => void;
  /** Кнопки запуска режимов (показываются под настройками) */
  children?: ReactNode;
}

interface ToggleProps {
  id: string;
  label: string;
  hint: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}

function Toggle({ id, label, hint, checked, onChange }: ToggleProps) {
  return (
    <div className="setting">
      <div className="setting__text">
        <label className="setting__label" htmlFor={id}>
          {label}
        </label>
        <span className="setting__hint">{hint}</span>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        className={checked ? 'switch switch--on' : 'switch'}
        onClick={() => onChange(!checked)}
      >
        <span className="switch__thumb" />
        <span className="visually-hidden">{checked ? 'Включено' : 'Выключено'}</span>
      </button>
    </div>
  );
}

export default function SettingsPanel({ settings, onChange, children }: Props) {
  // Поле ввода хранит «черновик», чтобы можно было стереть число и набрать новое
  const [delayDraft, setDelayDraft] = useState(String(settings.delaySec));

  useEffect(() => setDelayDraft(String(settings.delaySec)), [settings.delaySec]);

  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    onChange({ ...settings, [key]: value });
  }

  function commitDelay(raw: string) {
    const value = clampDelay(Number(raw.replace(',', '.')));
    setDelayDraft(String(value));
    if (value !== settings.delaySec) update('delaySec', value);
  }

  return (
    <section className="card settings-card" aria-labelledby="settings-title">
      <h2 className="settings-card__title" id="settings-title">
        Настройки теста
      </h2>

      <div className="settings">
        <div className="setting">
          <div className="setting__text">
            <label className="setting__label" htmlFor="setting-delay">
              Переход к следующему вопросу через
            </label>
            <span className="setting__hint">
              От {MIN_DELAY_SEC} до {MAX_DELAY_SEC} секунд. Можно не ждать — кнопка «Следующий вопрос».
            </span>
          </div>
          <div className="number-field">
            <input
              id="setting-delay"
              type="number"
              inputMode="numeric"
              min={MIN_DELAY_SEC}
              max={MAX_DELAY_SEC}
              step={1}
              value={delayDraft}
              onChange={(e) => {
                setDelayDraft(e.target.value);
                const n = Number(e.target.value);
                if (e.target.value !== '' && n >= MIN_DELAY_SEC && n <= MAX_DELAY_SEC) {
                  update('delaySec', clampDelay(n));
                }
              }}
              onBlur={(e) => commitDelay(e.target.value)}
            />
            <span className="number-field__unit">сек</span>
          </div>
        </div>

        <Toggle
          id="setting-shuffle-questions"
          label="Перемешивать вопросы"
          hint={settings.shuffleQuestions ? 'Новый порядок при каждом запуске.' : 'Порядок как в Word-файле.'}
          checked={settings.shuffleQuestions}
          onChange={(v) => update('shuffleQuestions', v)}
        />

        <Toggle
          id="setting-shuffle-options"
          label="Перемешивать варианты ответов"
          hint={settings.shuffleOptions ? 'Варианты в каждом вопросе перемешаны.' : 'Варианты идут как в Word-файле.'}
          checked={settings.shuffleOptions}
          onChange={(v) => update('shuffleOptions', v)}
        />

        <Toggle
          id="setting-show-correct"
          label="Показывать правильный ответ после ошибки"
          hint={settings.showCorrect ? 'После ошибки правильные варианты станут зелёными.' : 'Подсвечиваются только ваши ошибки.'}
          checked={settings.showCorrect}
          onChange={(v) => update('showCorrect', v)}
        />

        <div className="setting setting--column">
          <div className="setting__text">
            <span className="setting__label" id="setting-theme-label">
              Тема
            </span>
            <span className="setting__hint">
              {settings.theme === 'dark' ? 'Чёрный фон, светлый текст.' : 'Светлый фон, тёмный текст.'}
            </span>
          </div>
          <div className="segmented segmented--two" role="radiogroup" aria-labelledby="setting-theme-label">
            {THEMES.map((theme) => (
              <button
                key={theme.value}
                type="button"
                role="radio"
                aria-checked={settings.theme === theme.value}
                className={settings.theme === theme.value ? 'segmented__item segmented__item--active' : 'segmented__item'}
                onClick={() => update('theme', theme.value)}
              >
                {theme.label}
              </button>
            ))}
          </div>
        </div>

        <div className="setting setting--column">
          <div className="setting__text">
            <span className="setting__label" id="setting-size-label">
              Размер текста
            </span>
            <span className="setting__hint">Вопросы, варианты, кнопки и результаты.</span>
          </div>
          <div className="segmented" role="radiogroup" aria-labelledby="setting-size-label">
            {TEXT_SIZES.map((size) => (
              <button
                key={size.value}
                type="button"
                role="radio"
                aria-checked={settings.textSize === size.value}
                className={settings.textSize === size.value ? 'segmented__item segmented__item--active' : 'segmented__item'}
                onClick={() => update('textSize', size.value)}
              >
                {size.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {children}
    </section>
  );
}
