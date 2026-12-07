// suAdBlockerMore – reklamy na Facebooku (pojistka k facebook.css).
//
// facebook.css skrývá reklamy podle atributu "attributionsrc" na jejich odkazech.
// Kdyby ho Facebook přestal používat, tento skript skryje příspěvky ve zdi,
// které mají štítek „Sponzorováno“. Facebook do štítku vkládá neviditelné znaky
// (např. mezeru nulové šířky), proto se před porovnáním odstraní.
(() => {
  const SPONSORED_LABELS = new Set(['Sponzorováno', 'Sponzorované', 'Sponsored']);
  const INVISIBLE_CHARS = /[\s\u200b-\u200d\u2060\ufeff]/g;
  const HIDDEN_MARKER = 'data-suadblockermore-hidden';

  function isSponsored(post) {
    for (const element of post.querySelectorAll('span, a')) {
      // Štítek je krátký prvek s nejvýš pár vnořenými prvky.
      if (element.childElementCount > 3) continue;
      if (SPONSORED_LABELS.has(element.textContent.replace(INVISIBLE_CHARS, ''))) return true;
    }
    return false;
  }

  function scanFeed() {
    scanScheduled = false;
    for (const post of document.querySelectorAll(`div[aria-posinset]:not([${HIDDEN_MARKER}])`)) {
      if (isSponsored(post)) {
        post.setAttribute(HIDDEN_MARKER, '');
        post.style.setProperty('display', 'none', 'important');
      }
    }
  }

  // Facebook načítá příspěvky průběžně; kontrola se spouští nejvýš dvakrát za sekundu.
  let scanScheduled = false;
  new MutationObserver(() => {
    if (!scanScheduled) {
      scanScheduled = true;
      setTimeout(scanFeed, 500);
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
