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
  const PUVODNI_TYP = 'site';
  const NAHRADNI_TYP = 'popout';
  const puvodniFetch = window.fetch;

  // Vrátí upravené tělo požadavku, nebo null, když není co měnit.
  function upravTelo(telo) {
    let data;
    try {
      data = JSON.parse(telo);
    } catch {
      return null;
    }
    const operace = Array.isArray(data) ? data : [data];
    let zmeneno = false;
    for (const op of operace) {
      if (
        op &&
        /^PlaybackAccessToken/.test(op.operationName || '') &&
        op.variables?.playerType === PUVODNI_TYP
      ) {
        op.variables.playerType = NAHRADNI_TYP;
        zmeneno = true;
        console.info(`[suAdBlockerMore] Twitch: stream „${op.variables.login || op.variables.vodID}“ se načte bez reklam (typ přehrávače ${NAHRADNI_TYP}).`);
      }
    }
    return zmeneno ? JSON.stringify(data) : null;
  }

  function fetchBezReklam(vstup, nastaveni) {
    try {
      const url = typeof vstup === 'string' ? vstup : vstup instanceof URL ? vstup.href : vstup?.url;
      if (url && url.startsWith('https://gql.twitch.tv/') && typeof nastaveni?.body === 'string') {
        const noveTelo = upravTelo(nastaveni.body);
        if (noveTelo) nastaveni = { ...nastaveni, body: noveTelo };
      }
    } catch (chyba) {
      console.warn('[suAdBlockerMore] Twitch: úprava požadavku selhala', chyba);
    }
    return puvodniFetch.call(this, vstup, nastaveni);
  }

  // Ať se upravený fetch navenek tváří jako původní.
  fetchBezReklam.toString = () => puvodniFetch.toString();
  window.fetch = fetchBezReklam;
})();
