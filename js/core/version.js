// Manga Tracker - Personal Library Journal By: ZiggPony 2026
// Versão dinâmica da extensão
const APP_VERSION = chrome.runtime.getManifest().version;
const APP_SIGNATURE = 'Manga Tracker - Personal Library Journal By: ZiggPony 2026 - ';

if (typeof window !== 'undefined') {
  window.APP_VERSION = APP_VERSION;
  window.APP_SIGNATURE = APP_SIGNATURE;
}
