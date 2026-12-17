import { useEffect, useState } from 'react';

/** Граница телефонной раскладки — та же, что в styles.css. */
export const MOBILE_QUERY = '(max-width: 768px)';

function matches(query: string): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(query).matches
    : false;
}

/**
 * Возвращает, подходит ли сейчас окно под media query, и обновляется
 * при изменении размера окна или повороте экрана — без перезагрузки страницы.
 * Основная адаптация делается в CSS; хук нужен только там, где меняется разметка.
 */
export function useMediaQuery(query: string): boolean {
  const [value, setValue] = useState(() => matches(query));

  useEffect(() => {
    const mql = window.matchMedia(query);
    const update = () => setValue(mql.matches);
    update();
    // Старый Safari (до 14) поддерживает только addListener
    if (mql.addEventListener) mql.addEventListener('change', update);
    else mql.addListener(update);
    return () => {
      if (mql.removeEventListener) mql.removeEventListener('change', update);
      else mql.removeListener(update);
    };
  }, [query]);

  return value;
}
