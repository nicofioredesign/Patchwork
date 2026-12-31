---
name: patchwork
description: Porta un sito Next.js in Patchwork, il CMS visuale. Riconosce lo stack, installa il CMS, importa tutte le pagine divise nei loro pezzi, raccoglie palette, misure, griglia, immagini, stili di testo, link e contatti, e completa a mano ciò che l'importatore non legge. Vale per qualsiasi sito Next.js, anche generato con l'AI o con una skill di clonazione. Con "aggiorna" porta il motore all'ultima versione.
argument-hint: "[indirizzo di una pagina | aggiorna | controlla]"
disable-model-invocation: true
---
Porta questo sito in Patchwork e rendilo gestibile per intero dallo studio. Richiesta: $ARGUMENTS

- Vuoto: tutto il sito. Un indirizzo (`/prezzi`): solo quella pagina.
- `aggiorna`: vai ad "Aggiornare". `controlla`: solo i passi 1 e 8, senza cambiare nulla.

## Regole
- **A schermo non deve cambiare niente.** Markup, classi, animazioni e misure restano quelle. Se un passo cambia l'aspetto, torna indietro.
- Lavora in un ramo a parte. Se ci sono modifiche non salvate in git, fermati e dimmelo.
- Non pubblicare, non fare push e non lanciare `--attiva` senza il mio sì.
- Non riscrivere i file in `cms/`: è il motore, e gli aggiornamenti lo sostituiscono. Il codice del sito sta in `blocks/`.
- Usa il gestore di pacchetti del sito (lo dice il passo 1): negli esempi c'è npm.

## 1. Lo stack
Il kit sta in `~/patchwork`. Se non c'è: `git clone https://github.com/nicofioredesign/Patchwork ~/patchwork`.

Lancia `node ~/patchwork/cms/scripts/stack.mjs`. Leggi le righe con ✗: se dice che non può lavorarci (Pages Router, Vite, Astro, HTML, `output: 'export'`), fermati, spiegami cosa manca e proponi come arrivarci. Le righe con ! sono cose da tenere presenti nei passi dopo.

## 2. Una foto di partenza
Installa le dipendenze, fai la build e salva uno screenshot intero di ogni pagina a 1280 e 390 px, con le animazioni ferme. È il confronto del passo 8. Se la build fallisce già ora, dimmelo prima di andare avanti.

## 3. Installa e importa
`node ~/patchwork/install.mjs . --senza-sezioni`, poi le dipendenze, poi `npm run cms:importa -- --json`. Se l'installazione stampa "Da fare a mano", fallo prima di importare.

**Se il sito è in più lingue** l'installazione si ferma prima di toccare qualunque file e dice quali ha trovato. Non scegliere tu: chiedimi qual è la principale, elencandole e dicendo che anche lo studio sarà in quella. Poi rilancia lo stesso comando con `--lingua` e il codice che ho scelto.

L'importatore sceglie da solo come portare il sito, e lo scrive nel resoconto:
- **a sezioni**: ogni sezione è un blocco suo, che si sposta e si duplica;
- **intero**: la pagina resta com'è e i suoi pezzi sono in Pagine, a destra, sotto Parti della pagina. Aggiungi, Navigator e Componenti restano nascosti perché non servono: dimmelo in una riga. Succede quando i componenti sono uno dentro l'altro, i contenuti stanno in file di dati o c'è un indirizzo variabile (`[slug]`, che diventa una collezione). È il caso normale dei siti con molte animazioni: non spezzarli a mano.

Prima di andare avanti controlla che ci sia tutto. Confronta le pagine in `app/` con quelle dello studio, le immagini di `public/` con quelle in File, telefono, email e social con i Contatti, le variabili e la griglia del CSS con Palette, Misure e Griglia. Se manca qualcosa che nel codice c'è, è un difetto del kit: dimmi quale file e quale riga.

Dal risultato ricava la lista di lavoro:

| Voce | Cosa farne |
|---|---|
| `fatte` con `resta` | in quella sezione qualcosa è rimasto nel codice: passo 4 |
| `saltate` | sezione da fare a mano: passo 4 |
| `palette`, `coloriNelCodice`, `avvisi` | passo 5 |
| `testi` | passo 5 |
| `link` con stato `rotto` o `vuoto` | passo 6 |

