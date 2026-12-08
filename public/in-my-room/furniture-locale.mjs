export const furnitureLanguageKey = 'room-design:furniture-language';

export const furnitureLanguages = {
  ru: { name: 'Русский', label: 'Язык интерфейса', locale: 'ru-RU' },
  en: { name: 'English', label: 'Interface language', locale: 'en-GB' },
  it: { name: 'Italiano', label: 'Lingua dell’interfaccia', locale: 'it-IT' },
};

/** @param {unknown} value */
export function furnitureLanguage(value) {
  return value === 'ru' || value === 'en' || value === 'it' ? value : undefined;
}

export function readFurnitureLanguage(search = location.search) {
  const selected = furnitureLanguage(new URLSearchParams(search).get('lang'));
  if (selected) return selected;
  try { return furnitureLanguage(localStorage.getItem(furnitureLanguageKey)) ?? 'ru'; }
  catch { return 'ru'; }
}

export function rememberFurnitureLanguage(language) {
  try { localStorage.setItem(furnitureLanguageKey, language); } catch { /* Session still uses the selected language. */ }
}
