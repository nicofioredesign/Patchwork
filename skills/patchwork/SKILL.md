---
name: patchwork
description: Porta un sito Next.js in Patchwork, il CMS visuale. Riconosce lo stack, installa il CMS, scompone le pagine in sezioni, raccoglie palette, stili di H1, H2, H3 e testi, link e contatti, e completa a mano ciò che l'importatore non legge. Vale per qualsiasi sito Next.js, anche generato con l'AI o con una skill di clonazione. Con "aggiorna" porta il motore all'ultima versione.
argument-hint: "[indirizzo di una pagina | aggiorna | controlla]"
disable-model-invocation: true
---
Porta questo sito in Patchwork e rendilo gestibile per intero dallo studio. Richiesta: $ARGUMENTS

- Vuoto: tutto il sito. Un indirizzo (`/prezzi`): solo quella pagina.
- `aggiorna`: vai ad "Aggiornare". `controlla`: solo i passi 1 e 7, senza cambiare nulla.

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
Installa le dipendenze, fai la build e salva uno screenshot intero di ogni pagina a 1280 e 390 px, con le animazioni ferme. È il confronto del passo 7. Se la build fallisce già ora, dimmelo prima di andare avanti.

## 3. Installa e importa
`node ~/patchwork/install.mjs . --senza-sezioni`, poi le dipendenze, poi `npm run cms:importa -- --json`. Se l'installazione stampa "Da fare a mano", fallo prima di importare.

Dal risultato ricava la lista di lavoro:

| Voce | Cosa farne |
|---|---|
| `fatte` con `resta` | in quella sezione qualcosa è rimasto nel codice: passo 4 |
| `saltate` | sezione da fare a mano: passo 4 |
| `palette`, `coloriNelCodice`, `avvisi` | passo 5 |
| `testi` | passo 5 |
| `link` con stato `rotto` o `vuoto` | passo 6 |

## 4. Le sezioni rimaste
Per ognuna segui `.claude/commands/cms-adatta.md`, punti da 1 a 5: diventa un blocco suo in `blocks/`, dichiarato in `blocks/index.ts` con `defineBlock`. Non toccare quelle già fatte.

- **Pagine con una logica loro** (`usa "x", calcolato nella pagina`): stato, ref e animazioni sono scritti nella pagina e servono a più sezioni. Se una cosa serve a una sezione sola, spostala dentro il suo blocco. Se serve a più sezioni (scroll morbido, transizioni, un preloader), mettila in un componente senza grafica dichiarato come blocco, oppure nel layout, e collega le sezioni con un evento o un attributo `data-`. Prova l'animazione dopo ogni spostamento: è il punto in cui si rompe più facilmente.
- **Sezioni fatte di altri componenti** (`non ha testi, link o immagini scritti nel codice`): i testi stanno più in basso o in un file di dati. Portali su, come campi del blocco, e passali ai componenti interni come props.
- **Dati in un file** (`projects.js`, `faq.js`): se sono voci di una sola sezione diventano un campo `list`. Se hanno una pagina di dettaglio (`[slug]`) diventano una collezione: punto 8 di `cms-adatta.md`.
- Elenchi di qualsiasi forma (domande, servizi, prezzi, loghi, schede, menu su più livelli) sono campi `list`, anche uno dentro l'altro.
- Una sezione che riceve i dati dalla pagina: porta i dati nei `defaults` del blocco.
- Testi in file di lingua (next-intl e simili): porta la lingua principale nei `defaults`. Le altre si rifanno poi nello studio con `/cms-traduci`.
- Dati da un altro CMS o da un database: lascia la sezione com'è e dimmelo.
- Dai alle etichette dei campi un nome che capirebbe il cliente: "Titolo", "Foto di sfondo", non "text2".

## 5. Palette e testi
L'importatore ha già dato un nome ai colori e agli stili di testo. Qui si sistemano:

- **Colori**: rinomina quelli generici ("Grigio chiaro 2") secondo l'uso che ne fa il sito ("Fondo sezioni"). Cambia solo `name`, mai `cssVar`. Unisci due colori solo se sono indistinguibili a occhio, e dimmelo.
- **`coloriNelCodice`**: componenti condivisi con colori della palette scritti a mano. Sostituisci il valore con la variabile: `bg-[#14211c]` diventa `bg-[color:var(--verde-scuro)]`. Con Tailwind 3 lascia stare quelli con l'opacità (`/70`).
- **Colori come tre numeri** (`--primary: 222 47% 11%`): riscrivili `hsl(222 47% 11%)` e togli `hsl()` dove si usano, solo se riesci a farlo ovunque.
- **Testi**: ogni variante di H1, H2, H3 e paragrafo ha uno stile suo. Dai a ciascuna un nome chiaro ("H2 delle schede"). Se due varianti differiscono solo per un dettaglio che sembra un errore, segnalamelo, non unirle.
- **Siti senza Tailwind**: gli stili di testo si leggono dallo studio, in Tipografia, "Usa gli stili del sito".

## 6. Link e contatti
- `rotto`: trova la pagina giusta. Se non esiste, elencala.
- `vuoto` (`#`): elencali con sezione e testo. Non inventare destinazioni.
- Telefono, email, indirizzo e social vanno nei contatti (`set_contact`), e i link li usano con `contact:id`.
- Moduli e statistiche: `.claude/commands/cms-adatta.md`, punti 9 e 10.

## 7. Controlla
1. `npm run cms:sezioni` deve rispondere che tutte le sezioni sono nel CMS.
2. Typecheck, lint e build come li fa il sito.
3. Chiedimi il sì per `npm run cms:importa -- --attiva`. Poi rifai gli screenshot del passo 2 e confrontali: differenze visibili vanno corrette, non spiegate.
4. Apri `/studio` e prova: cambia un titolo cliccandolo, aggiungi una voce a un elenco, cambia un colore della palette e un H2. Poi annulla tutto.

## 8. Dimmi com'è andata
Breve, in quest'ordine: pagine e sezioni gestibili; cosa resta nel codice e perché; colori e stili di testo trovati; link senza destinazione; cosa devo decidere io. Se il sito nasce da una clonazione, ricordami testi, foto, loghi e marchi non miei da sostituire prima di metterlo online.

## Aggiornare
1. `git -C ~/patchwork pull`, poi leggi `~/patchwork/NOVITA.md` a partire dalla versione che c'è in `cms/versione.json`.
2. `node ~/patchwork/install.mjs .`: sostituisce solo il motore. Pagine, sezioni e contenuti non si toccano.
3. Se dice che avevi cambiato a mano file del motore, confronta la copia in `backup/` con il file nuovo. Riporta la modifica fuori da `cms/` se si può, altrimenti chiedimi.
4. Dipendenze, typecheck, lint, build e confronto degli screenshot. Se qualcosa cambia, torna indietro con git e dimmi cosa.
5. Un commit solo, "Patchwork x.y.z". Niente push senza il mio sì.
