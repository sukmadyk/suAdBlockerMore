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
  const originalFetch = window.fetch;
  const PLAYBACK_URL_PATTERN = /^https:\/\/web\.kick\.com\/api\/v1\/stream\/[^/?#]+\/playback(?:[?#]|$)/;

  // Obsah podepsaného tokenu v adrese streamu (?token=…), nebo null.
  function tokenPayload(streamUrl) {
    try {
      const token = new URL(streamUrl).searchParams.get('token');
      const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      return JSON.parse(atob(part + '==='.slice((part.length + 3) % 4)));
    } catch {
      return null;
    }
  }

  // Identifikátor kanálu ve službě Amazon IVS, nebo null, když ho nejde zjistit.
  function channelId(streamUrl) {
    const arn = tokenPayload(streamUrl)?.['aws:channel-arn'];
    if (typeof arn === 'string') return arn.split('/').pop();
    try {
      return new URL(streamUrl).pathname.match(/channel\.([A-Za-z0-9]+)\.m3u8$/)?.[1] ?? null;
    } catch {
      return null;
    }
  }

  const isAdFree = (streamUrl) => tokenPayload(streamUrl)?.['aws:ads-opt-out'] === true;

  // "/haiset" nebo "/haiset/videos" → "haiset"
  function channelFromPath(path) {
    const first = String(path || '').split('/').filter(Boolean)[0];
    return first && /^[A-Za-z0-9_-]+$/.test(first) ? first : null;
  }

  async function fetchAdFreeUrl(channel) {
    const response = await originalFetch(`https://kick.com/api/v2/channels/${channel}/playback-url`, {
      credentials: 'include'
    });
    if (!response.ok) return null;
    const streamUrl = (await response.json())?.data;
    return typeof streamUrl === 'string' && isAdFree(streamUrl) ? streamUrl : null;
  }

  // Najde v odpovědi objekt { live, vod } s adresami streamu.
  function findPlaybackUrls(json) {
    for (const candidate of [json, json?.data]) {
      if (candidate?.playback_url && typeof candidate.playback_url.live === 'string') return candidate.playback_url;
    }
    return null;
  }

  async function rewriteResponse(response, requestBody) {
    if (!response.ok) return response;
    let json;
    try {
      json = await response.clone().json();
    } catch {
      return response;
    }
    const playbackUrls = findPlaybackUrls(json);
    if (!playbackUrls || isAdFree(playbackUrls.live)) return response;

    // Kanál vezme z požadavku přehrávače, jinak z adresy stránky.
    let playerPath = null;
    try {
      playerPath = JSON.parse(requestBody)?.video_session?.url_path;
    } catch {
      // tělo není JSON
    }
    const channel = channelFromPath(playerPath) || channelFromPath(location.pathname);
    if (!channel) return response;

    const adFreeUrl = await fetchAdFreeUrl(channel);
    if (!adFreeUrl) return response;

    const originalChannelId = channelId(playbackUrls.live);
    if (originalChannelId && originalChannelId !== channelId(adFreeUrl)) {
      console.info(`[suAdBlockerMore] Kick: adresa bez reklam patří jinému kanálu, ponechávám původní („${channel}“).`);
      return response;
    }

    playbackUrls.live = adFreeUrl;
    console.info(`[suAdBlockerMore] Kick: stream „${channel}“ se načte bez reklam.`);
    const headers = new Headers(response.headers);
    headers.delete('content-length');
    headers.delete('content-encoding');
    return new Response(JSON.stringify(json), {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  }

  function fetchWithoutAds(input, init) {
    const result = originalFetch.call(this, input, init);
    try {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input?.url;
      const method = String(init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
      if (!url || method !== 'POST' || !PLAYBACK_URL_PATTERN.test(url)) return result;
      const requestBody = typeof init?.body === 'string' ? init.body : null;
      return result.then((response) =>
        rewriteResponse(response, requestBody).catch((error) => {
          console.warn('[suAdBlockerMore] Kick: úprava odpovědi selhala', error);
          return response;
        })
      );
    } catch (error) {
      console.warn('[suAdBlockerMore] Kick: úprava požadavku selhala', error);
      return result;
    }
  }

  // Ať se upravený fetch navenek tváří jako původní.
  fetchWithoutAds.toString = () => originalFetch.toString();
  window.fetch = fetchWithoutAds;
})();
