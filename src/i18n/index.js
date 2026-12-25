import { translations } from './catalogue.js';
import { educationChinese, footprintEnglish } from './education-chinese.js';

export const languageKey = 'tracko2-language';
const supported = locale => locale === 'id' || locale === 'en';
const normalize = text => text.trim().replace(/\s+/g, ' ');
const english = key => footprintEnglish[key] ?? translations.get(key);
const hasTranslation = key => Object.hasOwn(educationChinese, key) || english(key) !== undefined;

export function translate(text, locale = 'id', values = {}) {
  const source = String(text ?? '');
  const key = normalize(source);
  const translated = locale === 'zh-CN' ? (educationChinese[key] ?? english(key) ?? source)
    : locale === 'en' ? (english(key) ?? source) : source;
  return translated.replace(/\{(\w+)\}/g, (match, key) => Object.hasOwn(values, key) ? String(values[key]) : match);
}

export function readLocale(storage) {
  try { const value = storage?.getItem(languageKey); return supported(value) ? value : 'id'; }
  catch { return 'id'; }
}

export function saveLocale(locale, storage) {
  if (!supported(locale)) return;
  try { storage?.setItem(languageKey, locale); } catch { /* Keep switching in memory when storage is unavailable. */ }
}

export function formatLocaleNumber(number, digits = 1, locale = 'id') {
  return new Intl.NumberFormat(locale === 'zh-CN' ? 'zh-CN' : locale === 'en' ? 'en-US' : 'id-ID', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(number);
}

// Cache original nodes once. Updating node values preserves Alpine state, SVG,
// focus, links, icons, and open details, without an HTML parser or innerHTML.
export function collectBindings(root) {
  const bindings = [];
  const ignored = 'script, style, template, noscript, [x-text], [data-i18n-ignore], [data-i18n-number]';
  const walker = root.createTreeWalker(root.documentElement, 4);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node.parentElement?.closest(ignored)) continue;
    const source = normalize(node.nodeValue);
    if (!hasTranslation(source)) continue;
    const leading = node.nodeValue.match(/^\s*/)[0];
    const trailing = node.nodeValue.match(/\s*$/)[0];
    bindings.push(locale => { node.nodeValue = leading + translate(source, locale) + trailing; });
  }
  for (const element of root.querySelectorAll('[aria-label], [placeholder], [title], [alt], meta[name="description"]')) {
    for (const attribute of ['aria-label', 'placeholder', 'title', 'alt', 'content']) {
      if (!element.hasAttribute(attribute) || element.hasAttribute(`:${attribute}`) || element.hasAttribute(`x-bind:${attribute}`)) continue;
      const source = element.getAttribute(attribute);
      if (hasTranslation(normalize(source))) bindings.push(locale => element.setAttribute(attribute, translate(source, locale)));
    }
  }
  for (const element of root.querySelectorAll('[data-i18n-number]')) {
    const number = Number(element.dataset.i18nNumber);
    bindings.push(locale => { element.textContent = formatLocaleNumber(number, 1, locale); });
  }
  return locale => { root.documentElement.lang = locale; bindings.forEach(update => update(locale)); };
}

export function createI18n(root, storage) {
  const apply = collectBindings(root);
  const educationLanguages = root.body?.dataset.page === 'education';
  const educationKey = 'tracko2-education-language';
  let locale = readLocale(storage);
  if (educationLanguages) {
    try { locale = storage?.getItem(educationKey) === 'en' ? 'en' : 'zh-CN'; }
    catch { locale = 'zh-CN'; }
  }
  apply(locale);
  return {
    locale, educationLanguages, announcement: '',
    t(text, values) { return translate(text, this.locale, values); },
    setLocale(value) {
      if ((educationLanguages ? !['zh-CN', 'en'].includes(value) : !supported(value)) || value === this.locale) return;
      this.locale = value;
      if (educationLanguages) {
        try { storage?.setItem(educationKey, value); } catch { /* Preference remains active for this page. */ }
      } else saveLocale(value, storage);
      apply(value);
      this.announcement = value === 'zh-CN' ? '语言已切换为简体中文。' : this.t('Bahasa diubah ke Bahasa Indonesia.');
      root.dispatchEvent?.(new Event('tracko2:locale'));
      // Story geometry can change when translated text wraps onto a new line.
      root.defaultView?.requestAnimationFrame(() => root.defaultView.dispatchEvent(new Event('resize')));
    }
  };
}
