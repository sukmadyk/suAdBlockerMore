// Okno pluginu: ukáže aktuální web a umožní na něm blokování vypnout nebo zapnout.
import { domainFromUrl, isDisabled, setDisabled } from './settings.js';

const siteSection = document.getElementById('site');
const domainLabel = document.getElementById('domain');
const statusLabel = document.getElementById('status');
const unsupportedNote = document.getElementById('unsupported');
const toggleButton = document.getElementById('toggle');

function showStatus(disabled) {
  statusLabel.textContent = disabled ? 'Blokování je na tomto webu vypnuté' : 'Blokování je zapnuté';
  statusLabel.classList.toggle('enabled', !disabled);
  toggleButton.textContent = disabled ? 'Zapnout na tomto webu' : 'Vypnout na tomto webu';
}

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const domain = domainFromUrl(tab?.url ?? '');

  if (!domain) {
    unsupportedNote.hidden = false;
    return;
  }

  let disabled = await isDisabled(domain);
  domainLabel.textContent = domain;
  showStatus(disabled);
  siteSection.hidden = false;

  toggleButton.addEventListener('click', async () => {
    toggleButton.disabled = true;
    try {
      disabled = !disabled;
      await setDisabled(domain, disabled);
      showStatus(disabled);
      await chrome.tabs.reload(tab.id);
    } catch (error) {
      disabled = !disabled;
      showStatus(disabled);
      statusLabel.textContent = 'Nastavení se nepodařilo uložit: ' + error.message;
    } finally {
      toggleButton.disabled = false;
    }
  });
}

init();