## 4. Le sezioni rimaste
Se il sito è entrato **intero**, qui c'è poco da fare: guarda l'elenco di ciò che è rimasto nel codice e portalo in un file di dati solo se il cliente deve cambiarlo. Una parola che il codice confronta (`if (tipo === 'Featured')`) lasciala stare. Dai nomi chiari ai pezzi e ai campi in `blocks/importati/index.ts` (`gruppo` e `label`), poi vai al passo 5.

Se è entrato **a sezioni**, per ognuna di quelle rimaste segui `.claude/commands/cms-adatta.md`, punti da 1 a 5: diventa un blocco suo in `blocks/`, dichiarato in `blocks/index.ts` con `defineBlock`. Non toccare quelle già fatte.

- **Pagine con una logica loro** (`usa "x", calcolato nella pagina`): stato, ref e animazioni sono scritti nella pagina e servono a più sezioni. Se una cosa serve a una sezione sola, spostala dentro il suo blocco. Se serve a più sezioni (scroll morbido, transizioni, un preloader), mettila in un componente senza grafica dichiarato come blocco, oppure nel layout, e collega le sezioni con un evento o un attributo `data-`. Prova l'animazione dopo ogni spostamento: è il punto in cui si rompe più facilmente.
- **Sezioni fatte di altri componenti** (`non ha testi, link o immagini scritti nel codice`): i testi stanno più in basso o in un file di dati. Portali su, come campi del blocco, e passali ai componenti interni come props.
- **Dati in un file** (`projects.js`, `faq.js`): se sono voci di una sola sezione diventano un campo `list`. Se hanno una pagina di dettaglio (`[slug]`) diventano una collezione: punto 8 di `cms-adatta.md`.
- Elenchi di qualsiasi forma (domande, servizi, prezzi, loghi, schede, menu su più livelli) sono campi `list`, anche uno dentro l'altro.
- Una sezione che riceve i dati dalla pagina: porta i dati nei `defaults` del blocco.
- Testi in file di lingua (next-intl e simili): porta la lingua principale nei `defaults`. Le altre si rifanno poi nello studio con `/cms-traduci`.
- Dati da un altro CMS o da un database: lascia la sezione com'è e dimmelo.
- Dai alle etichette dei campi un nome che capirebbe il cliente: "Titolo", "Foto di sfondo", non "text2".
- **Lingua**: l'installazione legge i testi e imposta `site.lang` in `content/site.json`, che decide anche la lingua dello studio (italiano, inglese, francese, spagnolo o tedesco; per le altre inglese). Controlla che sia giusta e correggila lì se non lo è. Le etichette dei campi scrivile in quella lingua.

## 5. Palette e testi
L'importatore ha già dato un nome ai colori e agli stili di testo. Qui si sistemano:
- Se il resoconto dice che un livello (H1, H2…) ha più aspetti, elencameli con misura e punti del sito. Non unificarli tu: li unifico io da Stile, Tipografia, oppure mi chiedi quale vale.

- **Colori**: rinomina quelli generici ("Grigio chiaro 2") secondo l'uso che ne fa il sito ("Fondo sezioni"). Cambia solo `name`, mai `cssVar`. Unisci due colori solo se sono indistinguibili a occhio, e dimmelo.
- **`coloriNelCodice`**: componenti condivisi con colori della palette scritti a mano. Sostituisci il valore con la variabile: `bg-[#14211c]` diventa `bg-[color:var(--verde-scuro)]`. Con Tailwind 3 lascia stare quelli con l'opacità (`/70`).
- **Colori come tre numeri** (`--primary: 222 47% 11%`): riscrivili `hsl(222 47% 11%)` e togli `hsl()` dove si usano, solo se riesci a farlo ovunque.
- **Testi**: ogni variante di H1, H2, H3 e paragrafo ha uno stile suo. Dai a ciascuna un nome chiaro ("H2 delle schede"). Se due varianti differiscono solo per un dettaglio che sembra un errore, segnalamelo, non unirle.

