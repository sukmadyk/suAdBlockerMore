// suAdBlockerMore – reklamy ve streamech na Kicku.
//
// Kick vkládá reklamy přímo do videa (AWS MediaTailor), takže je nejde zablokovat podle domény.
// Přehrávač si stream žádá dvěma způsoby:
//  - nová cesta  POST web.kick.com/api/v1/stream/{id}/playback  → adresa streamu S reklamami,
//  - stará cesta GET  kick.com/api/v2/channels/{kanál}/playback-url → adresa BEZ reklam
//    (v podepsaném tokenu je "aws:ads-opt-out": true).
//
// Tento skript běží přímo ve stránce kick.com. Když stránka dostane z nové cesty adresu
// s reklamami, nahradí ji adresou bez reklam ze staré cesty. Udělá to jen tehdy,
// když obě adresy patří stejnému kanálu.
(() => {
  const puvodniFetch = window.fetch;
  const ADRESA_PREHRAVANI = /^https:\/\/web\.kick\.com\/api\/v1\/stream\/[^/?#]+\/playback(?:[?#]|$)/;

  // Obsah podepsaného tokenu v adrese streamu (?token=…), nebo null.
  function obsahTokenu(adresa) {
    try {
      const token = new URL(adresa).searchParams.get('token');
      const cast = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(atob(cast + '==='.slice((cast.length + 3) % 4)));
    } catch {
      return null;
    }
  }

  // Identifikátor kanálu ve službě Amazon IVS, nebo null, když ho nejde zjistit.
  function idKanalu(adresa) {
    const arn = obsahTokenu(adresa)?.['aws:channel-arn'];
    if (typeof arn === 'string') return arn.split('/').pop();
    try {
      return new URL(adresa).pathname.match(/channel\.([A-Za-z0-9]+)\.m3u8$/)?.[1] ?? null;
    } catch {
      return null;
    }
  }

  const jeBezReklam = (adresa) => obsahTokenu(adresa)?.['aws:ads-opt-out'] === true;

  // "/haiset" nebo "/haiset/videos" → "haiset"
  function kanalZCesty(cesta) {
    const prvni = String(cesta || '').split('/').filter(Boolean)[0];
    return prvni && /^[A-Za-z0-9_-]+$/.test(prvni) ? prvni : null;
  }

  async function adresaBezReklam(kanal) {
    const odpoved = await puvodniFetch(`https://kick.com/api/v2/channels/${kanal}/playback-url`, {
      credentials: 'include'
    });
    if (!odpoved.ok) return null;
    const adresa = (await odpoved.json())?.data;
    return typeof adresa === 'string' && jeBezReklam(adresa) ? adresa : null;
  }

  // Najde v odpovědi objekt { live, vod } s adresami streamu.
  function najdiAdresy(json) {
    for (const o of [json, json?.data]) {
      if (o?.playback_url && typeof o.playback_url.live === 'string') return o.playback_url;
    }
    return null;
  }

  async function upravOdpoved(odpoved, telo) {
    if (!odpoved.ok) return odpoved;
    let json;
    try {
      json = await odpoved.clone().json();
    } catch {
      return odpoved;
    }
    const adresy = najdiAdresy(json);
    if (!adresy || jeBezReklam(adresy.live)) return odpoved;

    // Kanál vezme z požadavku přehrávače, jinak z adresy stránky.
    let cestaPrehravace = null;
    try {
      cestaPrehravace = JSON.parse(telo)?.video_session?.url_path;
    } catch {
      // tělo není JSON
    }
    const kanal = kanalZCesty(cestaPrehravace) || kanalZCesty(location.pathname);
    if (!kanal) return odpoved;

    const nahradni = await adresaBezReklam(kanal);
    if (!nahradni) return odpoved;

    const puvodniKanal = idKanalu(adresy.live);
    if (puvodniKanal && puvodniKanal !== idKanalu(nahradni)) {
      console.info(`[suAdBlockerMore] Kick: adresa bez reklam patří jinému kanálu, ponechávám původní („${kanal}“).`);
      return odpoved;
    }

    adresy.live = nahradni;
    console.info(`[suAdBlockerMore] Kick: stream „${kanal}“ se načte bez reklam.`);
    const hlavicky = new Headers(odpoved.headers);
    hlavicky.delete('content-length');
    hlavicky.delete('content-encoding');
    return new Response(JSON.stringify(json), {
      status: odpoved.status,
      statusText: odpoved.statusText,
      headers: hlavicky
    });
  }

  function fetchBezReklam(vstup, nastaveni) {
    const vysledek = puvodniFetch.call(this, vstup, nastaveni);
    try {
      const url = typeof vstup === 'string' ? vstup : vstup instanceof URL ? vstup.href : vstup?.url;
      const metoda = String(nastaveni?.method || (vstup instanceof Request ? vstup.method : 'GET')).toUpperCase();
      if (!url || metoda !== 'POST' || !ADRESA_PREHRAVANI.test(url)) return vysledek;
      const telo = typeof nastaveni?.body === 'string' ? nastaveni.body : null;
      return vysledek.then((odpoved) =>
        upravOdpoved(odpoved, telo).catch((chyba) => {
          console.warn('[suAdBlockerMore] Kick: úprava odpovědi selhala', chyba);
          return odpoved;
        })
      );
    } catch (chyba) {
      console.warn('[suAdBlockerMore] Kick: úprava požadavku selhala', chyba);
      return vysledek;
    }
  }

  // Ať se upravený fetch navenek tváří jako původní.
  fetchBezReklam.toString = () => puvodniFetch.toString();
  window.fetch = fetchBezReklam;
})();
