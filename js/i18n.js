/**
 * i18n.js — Custom Internationalization Module for Manga Tracker
 * 
 * Replaces chrome.i18n.getMessage() with a custom system that supports
 * runtime language switching via a UI selector.
 * 
 * Usage:
 *   await I18n.init();           // Load locale files and restore preference
 *   t('key')                     // Get translation
 *   t('key', ['sub1', 'sub2'])   // Get translation with substitutions
 *   setLanguage('en')            // Switch language and re-apply
 *   applyTranslations()          // Re-apply all [data-i18n] elements
 *   getLang()                    // Get current language code
 *   getLocale()                  // Get locale for toLocaleString ('pt-BR' or 'en-US')
 */
(function () {
  'use strict';

  const SUPPORTED_LANGS = ['pt_BR', 'en'];
  const LOCALE_MAP = { 'pt_BR': 'pt-BR', 'en': 'en-US' };
  const FLAG_MAP = { 'pt_BR': '🇧🇷', 'en': '🇺🇸' };

  let currentLang = 'pt_BR';
  let messages = {};  // { pt_BR: {...}, en: {...} }
  let initialized = false;

  /**
   * Load a single messages.json file
   */
  async function loadLocale(lang) {
    try {
      const url = chrome.runtime.getURL(`_locales/${lang}/messages.json`);
      const resp = await fetch(url);
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      return await resp.json();
    } catch (e) {
      console.warn(`[i18n] Failed to load locale '${lang}':`, e);
      return {};
    }
  }

  /**
   * Resolve a message string with placeholder substitutions
   * Handles both $PLACEHOLDER$ style and $1, $2 positional references
   */
  function resolveMessage(entry, substitutions) {
    if (!entry || !entry.message) return '';
    let msg = entry.message;

    if (substitutions && substitutions.length > 0 && entry.placeholders) {
      // Build a map: placeholder_name -> actual value
      const phMap = {};
      for (const [name, def] of Object.entries(entry.placeholders)) {
        // def.content is like "$1", "$2", etc.
        const match = def.content.match(/^\$(\d+)$/);
        if (match) {
          const idx = parseInt(match[1], 10) - 1;
          phMap[name.toLowerCase()] = (idx < substitutions.length) ? substitutions[idx] : '';
        }
      }
      // Replace $name$ patterns in the message
      msg = msg.replace(/\$([a-zA-Z_]+)\$/g, (_, name) => {
        return phMap[name.toLowerCase()] !== undefined ? phMap[name.toLowerCase()] : `$${name}$`;
      });
    }

    return msg;
  }

  /**
   * Get a translated string
   */
  function t(key, substitutions) {
    const lang = currentLang;
    const entry = (messages[lang] && messages[lang][key]) 
      || (messages['pt_BR'] && messages['pt_BR'][key])  // fallback to default
      || null;

    if (!entry) {
      // Fallback: try native chrome.i18n if available
      if (typeof chrome !== 'undefined' && chrome.i18n && chrome.i18n.getMessage) {
        const native = chrome.i18n.getMessage(key, substitutions);
        if (native) return native;
      }
      return '';
    }

    return resolveMessage(entry, substitutions);
  }

  /**
   * Apply translations to all [data-i18n] and [data-i18n-title] elements
   */
  function applyTranslations() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.dataset.i18n;
      const translation = t(key);
      if (translation) {
        if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
          el.placeholder = translation;
        } else {
          // Use innerHTML for keys that contain HTML tags (like whats_new items)
          if (translation.includes('<strong>') || translation.includes('<em>')) {
            el.innerHTML = translation;
          } else {
            el.textContent = translation;
          }
        }
      }
    });

    document.querySelectorAll('[data-i18n-title]').forEach(el => {
      const key = el.dataset.i18nTitle;
      const translation = t(key);
      if (translation) el.title = translation;
    });

    // Update HTML lang attribute
    const htmlEl = document.documentElement;
    if (htmlEl) {
      htmlEl.lang = LOCALE_MAP[currentLang] || 'pt-BR';
    }

    // Update active state of language buttons
    document.querySelectorAll('.lang-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.lang === currentLang);
    });
  }

  /**
   * Set the current language, save preference, and re-apply translations
   */
  async function setLanguage(lang) {
    if (!SUPPORTED_LANGS.includes(lang)) return;
    currentLang = lang;

    // Save preference
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      await chrome.storage.local.set({ userLanguage: lang });
    }

    applyTranslations();
  }

  /**
   * Get current language code (e.g., 'pt_BR', 'en')
   */
  function getLang() {
    return currentLang;
  }

  /**
   * Get current locale string for date/number formatting (e.g., 'pt-BR', 'en-US')
   */
  function getLocale() {
    return LOCALE_MAP[currentLang] || 'pt-BR';
  }

  /**
   * Check if current language is English
   */
  function isEn() {
    return currentLang === 'en';
  }

  /**
   * Initialize the i18n module:
   * 1. Load all locale JSON files
   * 2. Restore saved preference or detect from browser
   * 3. Apply initial translations
   */
  async function init() {
    if (initialized) return;

    // Load all locale files in parallel
    const [ptBR, en] = await Promise.all([
      loadLocale('pt_BR'),
      loadLocale('en')
    ]);

    messages['pt_BR'] = ptBR;
    messages['en'] = en;

    // Restore saved preference
    let savedLang = null;
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      try {
        const result = await chrome.storage.local.get(['userLanguage']);
        savedLang = result.userLanguage;
      } catch (e) { /* ignore */ }
    }

    if (savedLang && SUPPORTED_LANGS.includes(savedLang)) {
      currentLang = savedLang;
    } else {
      // Auto-detect from browser language
      let browserLang = 'pt_BR';
      if (typeof chrome !== 'undefined' && chrome.i18n && chrome.i18n.getUILanguage) {
        const uiLang = chrome.i18n.getUILanguage();
        if (uiLang.startsWith('en')) {
          browserLang = 'en';
        }
      }
      currentLang = browserLang;
    }

    initialized = true;

    // Apply initial translations
    applyTranslations();
  }

  /**
   * Setup language switcher buttons (call after DOM is ready)
   */
  function setupSwitcher() {
    document.querySelectorAll('.lang-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const lang = btn.dataset.lang;
        if (lang && lang !== currentLang) {
          setLanguage(lang);

          // Dispatch a custom event so other scripts can react
          window.dispatchEvent(new CustomEvent('languageChanged', { detail: { lang } }));
        }
      });
    });

    // Set initial active state
    document.querySelectorAll('.lang-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.lang === currentLang);
    });
  }

  // Expose to global scope
  const I18n = { init, t, applyTranslations, setLanguage, getLang, getLocale, isEn, setupSwitcher };

  window.I18n = I18n;
  window.t = t;
  window.applyTranslations = applyTranslations;
  window.setLanguage = setLanguage;
  window.getLang = getLang;
  window.getLocale = getLocale;
  window.isEn = isEn;
})();
