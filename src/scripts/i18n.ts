import { DICT } from '../i18n/dict';
import type { Lang } from '../i18n/dict';
import type { PlazaItem } from '../data/seed-items';

export function getLang(): Lang {
  return document.documentElement.dataset.lang === 'en' ? 'en' : 'zh';
}

export function t(key: string): string {
  const lang = getLang();
  return DICT[lang][key] ?? DICT.zh[key] ?? key;
}

export function localizeItem(it: PlazaItem) {
  const en = getLang() === 'en';
  return {
    title: (en && it.title_en) || it.title,
    summary: (en && it.summary_en) || it.summary,
    scenario: (en && it.scenario_en) || it.scenario || '',
  };
}

export function applyLanguage(lang: Lang, persist = true) {
  if (lang !== 'zh' && lang !== 'en') lang = 'zh';
  document.documentElement.dataset.lang = lang;
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  if (persist) {
    try { localStorage.setItem('echo_lang', lang); } catch {}
  }
  applyStaticTranslations();
  window.dispatchEvent(new CustomEvent('echo-lang-change', { detail: { lang } }));
}

export function applyStaticTranslations() {
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n!);
  });
  document.querySelectorAll<HTMLElement>('[data-i18n-html]').forEach((el) => {
    el.innerHTML = t(el.dataset.i18nHtml!);
  });
  document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-i18n-ph]').forEach((el) => {
    el.placeholder = t(el.dataset.i18nPh!);
  });
}

export function initI18nControls() {
  applyStaticTranslations();
  document.querySelectorAll<HTMLButtonElement>('[data-lang-set]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.langSet === getLang());
    if (btn.dataset.langBound === '1') return;
    btn.dataset.langBound = '1';
    btn.addEventListener('click', () => {
      applyLanguage(btn.dataset.langSet === 'en' ? 'en' : 'zh');
    });
  });
  if (document.documentElement.dataset.langListenerBound !== '1') {
    document.documentElement.dataset.langListenerBound = '1';
    window.addEventListener('echo-lang-change', () => {
      document.querySelectorAll<HTMLButtonElement>('[data-lang-set]').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.langSet === getLang());
      });
    });
  }
}
