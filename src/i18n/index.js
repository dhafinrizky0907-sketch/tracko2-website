import { translations } from './catalogue.js';
import { educationChinese, footprintEnglish } from './education-chinese.js';
import { chineseCatalogue } from './chinese-catalogue.js';
import { energyV2Chinese, energyV2English } from './energy-v2-copy.js';
import { researchChinese, researchEnglish } from './research-copy.js';
import { editorialChinese, editorialEnglish } from './editorial-copy.js';

export const languageKey = 'tracko2-language';
const supported = locale => ['id', 'en', 'zh-CN'].includes(locale);
const normalize = text => text.trim().replace(/\s+/g, ' ');
const english = key => editorialEnglish[key] ?? researchEnglish[key] ?? energyV2English[key] ?? footprintEnglish[key] ?? translations.get(key);
const hasTranslation = key => Object.hasOwn(editorialChinese, key) || Object.hasOwn(researchChinese, key) || Object.hasOwn(energyV2Chinese, key) || Object.hasOwn(educationChinese, key) || Object.hasOwn(chineseCatalogue, key) || english(key) !== undefined;

export function translate(text, locale = 'id', values = {}) {
  const source = String(text ?? '');
  const key = normalize(source);
  const translated = locale === 'zh-CN' ? (editorialChinese[key] ?? researchChinese[key] ?? energyV2Chinese[key] ?? educationChinese[key] ?? chineseCatalogue[key] ?? english(key) ?? source)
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
  let locale = readLocale(storage);
  if (locale === 'id') {
    try { locale = storage?.getItem('tracko2-education-language') === 'en' ? 'en' : 'zh-CN'; }
    catch { locale = 'zh-CN'; }
  }
  apply(locale);
  return {
    locale, announcement: '',
    t(text, values) { return translate(text, this.locale, values); },
    setLocale(value) {
      if (!['zh-CN', 'en'].includes(value) || value === this.locale) return;
      this.locale = value;
      saveLocale(value, storage);
      apply(value);
      this.announcement = value === 'zh-CN' ? '语言已切换为简体中文。' : this.t('Bahasa diubah ke Bahasa Indonesia.');
      root.dispatchEvent?.(new Event('tracko2:locale'));
      // Story geometry can change when translated text wraps onto a new line.
      root.defaultView?.requestAnimationFrame(() => root.defaultView.dispatchEvent(new Event('resize')));
    }
  };
}