## 6. Link e contatti
- `rotto`: trova la pagina giusta. Se non esiste, elencala.
- Accessibilità: quando incollo una richiesta copiata dal Controllo, sistema solo i punti elencati e non cambiare altro dell'aspetto.
- `vuoto` (`#`): elencali con sezione e testo. Non inventare destinazioni.
- Telefono, email, indirizzo e social vanno nei contatti (`set_contact`), e i link li usano con `contact:id`.
- Moduli e statistiche: `.claude/commands/cms-adatta.md`, punti 9 e 10.

## 7. SEO e GEO
Quelli del sito non si importano: si rifanno nel CMS. Finché non si attiva, online restano quelli di prima; con `--attiva` su tutte le pagine escono dal codice (copia in `blocks/importati/originali`).

Prima di attivare, prepara dallo studio o con i tool MCP titolo e descrizione di ogni pagina, usando solo fatti scritti nel sito, e mostrameli. Senza descrizioni il controllo segna un errore per pagina: è giusto così.

### Testi alternativi
In **Immagini** ci sono tutte le foto con il loro testo. Dopo l'importazione dimmi quante ne sono senza e proponimi `/cms-alt`, che le guarda e scrive i testi in bozza, da rileggere. Non lanciarlo senza il mio sì: su un sito grande sono molte foto. Dove il codice aveva già un testo, resta quello finché non ne scrivo uno.

## 8. Controlla
1. `npm run cms:sezioni` deve rispondere che tutte le sezioni sono nel CMS.
2. Typecheck, lint e build come li fa il sito.
3. Chiedimi il sì per `npm run cms:importa -- --attiva`. Poi rifai gli screenshot del passo 2 e confrontali: differenze visibili vanno corrette, non spiegate.
4. Apri `/studio`. Ogni pagina deve vedersi per intero, non solo il menu, a 1280 e a 390 px. Poi prova: cambia un titolo cliccandolo (anche uno animato), clicca un pezzo nel Navigator (o in Parti della pagina, se il Navigator è nascosto) e guarda che la pagina ci arrivi, cambia una foto, un contatto e un colore della palette. Poi annulla tutto.

## 9. L'accesso allo studio online
In locale si entra senza account. Per lo studio online chiedimi due cose: l'email dell'Admin e l'indirizzo dello studio (`https://cms.nomedominio.it`, oppure `https://nomedominio.it/studio`). Se il dominio non c'è ancora, salta questo passo e dimmelo.

1. `npm run cms:accesso -- --email … --studio …`. Le righe con ✗ dicono cosa manca.
2. Se mancano le chiavi di Resend o Google, spiegami i passaggi uno alla volta e dimmi quale file aprire (`~/.patchwork/accesso.env`). **Le chiavi le incollo io nel file**: non chiedermele in chat, non leggere quel file né `.cms/variabili.env`, non stamparli. Gli account li creo io. Si fa una volta sola: per i siti dopo ci sono già. Google è facoltativo.
3. Se c'è Google, dammi l'indirizzo da aggiungere tra gli URI di reindirizzamento, così come lo stampa il comando.
4. Chiedimi il sì, poi rilancia con `--prova`: arriva un'email all'Admin. Aspetta che ti dica se è arrivata.
5. Dimmi come portare `.cms/variabili.env` sull'hosting. Lo fai tu solo col mio sì. Poi l'Admin apre lo studio, scrive la sua email e sceglie la password dal link, oppure entra con Google.

## 10. Dimmi com'è andata
Breve, in quest'ordine: pagine e sezioni gestibili; cosa resta nel codice e perché; colori e stili di testo trovati; link senza destinazione; cosa devo decidere io. Se il sito nasce da una clonazione, ricordami testi, foto, loghi e marchi non miei da sostituire prima di metterlo online.

## Aggiornare
1. `git -C ~/patchwork pull`, poi leggi `~/patchwork/NOVITA.md` a partire dalla versione che c'è in `cms/versione.json`.
2. `node ~/patchwork/install.mjs .`: sostituisce solo il motore. Pagine, sezioni e contenuti non si toccano.
3. Se dice che avevi cambiato a mano file del motore, confronta la copia in `backup/` con il file nuovo. Riporta la modifica fuori da `cms/` se si può, altrimenti chiedimi.
4. Dipendenze, typecheck, lint, build e confronto degli screenshot. Se qualcosa cambia, torna indietro con git e dimmi cosa.
5. Un commit solo, "Patchwork x.y.z". Niente push senza il mio sì.
