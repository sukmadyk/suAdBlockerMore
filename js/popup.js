// Okno pluginu: ukáže aktuální web a umožní na něm blokování vypnout nebo zapnout.
import { domenaZUrl, jeVypnuto, nastavVypnuto } from './nastaveni.js';

const elWeb = document.getElementById('web');
const elDomena = document.getElementById('domena');
const elStav = document.getElementById('stav');
const elNepodporovano = document.getElementById('nepodporovano');
const tlacitko = document.getElementById('prepnout');

function zobrazStav(vypnuto) {
  elStav.textContent = vypnuto ? 'Blokování je na tomto webu vypnuté' : 'Blokování je zapnuté';
  elStav.classList.toggle('zapnuto', !vypnuto);
  tlacitko.textContent = vypnuto ? 'Zapnout na tomto webu' : 'Vypnout na tomto webu';
}

async function spust() {
  const [karta] = await chrome.tabs.query({ active: true, currentWindow: true });
  const domena = domenaZUrl(karta?.url ?? '');

  if (!domena) {
    elNepodporovano.hidden = false;
    return;
  }

  let vypnuto = await jeVypnuto(domena);
  elDomena.textContent = domena;
  zobrazStav(vypnuto);
  elWeb.hidden = false;

  tlacitko.addEventListener('click', async () => {
    tlacitko.disabled = true;
    try {
      vypnuto = !vypnuto;
      await nastavVypnuto(domena, vypnuto);
      zobrazStav(vypnuto);
      await chrome.tabs.reload(karta.id);
    } catch (chyba) {
      vypnuto = !vypnuto;
      zobrazStav(vypnuto);
      elStav.textContent = 'Nastavení se nepodařilo uložit: ' + chyba.message;
    } finally {
      tlacitko.disabled = false;
    }
  });
}

spust();
