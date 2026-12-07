// Společná logika pro vypínání blokování na vybraných webech.
// Používá ji service worker (background.js) i okno pluginu (popup.js).
//
// Seznam vypnutých webů je uložený v chrome.storage.local a promítá se do dvou míst:
//  1. dynamické pravidlo declarativeNetRequest, které na těchto webech povolí všechny požadavky,
//  2. registrace skriptů vkládaných do stránek (skryt.css, twitch.js, kick.js, facebook.*), která tyto weby vynechá.

const KLIC_ULOZISTE = 'vypnuteWeby';
const ID_PRAVIDLA_VYJIMEK = 1;
const ID_SKRYVANI = 'skryvani-reklam';
const ID_TWITCH = 'twitch-reklamy';
const ID_KICK = 'kick-reklamy';
const ID_FACEBOOK = 'facebook-reklamy';

// Z adresy stránky udělá doménu, se kterou plugin pracuje ("https://www.idnes.cz/x" → "idnes.cz").
// Pro stránky, které nejsou běžné weby (chrome://, soubory…), vrátí null.
export function domenaZUrl(url) {
  let adresa;
  try {
    adresa = new URL(url);
  } catch {
    return null;
  }
  if (adresa.protocol !== 'http:' && adresa.protocol !== 'https:') return null;
  return adresa.hostname.replace(/^www\./, '') || null;
}

// Platí záznam pro doménu? Záznam "idnes.cz" platí i pro "zpravy.idnes.cz".
function zaznamPlati(zaznam, domena) {
  return domena === zaznam || domena.endsWith('.' + zaznam);
}

export async function nactiVypnuteWeby() {
  const data = await chrome.storage.local.get(KLIC_ULOZISTE);
  return data[KLIC_ULOZISTE] ?? [];
}

export async function jeVypnuto(domena) {
  const weby = await nactiVypnuteWeby();
  return weby.some((zaznam) => zaznamPlati(zaznam, domena));
}

// Vypne (vypnout = true) nebo znovu zapne blokování na dané doméně.
export async function nastavVypnuto(domena, vypnout) {
  let weby = await nactiVypnuteWeby();
  if (vypnout) {
    if (!weby.some((zaznam) => zaznamPlati(zaznam, domena))) weby.push(domena);
  } else {
    // Odstraní i nadřazený záznam: zapnutí na "zpravy.idnes.cz" smaže výjimku "idnes.cz".
    weby = weby.filter((zaznam) => !zaznamPlati(zaznam, domena));
  }
  weby.sort();
  await chrome.storage.local.set({ [KLIC_ULOZISTE]: weby });
  await aplikujNastaveni();
}

// Promítne seznam vypnutých webů do pravidel blokování a do vkládání CSS.
export async function aplikujNastaveni() {
  const weby = await nactiVypnuteWeby();

  // 1) Blokování požadavků: výjimka s vyšší prioritou (2) než blokovací pravidla (1).
  const pravidla = weby.length
    ? [
        {
          id: ID_PRAVIDLA_VYJIMEK,
          priority: 2,
          action: { type: 'allowAllRequests' },
          condition: { requestDomains: weby, resourceTypes: ['main_frame'] }
        }
      ]
    : [];
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [ID_PRAVIDLA_VYJIMEK],
    addRules: pravidla
  });

  // 2) Skripty vkládané do stránek – na vypnutých webech se nevkládají.
  //    Vzor "*://*.idnes.cz/*" platí pro idnes.cz i všechny jeho subdomény.
  const vynechat = weby.map((zaznam) => `*://*.${zaznam}/*`);
  const skripty = [
    {
      // Skrývání reklamních prvků na všech webech.
      id: ID_SKRYVANI,
      matches: ['<all_urls>'],
      excludeMatches: vynechat,
      css: ['css/skryt.css'],
      runAt: 'document_start',
      allFrames: true
    },
    {
      // Reklamy ve streamech na Twitchi; musí běžet přímo ve stránce (MAIN)
      // a dřív než skripty Twitche (document_start).
      id: ID_TWITCH,
      matches: ['*://*.twitch.tv/*'],
      excludeMatches: vynechat,
      js: ['js/twitch.js'],
      world: 'MAIN',
      runAt: 'document_start'
    },
    {
      // Reklamy ve streamech na Kicku; stejně jako u Twitche přímo ve stránce.
      id: ID_KICK,
      matches: ['*://*.kick.com/*'],
      excludeMatches: vynechat,
      js: ['js/kick.js'],
      world: 'MAIN',
      runAt: 'document_start'
    },
    {
      // Sponzorované příspěvky a reklamy v pravém sloupci na Facebooku.
      id: ID_FACEBOOK,
      matches: ['*://*.facebook.com/*'],
      excludeMatches: vynechat,
      css: ['css/facebook.css'],
      js: ['js/facebook.js'],
      runAt: 'document_start'
    }
  ];

  const ids = skripty.map((s) => s.id);
  const existujici = await chrome.scripting.getRegisteredContentScripts({ ids });
  if (existujici.length) {
    await chrome.scripting.unregisterContentScripts({ ids: existujici.map((s) => s.id) });
  }
  await chrome.scripting.registerContentScripts(skripty);
}
