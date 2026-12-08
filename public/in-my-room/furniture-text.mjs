import { englishFurnitureCopy } from './furniture-en.mjs';
import { italianFurnitureCopy } from './furniture-it.mjs';

function compileCopy(copy) {
  const fragments = new Map(Object.entries(copy).map(([source, target]) => [source.toLowerCase(), target]));
  const pattern = new RegExp(
    '(?<![\\p{L}\\p{N}])(?:' + [...fragments.keys()].sort((a, b) => b.length - a.length)
      .map(key => key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\p{L}\\p{N}])',
    'giu',
  );
  return { copy, fragments, pattern };
}

const translations = { en: compileCopy(englishFurnitureCopy), it: compileCopy(italianFurnitureCopy) };

export function translateFurnitureText(text, language) {
  if (!Object.hasOwn(translations, language) || typeof text !== 'string' || !/[А-Яа-яЁё]/.test(text)) return text;
  const { copy, fragments, pattern } = translations[language];
  const trimmed = text.trim();
  if (Object.hasOwn(copy, trimmed)) return text.replace(trimmed, copy[trimmed]);
  return text.replace(pattern, match => {
    const translation = fragments.get(match.toLowerCase());
    return match[0] === match[0].toLowerCase()
      ? translation[0].toLowerCase() + translation.slice(1)
      : translation;
  });
}
