// Service worker pluginu: po instalaci, aktualizaci a startu prohlížeče
// znovu nastaví výjimky a vkládání skriptů podle uloženého seznamu webů.
import { applySettings } from './settings.js';

chrome.runtime.onInstalled.addListener(() => {
  applySettings();
});

chrome.runtime.onStartup.addListener(() => {
  applySettings();
});
