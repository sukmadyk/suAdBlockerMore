// suAdBlockerMore – reklamy ve streamech na Twitchi.
//
// Twitch vkládá reklamy přímo do videa, takže je nejde zablokovat podle domény.
// Reklamu ale dostává jen běžný přehrávač na twitch.tv (typ "site"). Přehrávač
// pro vyskakovací okno (typ "popout") dostává stejný stream v plné kvalitě bez reklamy.
//
// Tento skript běží přímo ve stránce twitch.tv (ne v izolovaném prostředí pluginu)
// a v žádosti o přístup ke streamu (GraphQL operace PlaybackAccessToken)
// zamění typ přehrávače "site" za "popout".
(() => {
  const ORIGINAL_PLAYER_TYPE = 'site';
  const AD_FREE_PLAYER_TYPE = 'popout';
  const originalFetch = window.fetch;

  // Vrátí upravené tělo požadavku, nebo null, když není co měnit.
  function rewriteBody(body) {
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      return null;
    }
    const operations = Array.isArray(data) ? data : [data];
    let changed = false;
    for (const operation of operations) {
      if (
        operation &&
        /^PlaybackAccessToken/.test(operation.operationName || '') &&
        operation.variables?.playerType === ORIGINAL_PLAYER_TYPE
      ) {
        operation.variables.playerType = AD_FREE_PLAYER_TYPE;
        changed = true;
        console.info(`[suAdBlockerMore] Twitch: stream „${operation.variables.login || operation.variables.vodID}“ se načte bez reklam (typ přehrávače ${AD_FREE_PLAYER_TYPE}).`);
      }
    }
    return changed ? JSON.stringify(data) : null;
  }

  function fetchWithoutAds(input, init) {
    try {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input?.url;
      if (url && url.startsWith('https://gql.twitch.tv/') && typeof init?.body === 'string') {
        const newBody = rewriteBody(init.body);
        if (newBody) init = { ...init, body: newBody };
      }
    } catch (error) {
      console.warn('[suAdBlockerMore] Twitch: úprava požadavku selhala', error);
    }
    return originalFetch.call(this, input, init);
  }

  // Ať se upravený fetch navenek tváří jako původní.
  fetchWithoutAds.toString = () => originalFetch.toString();
  window.fetch = fetchWithoutAds;
})();
