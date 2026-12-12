# C-SEO-AUDIT · Coada permanentă de execuție

Decizie 12 decembrie 2026. Această coadă înlocuiește ordinea veche în zonele de suprapunere; analizele și artefactele deja livrate rămân surse. Alocare 70% programatic, 15% SEO și conversie, 15% internațional. O singură implementare activă; când apare un blocaj continuă cu un pas independent. Programul orar verifică starea, reutilizează probele, lucrează pasul următor și respectă aprobările de publicare. Nu pornește o modificare care se suprapune cu alta. Nu amână implementarea până la rapoartele 7/14/28 zile. Păstrează FR, NL, BE, DE, IT, ES și PT; EN internațional rămâne. Nu porni Identify Agent, nu cheltui credite și nu publica informații fără drepturi.

„Is this a Le Creuset?” este rezervat proprietarului: fără implementare, preview, rută sau publicare în această coadă. Doufeu comparație este o sarcină diferită și nu înlocuiește această limită.

**Bază verificată:** [PR #153](https://github.com/antibes-apart/vintage/pull/153) integrat la `cf3850db36d6fd058278a7d4d417fcd3471978b3`; [Pages](https://github.com/antibes-apart/vintage/actions/runs/49024634997) încă rula la reconcilierea inițială. 22 teste țintite locale; ambele joburi PR au trecut. Nicio rută nouă. [PR #150](https://github.com/antibes-apart/vintage/pull/150) are toate patru categoriile indexate individual pe 12 dec.; 384 de rute descoperite în sitemap nu înseamnă 384 indexate. Sitemapul principal rămânea „Couldn't fetch”, deși inspecția live a reușit în verificarea anterioară.

| Pas | Stare | Livrabil | Acceptare | Următoarea acțiune |
|---|---|---|---|---|
| 1 | Live verificat #153 | Comparația Model 16 pe colecția EN, cu două fișe | 16 rămâne model; 31 cm fără axă presupusă; două linkuri corecte | Verifică live PR #153; nu reimplementa |
| 2 | Live verificat #153 | Linkuri de pe ambele fișe FR către ghidul 24 | Ambele destinații canonice funcționează, ghidul are linkuri înapoi | Verifică live PR #153 |
| 3 | Integrat în generator; CI necesar | Contract comun pentru producător, marcaj, măsuri și surse | Al doilea producător trece prin aceleași reguli; necunoscut nu devine afirmație | Adaptează rendererul existent; folosește fixture-ul 16/24/25 |
| 4 | Paritate exactă, reverificată la integrare | Matrice de paritate cu 7 fișe | 16 ≠ cm; 24 păstrează intervalul și poziția; 25 păstrează lungimea cu anse și rutele | Integrează partea comună în renderer după review; păstrează paritatea |
| 5 | Preview livrat; CI mobil verde pentru #153 | Preview HTML și două verificări mobile | 390 × 844; două acțiuni înainte de al treilea ecran; stock anchors valide | Atașează dovada de release; repetă doar pentru codul nou |
| 6 | Parțial; raportul live necesită reconectare | Jurnal live pentru sitemap.xml și diferența față de raportul Sitemaps | Separă fetch live de procesarea sitemapului; nu resubmite fără motiv | Reutilizează verificarea din 13 dec. 09:00 Paris |
| 7 | Parțial; reconectare necesară pentru restul inspecțiilor | Registru exact pentru 17 URL-uri din sitemap | Verdict, ultima accesare și canonical Google sau motiv lipsă | Verifică descoperirea pentru Le Cellier EN și Model 16 FR, apoi celelalte 15 |
| 8 | Normalizare ghiduri în PR; restul separat | Inventar linkuri spre aliasuri și redirecturi | Țintele interne sunt canonice; aliasurile istorice funcționează, fără lanț nou | Prioritizează aliasurile care afectează descoperirea |
| 9 | Pilot măsurat pe fișiere; browser de verificat | Pilot thumbnails responsive pentru carduri | Comparație la același viewport/rețea: bytes, dimensiuni și vizibilitate; fără pierdere de detaliu | Măsoară înainte, apoi migrează în șablonul comun |
| 10 | Live verificat #153 | Două acțiuni timpurii în ambele Dating Guides | Comparație utilă și stoc accesibile; H1 și dovezile rămân | Verifică live #153 |
| 11 | Live verificat; selecție conservatoare | Filtru conservator pentru cocote Le Creuset documentate | Nu afișează Cousances ca Le Creuset; fără stoc afișează fallback | Verifică live; extinde numai cu atribuire verificată |
| 12 | Live verificat #153 | Indexurile FR/EN și colecțiile Le Creuset trimit spre arhivă | Legături crawlable și etichetare arhivă clară | Verifică live #153 fără redesign |
| 13 | Parțial; probă locală, fără schimbare live | Atribuire ghid/arhivă separată de formularul confirmat | Fără date personale sau dubluri; numitor sesiuni; WhatsApp nu este cerere | Definește schema privată și testează evenimente simulate înainte de producție |
| 14 | Parțial; matrice existentă | Inventar ordonat pe cerere, dovezi, intenție și valoare | Reutilizează Search Console, drepturi, arhivă, stoc și DataForSEO istoric | Reevaluează doar candidații afectați de dovezi noi |
| 15 | În coadă; referințe 16/24 existente | Familie Cousances marcaje și dimensiuni | Cel puțin două grupuri reutilizează contractul; un URL separat numai dacă are altă intenție | După #3–4, începe pe proprietarii existenți |
| 16 | Parțial; 25 live și matrice 29 privată | Familie reutilizabilă Le Creuset cu marcaje și măsuri | Separă marcajele de diametru și lungime; păstrează 25; fără duplicare 29 | Testează paritatea 25 și alege grupurile distincte |
| 17 | Parțial; pagini și ghid NL existente | Comparație Doufeu din mai multe exemplare | Vas, capac, producător și marcaj distincte; fără afirmații de compatibilitate | Reutilizează paginile Doufeu existente înainte de URL nou |
| 18 | Parțial; exemplarele și ghidul 25 există | Comparație La Mama / Coquelle | Formă, anse și marcaje din surse; nu dublează ghidul 25 | Verifică întrebarea distinctă și introdu contrastul în șablon |
| 19 | Parțial; #152 live, plus ghiduri existente | Configurații vs. piese fondue, din aceleași date | Separă configurația de cumpărarea pieselor de schimb; fără a garanta completitudinea | Extinde doar cu variante care schimbă decizia |
| 20 | Parțial; ghiduri și exemple existente | Grupuri cupru / șampanie după dovezi și cerere | Distinge maker, comerciant și casă; fără URL duplicat | Alege primul grup cu diferențe fotografiate și intenție clară |
| 21 | Parțial; NL pilot și ghiduri DE/IT/ES/PT existente | Evaluare pe piață, limbă și pagină exactă | NL/BE separat; cerere și potrivire comercială, nu deduceri din limba țării | Reutilizează filtrele GSC și verifică rutele pe piețe |
| 22 | În coadă | Familii candidate pentru localizare | Dovezi de cerere și potrivire la stoc/livrare, nu doar trafic | Selectează doar după #21 și rezultate măsurabile |
| 23 | În coadă | Versiuni localizate din date și șabloane comune | Valoare locală, nu copie tradusă; fără pagini de țară duplicate | Începe cu cohorta cu semnal verificat |
| 24 | Regulă activă; test per cohortă | Raport canonical, hreflang, linkuri și ofertă locală | Reciprocitate unde există contraparte, stoc și informații corecte de livrare | Verifică înainte și după fiecare lansare locală |
| 25 | În curs; verificări existente de reutilizat | Checkpointuri 7/14/28 zile de la data live confirmată | Date finalizate și grupuri distincte; semnale timpurii nu înseamnă efect | Adaugă cohorta #153 după publicarea verificată; nu dubla verificarea din 21 dec. |
| 26 | Parțial; GSC disponibil recent | Indexare, impresii, clicuri, CTR și semnale comerciale | Separă descoperire, indexare, vizite produse și cereri confirmate | Folosește baza 165/≈6.130; nu o atribui #153 |
| 27 | Continuu | Reordonarea cozii după rezultate | O schimbare justificată de date, cost, dovezi sau stoc | Aplică la fiecare checkpoint; implementează independent între ele |

## Pasul 3 · pornit

Contractul de test din `tests/fixtures/c-seo-audit/measurement-contract.cjs` validează referința, suprafața, axa, intervalul și sursa. Testele folosesc cele trei manifesturi existente: 7 fișe, 3 grupuri, 2 producători, 4 teste trecute local. Măsura de 31 cm rămâne necomparabilă dacă axa este necunoscută; 24 măsurat pe gură nu se compară cu lungimea de 25 măsurată cu anse. Am verificat forma referințelor la surse, nu bytes-ii imaginilor. Contractul este izolat; rendererul și publicarea nu au fost modificate. Urmează integrarea lui în rendererul existent și testul de paritate cu rutele publice.

### Checkpoint 22:00 Paris · adaptor 16 / 24 / 25

În draftul #154, adaptorul `tests/fixtures/c-seo-audit/measurement-adapter.cjs` citește direct cele trei manifeste existente și păstrează cele trei URL-uri canonice. 8/8 teste locale: 7 fișe, 2 producători, respingerea duplicatelor, a dovezilor mutate între exemplare și a schimbării URL-ului. 31 cm rămâne afișabil ca observație de listare, dar nu intră în comparația numerică. Măsurarea peste gura vasului și lungimea cu anse sunt serii distincte. Fără schimbări de renderer, sitemap sau producție. Următorul pas: leagă adaptorul de interfața rendererului existent doar în preview și compară HTML-ul și legăturile cu baza.

### Checkpoint de paritate · 12 decembrie

`node tests/fixtures/c-seo-audit/preview-parity.cjs --disposable-site /path/to/isolated-copy` proiectează înapoi intrările validate 16/24/25 în formatele generatoarelor existente, exclusiv într-o copie de test. Două builduri cu `build.js` și `build-guides.js` au dat HTML identic octet cu octet pentru colecția EN Cousances, ghidul FR 24 și ghidul EN 25; sitemapul principal a fost identic. Generatoarele au fost fixate la bloburile din main după #153, pe copia de date disponibilă; generatorul arhivei nu a rulat. Nu este o integrare permanentă în generator și nu s-a publicat nimic din #154. Pasul 3 continuă cu integrarea minimă a contractului fără un generator paralel; între timp merg înainte verificările independente #6–7.

### Checkpoint următoarele cinci lucrări · 12 decembrie

- **#3–5:** cele trei generatoare existente folosesc aceleași date validate, cu revenire explicită la intrările vechi dacă este necesar. Pe copia de lucru, 260 fișiere HTML + sitemapul principal identice în modurile vechi și revizuit, înainte de schimbarea direcționată a linkurilor. 24 teste locale trecute după ambele schimbări. Nu există URL nou și fotografiile nu s-au modificat. Teste GitHub înainte de publicare.
- **#6–7:** sitemapurile publice au 246 și 384 intrări. Ultimul raport Google cunoscut arăta «Couldn't fetch» pentru principal; inspecția live mai veche îl putuse prelua. Sesiunea Google este deconectată la noua verificare. Nu s-au resubmis sitemaps și nu s-a solicitat indexare. Redirectul vechi al fișei FR Model 16 a fost observat ducând la URL-ul permanent; ghidul Le Cellier EN rămâne neconfirmat până la noua inspecție. Continuă cu cele 15 URL-uri rămase când există acces.
- **#8:** normalizare doar în ghidurile FR/EN, inclusiv linkurile către hub și breadcrumb JSON-LD. Păstrează aliasurile fizice și redirecturile. Nu schimba breadcrumbs comerciale în același lot.
- **#9:** 72 coperți din copia de test, 15,49 MB inițial; encodare WebP: 1,66 MB la 480w și 3,99 MB la 768w. Diferențe de bytes, nu LCP/CLS sau trafic. Pilotul va folosi derivate în subdirector thumbs și JPEG fallback. Nu porni al doilea PR de implementare până la închiderea #154.
- **#153:** [publicat](https://github.com/antibes-apart/vintage/actions/runs/49024634997) și verificat pe 12 pagini, canonic corect și legăturile noi vizibile. Sitemapuri 246/384. Nicio pagină de identificare nouă.
