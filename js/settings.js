// Společná logika pro vypínání blokování na vybraných webech.
// Používá ji service worker (background.js) i okno pluginu (popup.js).
//
// Seznam vypnutých webů je uložený v chrome.storage.local a promítá se do dvou míst:
//  1. dynamické pravidlo declarativeNetRequest, které na těchto webech povolí všechny požadavky,
//  2. registrace skriptů vkládaných do stránek (hide-ads.css, twitch.*, kick.js, facebook.*, 9gag.js), která tyto weby vynechá.

const STORAGE_KEY = 'disabledSites';
// Verze do 0.6.1 ukládaly seznam pod tímto klíčem; při prvním načtení se převede na nový.
const LEGACY_STORAGE_KEY = 'vypnuteWeby';
const ALLOW_RULE_ID = 1;
const HIDE_ADS_SCRIPT_ID = 'hide-ads';
const TWITCH_SCRIPT_ID = 'twitch-ads';
const TWITCH_HIDE_SCRIPT_ID = 'twitch-hide-ads';
const KICK_SCRIPT_ID = 'kick-ads';
const FACEBOOK_SCRIPT_ID = 'facebook-ads';
const NINEGAG_SCRIPT_ID = '9gag-ads';

// Z adresy stránky udělá doménu, se kterou plugin pracuje ("https://www.idnes.cz/x" → "idnes.cz").
// Pro stránky, které nejsou běžné weby (chrome://, soubory…), vrátí null.
export function domainFromUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  return parsed.hostname.replace(/^www\./, '') || null;
}

// Platí záznam pro doménu? Záznam "idnes.cz" platí i pro "zpravy.idnes.cz".
function entryCovers(entry, domain) {
  return domain === entry || domain.endsWith('.' + entry);
}

export async function loadDisabledSites() {
  const data = await chrome.storage.local.get([STORAGE_KEY, LEGACY_STORAGE_KEY]);
  if (data[STORAGE_KEY]) return data[STORAGE_KEY];
  const legacySites = data[LEGACY_STORAGE_KEY];
  if (legacySites) {
    await chrome.storage.local.set({ [STORAGE_KEY]: legacySites });
    await chrome.storage.local.remove(LEGACY_STORAGE_KEY);
    return legacySites;
  }
  return [];
}

export async function isDisabled(domain) {
  const sites = await loadDisabledSites();
  return sites.some((entry) => entryCovers(entry, domain));
}

// Vypne (disable = true) nebo znovu zapne blokování na dané doméně.
export async function setDisabled(domain, disable) {
  let sites = await loadDisabledSites();
  if (disable) {
    if (!sites.some((entry) => entryCovers(entry, domain))) sites.push(domain);
  } else {
    // Odstraní i nadřazený záznam: zapnutí na "zpravy.idnes.cz" smaže výjimku "idnes.cz".
    sites = sites.filter((entry) => !entryCovers(entry, domain));
  }
  sites.sort();
  await chrome.storage.local.set({ [STORAGE_KEY]: sites });
  await applySettings();
}

// Promítne seznam vypnutých webů do pravidel blokování a do vkládání CSS.
export async function applySettings() {
  const sites = await loadDisabledSites();

  // 1) Blokování požadavků: výjimka s vyšší prioritou (2) než blokovací pravidla (1).
  const rules = sites.length
    ? [
        {
          id: ALLOW_RULE_ID,
          priority: 2,
          action: { type: 'allowAllRequests' },
          condition: { requestDomains: sites, resourceTypes: ['main_frame'] }
        }
      ]
    : [];
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [ALLOW_RULE_ID],
    addRules: rules
  });

  // 2) Skripty vkládané do stránek – na vypnutých webech se nevkládají.
  //    Vzor "*://*.idnes.cz/*" platí pro idnes.cz i všechny jeho subdomény.
  const excludeMatches = sites.map((entry) => `*://*.${entry}/*`);
  const scripts = [
    {
      // Skrývání reklamních prvků na všech webech.
      id: HIDE_ADS_SCRIPT_ID,
      matches: ['<all_urls>'],
      excludeMatches,
      css: ['css/hide-ads.css'],
      runAt: 'document_start',
      allFrames: true
    },
    {
      // Reklamy ve streamech na Twitchi; musí běžet přímo ve stránce (MAIN)
      // a dřív než skripty Twitche (document_start).
      id: TWITCH_SCRIPT_ID,
      matches: ['*://*.twitch.tv/*'],
      excludeMatches,
      js: ['js/twitch.js'],
      world: 'MAIN',
      runAt: 'document_start'
    },
    {
      // Reklamní plochy na stránkách Twitche mimo stream (pruh nahoře na stránce Procházet).
      // Samostatně, protože twitch.js běží ve světě MAIN a CSS k němu nepatří.
      id: TWITCH_HIDE_SCRIPT_ID,
      matches: ['*://*.twitch.tv/*'],
      excludeMatches,
      css: ['css/twitch.css'],
      runAt: 'document_start'
    },
    {
      // Reklamy ve streamech na Kicku; stejně jako u Twitche přímo ve stránce.
      id: KICK_SCRIPT_ID,
      matches: ['*://*.kick.com/*'],
      excludeMatches,
      js: ['js/kick.js'],
      world: 'MAIN',
      runAt: 'document_start'
    },
    {
      // Sponzorované příspěvky a reklamy v pravém sloupci na Facebooku.
      id: FACEBOOK_SCRIPT_ID,
      matches: ['*://*.facebook.com/*'],
      excludeMatches,
      css: ['css/facebook.css'],
      js: ['js/facebook.js'],
      runAt: 'document_start'
    },
    {
      // Reklamní bloky a celoobrazovková reklama na 9gag. Skrývá je skript, ne CSS soubor,
      // protože 9gag CSS vložené pluginem vyřadí (viz js/9gag.js).
      id: NINEGAG_SCRIPT_ID,
      matches: ['*://*.9gag.com/*'],
      excludeMatches,
      js: ['js/9gag.js'],
      runAt: 'document_start'
    }
  ];

  // Odregistruje všechny dříve registrované skripty, i ty se staršími ID (verze do 0.6.1).
  const existing = await chrome.scripting.getRegisteredContentScripts();
  if (existing.length) {
    await chrome.scripting.unregisterContentScripts({ ids: existing.map((script) => script.id) });
  }
  await chrome.scripting.registerContentScripts(scripts);
}
