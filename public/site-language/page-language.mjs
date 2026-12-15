import { furnitureLanguage, furnitureLanguageKey, readFurnitureLanguage, rememberFurnitureLanguage } from "/in-my-room/furniture-locale.mjs";
import { mountFurnitureLanguagePicker } from "/in-my-room/language-picker.mjs";
import { translateLabel } from "./ui-copy.mjs";

const hostSelector = "[data-site-language]";
const skipSelector = "script, style, noscript, template, textarea, canvas, code, pre, [translate=no], [contenteditable]:not([contenteditable=false]), [data-no-translate], [data-site-language-in-frame]";
const attributes = ["aria-label", "aria-description", "title", "placeholder", "alt"];
const hasRussian = /[а-яё]/iu;
const controls = new Map();
const replacements = new WeakMap();
const caches = { en: new Map(), it: new Map() };
const batchSize = 12;
const messages = {
  en: { loading: "Translating…", error: "Full translation is temporarily unavailable." },
  it: { loading: "Traduzione in corso…", error: "Traduzione completa temporaneamente non disponibile." },
};

let language = readFurnitureLanguage();
let hasTranslated = language !== "ru";
let revision = 0;
let failedRevision = -1;
let scheduled = false;
let running = false;
let worker;
let requestId = 0;

function updateControls() {
  const embeddedPicker = document.querySelector("[data-site-language-in-frame]");
  const hasHeaderControl = Boolean(document.querySelector('[data-site-language="header"]'));
  for (const [host, control] of controls) {
    if (!host.isConnected) {
      control.picker.dispose();
      controls.delete(host);
    }
  }

  for (const host of document.querySelectorAll(hostSelector)) {
    const fallback = host.dataset.siteLanguage === "fallback";
    const hidden = fallback && (hasHeaderControl || Boolean(embeddedPicker));
    if (host.hidden !== hidden) host.hidden = hidden;
    if (hidden || controls.has(host)) continue;

    const status = document.createElement("span");
    status.className = "rd-site-language-status";
    status.setAttribute("role", "status");
    status.hidden = true;
    host.append(status);
    const picker = mountFurnitureLanguagePicker(host, language, (selected) => {
      // Preserve explicit language links and use the configurator's existing preference.
      const url = new URL(location.href);
      if (url.searchParams.has("lang")) {
        url.searchParams.set("lang", selected);
        history.replaceState(history.state, "", url);
      }
      rememberFurnitureLanguage(selected);
      selectLanguage(selected);
    });
    controls.set(host, { picker, status });
  }
}

function showStatus(state) {
  for (const { status } of controls.values()) {
    const message = messages[language]?.[state] || "";
    if (status.textContent !== message) status.textContent = message;
    status.hidden = !message;
  }
}

function valueOf(node, attribute) {
  return attribute ? node.getAttribute(attribute) : node.data;
}

function writeValue(node, attribute, original, value) {
  let entries = replacements.get(node);
  if (!entries) replacements.set(node, entries = new Map());
  entries.set(attribute, { original, value });
  if (valueOf(node, attribute) === value) return;
  if (attribute) node.setAttribute(attribute, value);
  else node.data = value;
}

function collect() {
  const requested = new Map();
  const walker = document.createTreeWalker(document.documentElement, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        if (node.matches(skipSelector) || node.matches("dialog:not([open]), [hidden], [inert]")) return NodeFilter.FILTER_REJECT;
        if (node.parentElement?.matches("details:not([open])") && node.tagName !== "SUMMARY") return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  function visit(node, attribute) {
    const displayed = valueOf(node, attribute);
    const previous = replacements.get(node)?.get(attribute);
    const original = previous && previous.value === displayed ? previous.original : displayed;
    if (!original || !hasRussian.test(original)) return;
    if (language === "ru") {
      if (original !== displayed) writeValue(node, attribute, original, original);
      return;
    }

    const text = original.trim();
    const translation = translateLabel(text, language) ?? caches[language].get(text);
    if (translation) {
      writeValue(node, attribute, original, original.replace(text, () => translation));
      return;
    }

    if (original !== displayed) writeValue(node, attribute, original, original);
    const entries = requested.get(text) || [];
    entries.push({ node, attribute, original });
    requested.set(text, entries);
  }

  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.TEXT_NODE) {
      // Changing text in an option without an explicit value changes the submitted value.
      if (!node.parentElement?.closest("option:not([value])")) visit(node, null);
    } else {
      for (const attribute of attributes) {
        if (node.hasAttribute(attribute)) visit(node, attribute);
      }
    }
  }
  return requested;
}

