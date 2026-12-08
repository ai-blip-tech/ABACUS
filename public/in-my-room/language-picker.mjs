import { furnitureLanguages } from './furniture-locale.mjs';

/**
 * @param {HTMLElement} host
 * @param {keyof typeof furnitureLanguages} language
 * @param {(language: keyof typeof furnitureLanguages) => void} onChange
 */
export function mountFurnitureLanguagePicker(host, language, onChange) {
  const doc = host.ownerDocument;
  const picker = doc.createElement('details');
  picker.className = 'rd-language-picker';

  const trigger = doc.createElement('summary');
  trigger.className = 'rd-language-trigger';

  const activeFlag = doc.createElement('span');
  activeFlag.className = 'rd-language-flag';
  activeFlag.setAttribute('aria-hidden', 'true');
  trigger.append(activeFlag);
  picker.append(trigger);

  const choices = doc.createElement('div');
  choices.className = 'rd-language-choices';
  const options = Object.keys(furnitureLanguages).map(key => {
    const code = /** @type {keyof typeof furnitureLanguages} */ (key);
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'rd-language-option';
    button.lang = code;

    const flag = doc.createElement('span');
    flag.className = 'rd-language-flag';
    flag.dataset.flag = code;
    flag.setAttribute('aria-hidden', 'true');
    button.append(flag, furnitureLanguages[code].name);
    button.addEventListener('click', () => {
      picker.open = false;
      trigger.focus();
      onChange(code);
    });
    choices.append(button);
    return { code, button };
  });
  picker.append(choices);
  host.append(picker);

  /** @param {keyof typeof furnitureLanguages} code */
  function setLanguage(code) {
    const { name, label } = furnitureLanguages[code];
    activeFlag.dataset.flag = code;
    trigger.setAttribute('aria-label', `${label} · ${name}`);
    trigger.title = label;
    options.forEach(({ code: option, button }) => button.setAttribute('aria-pressed', String(option === code)));
  }

  function dismissOnOutside(event) {
    if (picker.open && !picker.contains(event.target)) picker.open = false;
  }
  picker.addEventListener('keydown', event => {
    if (event.key === 'Escape' && picker.open) {
      event.preventDefault();
      event.stopPropagation();
      picker.open = false;
      trigger.focus();
      return;
    }
    const { key } = event;
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) return;
    event.preventDefault();
    picker.open = true;
    const current = options.findIndex(({ button }) => button === doc.activeElement);
    const direction = key === 'ArrowUp' ? -1 : 1;
    const first = current === -1 ? direction === 1 ? 0 : options.length - 1
      : (current + direction + options.length) % options.length;
    const next = key === 'Home' ? 0 : key === 'End' ? options.length - 1 : first;
    options[next].button.focus();
  });
  picker.addEventListener('focusout', event => {
    if (event.relatedTarget && !picker.contains(event.relatedTarget)) picker.open = false;
  });
  doc.addEventListener('pointerdown', dismissOnOutside);
  setLanguage(language);

  return {
    setLanguage,
    dispose() {
      doc.removeEventListener('pointerdown', dismissOnOutside);
      picker.remove();
    },
  };
}
