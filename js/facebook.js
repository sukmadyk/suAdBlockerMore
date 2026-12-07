// suAdBlockerMore – reklamy na Facebooku (pojistka k facebook.css).
//
// facebook.css skrývá reklamy podle atributu "attributionsrc" na jejich odkazech.
// Kdyby ho Facebook přestal používat, tento skript skryje příspěvky ve zdi,
// které mají štítek „Sponzorováno“. Facebook do štítku vkládá neviditelné znaky
// (např. mezeru nulové šířky), proto se před porovnáním odstraní.
(() => {
  const STITKY = new Set(['Sponzorováno', 'Sponzorované', 'Sponsored']);
  const NEVIDITELNE = /[\s\u200b-\u200d\u2060\ufeff]/g;
  const OZNACENI = 'data-suadblockermore-skryto';

  function jeSponzorovany(prispevek) {
    for (const el of prispevek.querySelectorAll('span, a')) {
      // Štítek je krátký prvek s nejvýš pár vnořenými prvky.
      if (el.childElementCount > 3) continue;
      if (STITKY.has(el.textContent.replace(NEVIDITELNE, ''))) return true;
    }
    return false;
  }

  function zkontrolujZed() {
    naplanovano = false;
    for (const prispevek of document.querySelectorAll(`div[aria-posinset]:not([${OZNACENI}])`)) {
      if (jeSponzorovany(prispevek)) {
        prispevek.setAttribute(OZNACENI, '');
        prispevek.style.setProperty('display', 'none', 'important');
      }
    }
  }

  // Facebook načítá příspěvky průběžně; kontrola se spouští nejvýš dvakrát za sekundu.
  let naplanovano = false;
  new MutationObserver(() => {
    if (!naplanovano) {
      naplanovano = true;
      setTimeout(zkontrolujZed, 500);
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
