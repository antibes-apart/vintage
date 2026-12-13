# C-SEO-AUDIT · Coada permanentă de execuție

Decizie 12 decembrie 2026. Această coadă înlocuiește ordinea veche în zonele de suprapunere; analizele și artefactele deja livrate rămân surse. Alocare 70% programatic, 15% SEO și conversie, 15% internațional. O singură implementare activă; când apare un blocaj continuă cu un pas independent. Programul orar verifică starea, reutilizează probele, lucrează pasul următor și respectă aprobările de publicare. Nu pornește o modificare care se suprapune cu alta. Nu amână implementarea până la rapoartele 7/14/28 zile. Păstrează FR, NL, BE, DE, IT, ES și PT; EN internațional rămâne. Nu porni Identify Agent, nu cheltui credite și nu publica informații fără drepturi.

„Is this a Le Creuset?” este rezervat proprietarului: fără implementare, preview, rută sau publicare în această coadă. Doufeu comparație este o sarcină diferită și nu înlocuiește această limită.

**Bază verificată:** [PR #153](https://github.com/antibes-apart/vintage/pull/153) integrat la `cf3850db36d6fd058278a7d4d417fcd3471978b3`; [Pages](https://github.com/antibes-apart/vintage/actions/runs/49024634997) încă rula la reconcilierea inițială. 22 teste țintite locale; ambele joburi PR au trecut. Nicio rută nouă. [PR #150](https://github.com/antibes-apart/vintage/pull/150) are toate patru categoriile indexate individual pe 12 dec.; 384 de rute descoperite în sitemap nu înseamnă 384 indexate. Sitemapul principal rămânea „Couldn't fetch”, deși inspecția live a reușit în verificarea anterioară.

| Pas | Stare | Livrabil | Acceptare | Următoarea acțiune |
|---|---|---|---|---|
| 1 | Live verificat #153 | Comparația Model 16 pe colecția EN, cu două fișe | 16 rămâne model; 31 cm fără axă presupusă; două linkuri corecte | Verifică live PR #153; nu reimplementa |
| 2 | Live verificat #153 | Linkuri de pe ambele fișe FR către ghidul 24 | Ambele destinații canonice funcționează, ghidul are linkuri înapoi | Verifică live PR #153 |
| 3 | Live verificat #154 | Contract comun pentru producător, referință, măsuri și surse | Marcajele nu devin măsurători; axa necunoscută nu intră în comparație | Reutilizat de 16/24/25 |
| 4 | Live verificat #154 | Paritate: 7 fișe, 3 grupuri, 2 producători | Axa celor 31 cm rămâne neprecizată în listingul EN; 24 la deschidere, 25 între anse | Nu reimplementa adaptorul |
| 5 | Verificat #153/#154 | Preview și teste mobile | Rutele și ancorele de stoc funcționează | Retestează doar paginile schimbate |
| 6 | Diagnostic live efectuat; procesarea sitemapului rămâne neconfirmată | Pe 12 dec.: Google Live Test preia sitemap.xml, dar raportul Sitemaps arată „Couldn't fetch”; arhiva: Success, 384 descoperite | Separă preluarea live de procesarea sitemapului și indexare | Reverificare 13 dec. la 09:00 Paris; fără mutarea URL-urilor sau resubmisie automată |
| 7 | 17/17 verificate: 14 indexate, 2 necunoscute, 1 accesată dar neindexată | Inspectate individual pe 12 dec.; necunoscute: Le Cellier EN și Model 16 FR; neindexat: ghidul cupru DE | Păstrează separat instantaneul din 7 dec. (229/246 în raport) | Câte 2 linkuri crawlable găsite pentru ambele URL-uri; urmărește verdictul Google, fără resubmisie automată |
| 8 | Live #154 pentru navigația ghidurilor; restul monitorizat | Linkurile ghidurilor folosesc canonicele; aliasurile istorice rămân | Fără redirecturi noi sau schimbarea URL-urilor produselor | Prioritizează doar aliasuri cu efect confirmat |
| 9 | Live verificat #155 | 8 carduri bilingve Cousances, 16 WebP, JPEG de rezervă; galeriile intacte | Sitemapuri 246/384, fără URL-uri noi, piese vândute excluse din stoc | Evaluează efectul pe cohorta curentă înainte de extindere |
| 10 | Live verificat #153 | Două acțiuni timpurii în ambele Dating Guides | Comparație utilă și stoc accesibile; H1 și dovezile rămân | Verifică live #153 |
| 11 | Live verificat; selecție conservatoare | Filtru conservator pentru cocote Le Creuset documentate | Nu afișează Cousances ca Le Creuset; fără stoc afișează fallback | Verifică live; extinde numai cu atribuire verificată |
| 12 | Live verificat #153 | Indexurile FR/EN și colecțiile Le Creuset trimit spre arhivă | Legături crawlable și etichetare arhivă clară | Verifică live #153 fără redesign |
| 13 | Verificat în sandbox; măsurarea live separată nu e implementată | 3 teste simulate: ghid vs. arhivă, vizită vs. cerere, fără trafic în rețea | WhatsApp nu este cerere confirmată; vizitele nu sunt sesiuni | Separarea în producție necesită aprobarea trackingului; nu blochează restul |
| 14 | Matrice existentă reevaluată punctual | 422 rânduri istorice; priorități: 24 și Doufeu cu proprietari existenți, apoi 26, designeri și fondue | Potrivirile brute nu dovedesc identificarea; scorul nu este volum | Îmbunătățește pagina existentă; separă o adresă doar pentru intenție distinctă |
| 15 | Live verificat #157 | Două legături între ghidurile FR Model 16 și 24 | Intențiile rămân distincte, fără URL sau afirmație nouă | Nu reface implementarea |
| 16 | Live verificat #157 | Marcaj și măsură aproximativă: 2 fotografii pe fișa Le Creuset 26 FR/EN | Fără comparație între deschidere și măsura între anse a ghidului 25; fără promisiuni de capac sau volum | Păstrează 25; extinde pe fișe numai cu dovezi |
| 17 | Live verificat #158 | 3 piese, 5 fotografii pe colecțiile Cousances FR/EN | Albastra apare ca vândută; numerele nu confirmă dimensiunea ori compatibilitatea | Ghidul NL rămâne separat |
| 18 | Live verificat #158 | La Mama și Coquelle, același marcaj 25 pe două siluete distincte | 4 fotografii publice; fără istoric nou sau duplicarea ghidului 25 | Păstrează cele două colecții ca pagini existente |
| 19 | Live verificat #159 | Legături reciproce la comparația din arhivă, pe 4 pagini FR/EN existente | FR tratează înlocuirea, EN cumpărarea; nu sunt traduceri | Reutilizează #152; nu crea URL nou |
| 20 | Preview Pommery; cuprul rămâne pe paginile existente | Seau cu inele vs. vasque cu bord rulat pe două exemplare de arhivă, FR/EN | Numele casei nu dovedește producătorul, epoca sau capacitatea; culoarea nu identifică finisajul interior al cuprului | Publică doar comparația cu dovezi, fără URL sau fotografie nouă |
| 21 | Inventar de bază verificat | Opt ghiduri în NL/DE/IT/ES/PT, distincte de traficul agregat pe țară | Țara nu echivalează cu limba; nu atribui clickurile unei pagini fără date | Alege extinderea doar după semnal verificat pe adresă și piață |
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
- **#9:** 72 coperți din copia de test, 15,49 MB inițial; encodare WebP: 1,66 MB la 480w și 3,99 MB la 768w. Diferențe de bytes, nu LCP/CLS sau trafic. Pilotul #155 folosește derivate în subdirectorul thumbs și JPEG de rezervă. Reia fără a include piese vândute în grila stocului; măsoară cohorta curentă înainte de extindere.
- **#153:** [publicat](https://github.com/antibes-apart/vintage/actions/runs/49024634997) și verificat pe 12 pagini, canonic corect și legăturile noi vizibile. Sitemapuri 246/384. Nicio pagină de identificare nouă.
