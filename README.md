# suAdBlockerMore

Jednoduchý blokovač reklam pro Google Chrome (Manifest V3).

## Co dělá

1. **Blokuje reklamní servery.** Pravidla v `rules.json` zakážou stahování čehokoli
   z reklamních domén (skripty, obrázky, rámečky…), včetně českých reklamních systémů
   (Seznam/Sklik, R2B2, Performax a další). Samotnou stránku, kterou otevřeš, nikdy neblokují.
2. **Skrývá reklamní prvky.** `skryt.css` se vkládá do stránek a schová
   reklamní bloky a prázdná místa po nich.
3. **Obchází reklamy ve streamech na Twitchi a Kicku.** Viz sekce [Twitch](#twitch)
   a [Kick](#kick) níže.
4. **Skrývá reklamy na Facebooku** – sponzorované příspěvky ve zdi a blok
   „Sponzorováno“ v pravém sloupci. Viz sekce [Facebook](#facebook).
5. **Dá se vypnout na konkrétním webu.** Kliknutím na ikonu pluginu v liště
   vypneš (nebo znovu zapneš) blokování na webu, který máš otevřený.

## Soubory

| Soubor          | K čemu je                                                        |
|-----------------|------------------------------------------------------------------|
| `manifest.json` | popis rozšíření pro Chrome (název, verze, oprávnění)             |
| `rules.json`    | pravidla blokování síťových požadavků                            |
| `skryt.css`     | CSS selektory prvků, které se mají skrýt                         |
| `twitch.js`     | obcházení reklam ve streamech na twitch.tv                       |
| `kick.js`       | obcházení reklam ve streamech na kick.com                        |
| `facebook.css`, `facebook.js` | skrývání reklam na facebook.com                    |
| `nastaveni.js`  | logika vypínání na webech (výjimky v blokování a vkládání skriptů) |
| `background.js` | po instalaci a startu Chrome obnoví nastavení                    |
| `popup.html`, `popup.js` | okno, které se otevře po kliknutí na ikonu pluginu      |
| `icons/`        | ikona pluginu (16, 32, 48 a 128 px)                              |

## Instalace do Chrome

1. Otevři v Chrome adresu `chrome://extensions`.
2. Vpravo nahoře zapni **Režim pro vývojáře**.
3. Klikni na **Načíst rozbalené** a vyber tuto složku (`mujadblock`).
4. Rozšíření se objeví v seznamu a hned funguje.
5. Klikni v liště Chrome na ikonu dílku skládačky a u suAdBlockerMore na **připínáček**,
   aby byla ikona pluginu vidět pořád.

Chrome při instalaci upozorní, že rozšíření může „číst a měnit data na všech webech“.
To je kvůli `skryt.css`, které se vkládá do stránek, a kvůli zjištění adresy
otevřeného webu v okně pluginu.

**Po každé změně souborů** klikni u rozšíření v `chrome://extensions` na ikonu
obnovení (kruhová šipka) a stránku načti znovu.

## Vypnutí na konkrétním webu

1. Na webu, kde blokování vadí (např. se rozbije videopřehrávač), klikni na ikonu pluginu.
2. Klikni na **Vypnout na tomto webu**. Stránka se znovu načte bez blokování.
3. Stejným tlačítkem (**Zapnout na tomto webu**) blokování zase zapneš.

Vypnutí platí pro celý web včetně subdomén: vypnutí na `www.idnes.cz` platí
i pro `zpravy.idnes.cz`. Seznam vypnutých webů si Chrome pamatuje i po restartu.

## Twitch

Twitch vkládá reklamy přímo do videa streamu, takže je nejde zablokovat podle domény.
Reklamu ale dostává jen běžný přehrávač na twitch.tv (typ přehrávače `site`).
Přehrávač pro vyskakovací okno (`popout`) dostává stejný stream v plné kvalitě bez ní.

`twitch.js` proto běží přímo ve stránce twitch.tv a v žádosti o stream
(operace `PlaybackAccessToken`) zamění typ přehrávače `site` za `popout`.
V konzoli (`F12` → **Console**) se pak objeví zpráva
`[suAdBlockerMore] Twitch: stream „…“ se načte bez reklam`.

**Ověřeno 7. 12. 2026:**
- Na třech živých kanálech dostal přehrávač `site` na začátku 30s reklamu na dvou z nich,
  přehrávač `popout` ani jednou.
- Na twitch.tv přehrávač se záměnou normálně hraje (živě, 1080p).

**Omezení:**
- Ověřená je reklama na začátku streamu. Jestli Twitch nepošle reklamu
  i do `popout` streamu uprostřed vysílání, zatím ověřené není.
- Twitch to může kdykoli změnit. Pak se reklamy vrátí a skript bude potřeba upravit.
- Nefunguje to v přehrávači Twitche vloženém na jiných webech.
- Kdyby Twitch kvůli tomu nefungoval, vypni plugin na twitch.tv tlačítkem v okně pluginu.

## Kick

Kick vkládá reklamy přímo do videa (služba AWS MediaTailor). Přehrávač si stream žádá
dvěma způsoby:

- nová cesta `POST web.kick.com/api/v1/stream/{id}/playback` vrací adresu streamu **s reklamami**,
- stará cesta `GET kick.com/api/v2/channels/{kanál}/playback-url` vrací adresu **bez reklam**
  (v podepsaném tokenu je `"aws:ads-opt-out": true`).

`kick.js` běží přímo ve stránce kick.com. Když stránka dostane z nové cesty adresu
s reklamami, nahradí ji adresou bez reklam ze staré cesty. Udělá to jen tehdy,
když obě adresy patří stejnému kanálu. V konzoli se pak objeví zpráva
`[suAdBlockerMore] Kick: stream „…“ se načte bez reklam`.

Reklamy, které Kick pouští přes Google IMA (samostatné video před streamem),
blokují už pravidla v `rules.json` (doména `doubleclick.net`).

**Ověřeno 7. 12. 2026:**
- Stará cesta vrací adresu s příznakem `aws:ads-opt-out: true`.
- Na kick.com skript adresu s reklamou vymění za skutečnou adresu bez reklam
  od Kicku pro stejný kanál. Stream dál hraje a ostatní funkce Kicku fungují.
  Odpověď s reklamou byla při testu podstrčená (simulovaná).

**Omezení:**
- Tvůj účet v době testu novou cestu vůbec nepoužíval a stream dostával rovnou bez reklam.
  Skutečnou odpověď s reklamou se proto zatím nepodařilo zachytit; skript
  počítá s tvarem, který je vidět v kódu Kicku (`playback_url.live`).
- Kick to může kdykoli změnit (např. zrušit starou cestu). Pak se reklamy vrátí.
- Kdyby Kick kvůli tomu nefungoval, vypni plugin na kick.com tlačítkem v okně pluginu.

## Facebook

Facebook posílá reklamy ze stejného serveru jako běžné příspěvky, takže je nejde
zablokovat podle domény. Plugin je proto na stránce skrývá:

- `facebook.css`: odkazy reklam mají atribut `attributionsrc` (měření konverzí reklam),
  který běžné příspěvky nemají. Skryje se blok „Sponzorováno“ v pravém sloupci
  a každý příspěvek ve zdi, který takový odkaz obsahuje. Facebook hodnoty atributů
  přehazuje, aby zmátl blokovače, samotný název atributu ale zůstává.
- `facebook.js` (pojistka): skryje příspěvek ve zdi se štítkem „Sponzorováno“,
  „Sponzorované“ nebo „Sponsored“. Neviditelné znaky, které Facebook do štítku
  vkládá, před porovnáním odstraní. Věta, která slovo jen obsahuje, se neskryje.

**Ověřeno 7. 12. 2026:**
- Blok „Sponzorováno“ v pravém sloupci (2 reklamy) se skryje.
- Z 20 běžných příspěvků ve zdi se omylem neskryl žádný.
- Na zkušebních příspěvcích obě pravidla správně skryla reklamu a ponechala běžný obsah.

**Omezení:**
- Ve zdi tvého účtu v době testu žádná reklama nebyla, skutečný sponzorovaný příspěvek
  ve zdi proto ověřený není.
- Reklamy v Reels, ve videích a na Marketplace plugin zatím neřeší.
- Facebook mění stránku často. Kdyby reklamy znovu prošly, bude potřeba pravidla upravit.

## Jak ověřit, že to funguje

- Otevři zpravodajský web s reklamami a porovnej ho s blokováním zapnutým a vypnutým.
- Stiskni `F12` → záložka **Network**: zablokované požadavky jsou červeně
  se stavem `(blocked:other)`.
- Pokud rozšíření nejde načíst, Chrome u něj ukáže tlačítko **Chyby** s popisem.

## Přidání další reklamní domény

V `rules.json` jsou dvě pravidla:

- **Pravidlo 1** blokuje domény vždy.
- **Pravidlo 2** (`"domainType": "thirdParty"`) blokuje domény jen na cizích webech.
  Například `imedia.cz` se zablokuje na `idnes.cz`, ale ne na webu `imedia.cz` samotném.

Doménu připiš do seznamu `requestDomains` u vhodného pravidla:

```json
"requestDomains": [
  "doubleclick.net",
  "nova-reklamni-domena.cz"
]
```

Subdomény se blokují automaticky (`doubleclick.net` blokuje i `ad.doubleclick.net`).

České domény pocházejí z filtru
[EasyList Czech and Slovak](https://github.com/tomasko126/easylistczechandslovak)
(poslední změna seznamu: 23. 1. 2025). Převzal jsem jen domény reklamních systémů;
pravidla vázaná na konkrétní e-shopy nebo cesty v adrese nejsou zahrnutá.

## Přidání skrývaného prvku

1. Na stránce klikni na reklamu pravým tlačítkem → **Prozkoumat**.
2. Najdi `id` nebo `class` reklamního bloku.
3. Přidej selektor do `skryt.css`, např. `.reklama-sidebar,` nebo `#reklama-top,`.

Selektory volíme opatrně: příliš obecný selektor (např. `[class*="ad"]`)
by skryl i běžný obsah.

## Limity Chrome

- Statická pravidla (`rules.json`): garantovaně 30 000 pravidel.
- Pravidla s regulárními výrazy: max. 1 000.
- Jedno pravidlo může mít v `requestDomains` libovolně mnoho domén.

## Známá omezení

- Reklamy ve videích (YouTube apod.) touto metodou blokovat nejde spolehlivě.
- Vypnutý web jde znovu zapnout jen tak, že ho otevřeš a použiješ tlačítko v okně pluginu.