function translateBatch(selected, texts) {
  worker ??= new Worker("/site-language/translate-worker.js");
  const currentWorker = worker;
  const id = ++requestId;
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(fail, 60_000);
    currentWorker.addEventListener("message", receive);
    currentWorker.addEventListener("error", fail);

    function cleanUp() {
      clearTimeout(timeout);
      currentWorker.removeEventListener("message", receive);
      currentWorker.removeEventListener("error", fail);
    }
    function fail() {
      cleanUp();
      currentWorker.terminate();
      if (worker === currentWorker) worker = undefined;
      reject(new Error("Page translation unavailable"));
    }
    function receive({ data }) {
      if (data.id !== id) return;
      if (data.error || data.texts?.length !== texts.length) return fail();
      cleanUp();
      resolve(data.texts);
    }

    currentWorker.postMessage({ id, language: selected, texts });
  });
}

async function translatePage(requested) {
  running = true;
  const selected = language;
  const version = revision;
  const cache = caches[selected];
  const keys = [...requested.keys()];
  showStatus("loading");
  try {
    for (let start = 0; start < keys.length && revision === version; start += batchSize) {
      const batch = keys.slice(start, start + batchSize);
      const results = await translateBatch(selected, batch);
      results.forEach((result, index) => {
        const source = batch[index];
        const translated = result.trim() || source;
        if (cache.size >= 6000) cache.delete(cache.keys().next().value);
        cache.set(source, translated);
        if (revision !== version) return;
        for (const { node, attribute, original } of requested.get(source)) {
          if (node.isConnected && valueOf(node, attribute) === original) {
            writeValue(node, attribute, original, original.replace(source, () => translated));
          }
        }
      });
    }
    showStatus();
  } catch {
    if (revision === version) {
      failedRevision = version;
      showStatus("error");
    }
  } finally {
    running = false;
    schedule();
  }
}

function refresh() {
  scheduled = false;
  updateControls();
  if (!hasTranslated) return;
  const pending = collect();
  if (pending.size && !running && language !== "ru" && failedRevision !== revision) {
    void translatePage(pending);
  }
}

function schedule() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(refresh);
}

function selectLanguage(selected) {
  language = selected;
  hasTranslated ||= selected !== "ru";
  revision++;
  document.documentElement.lang = language;
  for (const { picker } of controls.values()) picker.setLanguage(language);
  showStatus();
  schedule();
}

const observer = new MutationObserver(records => {
  if (records.some(({ target }) => {
    const element = target.nodeType === Node.TEXT_NODE ? target.parentElement : target;
    return !element?.closest(hostSelector + ", script, style");
  })) schedule();
});
observer.observe(document.documentElement, {
  subtree: true,
  childList: true,
  characterData: true,
  attributes: true,
  attributeFilter: [...attributes, "open", "hidden", "inert"],
});
window.addEventListener("storage", (event) => {
  if (event.key !== furnitureLanguageKey) return;
  const selected = furnitureLanguage(event.newValue) ?? "ru";
  if (selected !== language) selectLanguage(selected);
});
window.addEventListener("pageshow", () => {
  const selected = readFurnitureLanguage();
  if (selected !== language) selectLanguage(selected);
  else schedule();
});
window.addEventListener("popstate", () => {
  const selected = readFurnitureLanguage();
  if (selected !== language) selectLanguage(selected);
});

document.documentElement.lang = language;
updateControls();
if (document.readyState === "complete") schedule();
else window.addEventListener("load", schedule, { once: true });
