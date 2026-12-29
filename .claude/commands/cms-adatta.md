---
description: Rende modificabili dal CMS le sezioni di questo sito
---
Leggi CMS.md, poi adatta il sito al CMS. Ambito: $ARGUMENTS (se vuoto, tutta la home).

0. Lancia `npm run cms:importa`: porta nello studio da solo le sezioni che sa leggere, in `blocks/importati/`. Leggi cosa ha saltato (○), cosa resta nel codice e gli avvisi (!): il tuo lavoro è quello. Non riscrivere le sezioni già importate, ma migliorane i nomi dei campi in `blocks/importati/index.ts` se non sono chiari. `--attiva` lo lancio io, dopo aver visto il risultato.
0b. Lancia `npm run cms:sezioni -- --json`: trova da solo le sezioni di ogni pagina, dove stanno nel codice e cosa contengono. È la lista di lavoro: **ogni sezione diventa un blocco suo**, mai una pagina intera o più sezioni in un blocco solo. Le parti marcate "e altro" sono pezzi sciolti: racchiudili in una sezione. Anche testata e piè di pagina sono sezioni.
1. Per ciascuna sezione scegli quali testi, link, immagini ed elenchi devono essere modificabili. Le parti ripetute (domande frequenti, servizi, foto di un progetto) sono sempre campi `list`: così si aggiungono con un clic. Mostrami l'elenco prima di toccare il codice.
2. Trasforma ogni sezione in un componente che riceve quei valori come props. Non cambiare markup, classi, CSS e animazioni: il risultato a schermo deve restare identico.
3. Metti `data-field` sugli elementi di testo e sulle immagini (anche sul loro segnaposto, quando `src` è vuoto) e ferma le animazioni di ingresso con `useEditing()`.
4. Dichiara ogni sezione in `blocks/index.ts` con `defineBlock`; i contenuti attuali diventano i `defaults`. Se testata e piè di pagina stanno nelle pagine del CMS, aggiungi `area: 'header'` e `area: 'footer'`: restano fuori da `<main>` e compare "Vai al contenuto" per chi usa la tastiera. Prima controlla che nel CSS non ci siano regole sul selettore `main`: in quel caso spostale su una classe. Se testata e piè di pagina sono in `app/layout.tsx`, non serve.
5. Metti `rich: true` sui testi in cui ha senso formattare le parole, tipizzandoli come `ReactNode`. Porta corpo, interlinea e peso dei titoli in `type` dentro `content/site.json` e togli quelle regole dal CSS, solo se il risultato resta identico. Per le immagini usa anche `srcSet`. Le regole CSS sui testi con `data-field` non devono usare `!important` né stili inline su font, peso, corpo, interlinea e spaziatura: impedirebbero di cambiarli dallo studio.
6. Sposta colori e font globali nella palette di `content/site.json`, con gli stessi nomi di variabile CSS che il sito usa già. Le pagine annidate mantengono l'indirizzo attuale (`/servizi/loghi` diventa sottopagina di `/servizi`).
7. Componi le pagine con i tool MCP del CMS (o in `content/site.json`), rendendo componenti la navigazione e il piè di pagina. Telefono, email e social vanno nei contatti (`set_contact`) e i link li usano con `contact:id`.
8. Gli elenchi che crescono nel tempo (articoli, progetti, prodotti) diventano collezioni: `create_collection`, poi una `save_item` per voce, e `bind` con `lists` per riempire la sezione che li mostra. Mantieni gli indirizzi delle pagine di dettaglio.
9. Se il sito ha già Google, Pixel o un avviso dei cookie nel codice, non toccarli: dimmi quali ID hai trovato, li metto io in Impostazioni, Google e Pixel. Font: quelli caricati dal codice restano; se sono file nel progetto dimmelo, così li carico da Tipografia.
10. Rilancia `npm run cms:sezioni`: hai finito solo quando risponde che tutte le sezioni sono nel CMS. Se resta qualcosa, spiegami perché.
11. Confronta con uno screenshot prima e dopo, a 1280 e 390 px. Poi `npm run build`.

Non pubblicare: lo faccio io dallo studio.
