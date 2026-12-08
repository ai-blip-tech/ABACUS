import { englishFurnitureCopy } from './furniture-en.mjs';
import { italianFurnitureCopy } from './furniture-it.mjs';

function compileCopy(copy) {
  const fragments = new Map(Object.entries(copy).map(([source, target]) => [source.toLowerCase(), target]));
  const pattern = new RegExp(
    '(?<![\\p{L}\\p{N}])(?:' + [...fragments.keys()].sort((a, b) => b.length - a.length)
      .map(key => key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![\\p{L}\\p{N}])',
    'giu',
  );
  return { fragments, pattern };
}

const copies = { en: englishFurnitureCopy, it: italianFurnitureCopy };
const translations = new Map();

export function translateFurnitureText(text, language) {
  if (!Object.hasOwn(copies, language) || typeof text !== 'string' || !/[А-Яа-яЁё]/.test(text)) return text;
  const copy = copies[language];
  const trimmed = text.trim();
  if (Object.hasOwn(copy, trimmed)) return text.replace(trimmed, () => copy[trimmed]);
  if (!translations.has(language)) translations.set(language, compileCopy(copy));
  const { fragments, pattern } = translations.get(language);
  return text.replace(pattern, match => {
    const translation = fragments.get(match.toLowerCase());
    return match[0] === match[0].toLowerCase()
      ? translation[0].toLowerCase() + translation.slice(1)
      : translation;
  });
}
