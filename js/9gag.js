// suAdBlockerMore – reklamy na 9gag.com.
//
// 9gag načítá reklamy přes Google Ad Manager a systém Ascendeum (prefix "asc-")
// a zablokované reklamy se snaží znovu vložit přes vlastní servery (html-load.cc a další).
// Servery blokuje rules.json, tento skript skrývá místa, kde reklamy jsou.
//
// CSS, které do stránky vkládá Chrome za plugin, na 9gag po začátku načítání přestane platit.
// Obyčejný <style> ve stránce ale funguje dál, proto ho skript vloží sám a hlídá,
// aby ve stránce zůstal. Běží v izolovaném prostředí pluginu, takže mu nevadí,
// že 9gag přepisuje funkce stránky (appendChild, fetch…).
(() => {
  const STYLE_ID = 'suadblockermore-9gag';
  const AD_SELECTORS = [
    // Reklamní bloky v pravém sloupci a ve zdi
    'section.block-ad',
    '.inline-ad-container',
    '.asc-slot-container',
    'iframe[id^="google_ads_iframe"]',
    // Celoobrazovková reklama přes celou stránku
    '#asc-custom-interstitial-container',
    // Video reklama Viously ve zdi
    '.viously'
  ];
  const CSS = `
${AD_SELECTORS.join(',\n')} {
  display: none !important;
}
/* Celoobrazovková reklama zamyká posouvání stránky, tady se zase odemkne. */
body:has(#asc-custom-interstitial-container) {
  overflow: auto !important;
}`;

  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = CSS;

  function ensureStyle() {
    if (style.isConnected) return;
    (document.head || document.documentElement)?.appendChild(style);
  }

  ensureStyle();
  // Když styl ze stránky zmizí (stránka ho odstraní nebo přestaví hlavičku), vloží se znovu.
  new MutationObserver(ensureStyle).observe(document, { childList: true, subtree: true });
})();
