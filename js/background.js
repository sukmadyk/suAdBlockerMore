// Service worker pluginu: po instalaci, aktualizaci a startu prohlížeče
// znovu nastaví výjimky a vkládání skryt.css podle uloženého seznamu webů.
import { aplikujNastaveni } from './nastaveni.js';

chrome.runtime.onInstalled.addListener(() => {
  aplikujNastaveni();
});

chrome.runtime.onStartup.addListener(() => {
  aplikujNastaveni();
});
