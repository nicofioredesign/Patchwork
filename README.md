# Patchwork

Un CMS visuale per siti Next.js scritti a codice. Il codice resta tuo: Patchwork importa tutte le pagine del sito, con colori, misure, griglia, immagini e contatti, e ti fa modificare tutto cliccandoci sopra.

- [Cosa ti serve](#cosa-ti-serve)
- [Provarlo subito](#provarlo-subito)
- [Portare un sito nel CMS](#portare-un-sito-nel-cms): con la skill o a mano
- [Usare lo studio](#usare-lo-studio)
- [Usare l'AI](#usare-lai)
- [Mettere online](#mettere-online)
- [Aggiornare](#aggiornare)
- [Problemi frequenti](#problemi-frequenti)

## Cosa ti serve

- Node 22.18 o più recente.
- Un sito **Next.js con App Router**. Pages Router, Vite, Astro, HTML e `output: 'export'` non vanno bene.
- Il sito salvato in git: così ogni passo si può annullare.
- Claude Code, solo se vuoi usare la skill e i comandi.

## Provarlo subito

```
git clone https://github.com/nicofioredesign/Patchwork ~/patchwork
cd ~/patchwork
npm install
npm run dev
```

Apri http://localhost:3000/studio. In locale si entra senza password.

## Portare un sito nel CMS

### Con la skill di Claude Code

È la strada consigliata: oltre a importare, controlla il risultato e completa ciò che l'importatore non sa leggere. La skill si installa una volta sola:

```
git clone https://github.com/nicofioredesign/Patchwork ~/patchwork
node ~/patchwork/install.mjs --skill
```

Riavvia Claude Code, aprilo nella cartella del sito e scrivi:

| Comando | Cosa fa |
|---|---|
| `/patchwork` | porta nel CMS tutto il sito |
| `/patchwork /prezzi` | porta nel CMS solo quella pagina |
| `/patchwork controlla` | guarda il sito e dice cosa troverebbe, senza cambiare nulla |
| `/patchwork aggiorna` | porta il motore all'ultima versione |

La skill lavora in un ramo a parte. Non pubblica, non fa push e non cambia le pagine online senza il tuo sì.

### A mano

Dalla cartella del sito:

```
node ~/patchwork/install.mjs .
npm install
npm run cms:importa
npm run dev
```

Il primo comando aggiunge il motore, il terzo porta le pagine nello studio. **Il sito resta com'è.** Apri `/studio` e guarda che ci sia tutto. Quando va bene, passa le pagine al CMS:

```
npm run cms:importa -- --attiva
```

Da qui in poi le pagine le mostra il CMS e l'aspetto resta lo stesso. I file originali restano in `blocks/importati/originali` (in `src/` se il sito la usa).

> Titoli, descrizioni e dati per i motori di ricerca scritti nel codice non si importano: con `--attiva` su tutte le pagine escono e si rifanno dallo studio. Scrivili prima di pubblicare.

### Cosa entra

| Dal sito | Nello studio |
|---|---|
| Pagine, anche con indirizzo variabile come `/project/[slug]` | Pagine e Collezioni |
| Sezioni, testi, link, immagini | Clic nella pagina, colonna di destra |
| Menu, piè di pagina, parti nel layout | "In tutte le pagine" |
| Colori, misure, griglia, stili di titoli e paragrafi | Stile |
| Tutto `public/` | File e Immagini |
| Telefono, email, indirizzo, social | Contatti e link |

Ciò che nasce solo dal codice, come una scena 3D o un disegno su canvas, continua a funzionare ma si cambia nel codice.

## Usare lo studio

1. **Clicca** un testo nella pagina e scrivi: font, misura e colore sono nella colonna di destra. Scegli alcune parole per metterle in grassetto o farne un link. Clicca una foto per cambiarla.
2. **Navigator** compare nei siti fatti di blocchi e mostra i pezzi della pagina: cliccane uno per arrivarci, trascinalo per spostarlo.
3. **Per cambiare pagina** clicca un link del sito, poi "Apri…", oppure Cmd+clic (Ctrl su Windows) per andarci subito. In basso vedi dove sei, Home / Progetti / …, e torni indietro. L'elenco di tutte le pagine è in **Pagine**.
4. In alto scegli la **larghezza**: computer, tablet, telefono. In basso a destra **−** e **+** ingrandiscono la pagina, anche con due dita sul trackpad.
5. Tutto si salva da solo **in bozza**. Con Cmd+Z annulli.
6. **Pubblica** manda online tutto, solo ciò che scegli, oppure a un orario preciso. In **Versioni** torni a una pubblicazione precedente.

**A sinistra scegli, a destra lavori.** La barra a sinistra resta ferma con il suo elenco; la colonna di destra mostra ciò che hai scelto. Se clicchi un elemento nella pagina, la destra segue quello.

Le parti, dalla barra a sinistra:

- **Pagine**: a destra trovi nome, indirizzo, anteprima di Google e vecchi indirizzi. Se cambi un indirizzo, quello di prima porta da solo al nuovo.
- **Immagini**: tutte le foto con testo alternativo, peso e pagine in cui compaiono. Il testo si scrive una volta e vale ovunque; una foto si sostituisce in tutto il sito in un colpo.
- **Design**, con le schede Palette, Tipografia e Griglia: cambi un colore o uno stile una volta e cambia dappertutto.
- **Collezioni**: progetti, articoli, prodotti, ognuno con la sua pagina. Per aggiungerne uno premi **+** in alto a destra: nasce in fondo, in bozza e con i segnaposto da sostituire; quando è pronto, accendi *Sul sito* e poi *Pubblica*. In fondo all'elenco puoi trascinare più foto, e nasce una voce per ognuna, o incollare un elenco. Sotto *Nelle pagine* trovi gli elenchi che stanno dentro una sezione: si gestiscono allo stesso modo, ma non hanno bozze né una pagina propria.
- **Lingue**: il sito in altre lingue, con indirizzi propri. Lo studio è in italiano, inglese, francese, spagnolo o tedesco, secondo la lingua del sito. Se il sito ne ha più di una, l'installazione chiede qual è la principale.
- **Accesso**: Google, password, passkey, inviti e recupero via email, verifica in due passaggi, ruoli e link temporanei.
- **Contatti e link**: telefono, email e social scritti una volta sola, e tutte le destinazioni del sito. Ne cambi una e cambia in ogni punto.
- **SEO, AEO e GEO**: titoli, descrizioni e immagini di condivisione, pagina per pagina.
- **Controllo**: l'elenco di ciò che non va. Scegli un avviso e a destra trovi solo il campo che lo sistema. Controlla anche l'accessibilità della pagina aperta: contrasto, nomi, etichette, tastiera, titoli.
- **Dashboard**: visite senza cookie, dalla prima icona in alto.
- **Account e accessi**: cinque ruoli (Admin, Design, Contenuti, SEO, Sola visione), il permesso di pubblicare a parte e link temporanei per i clienti.
- **Impostazioni, Sito**: nome, dominio, favicon. Qui riaccendi anche il tondo di Next.js in basso a sinistra, spento di partenza; si vede solo in sviluppo.

## Usare l'AI

### Da Claude Code, senza chiave

Sul sito online puoi collegare ChatGPT, Claude, Codex, Gemini, Cursor e VS Code: in Impostazioni, AI e MCP, crei un indirizzo personale e lo incolli.

Con il sito acceso (`npm run dev`), Claude Code usa gli strumenti dello studio tramite MCP: l'installazione li configura in `.mcp.json`. Puoi chiedere in parole tue ("aggiungi una pagina Servizi con tre schede") o usare i comandi:

| Comando | Cosa fa |
|---|---|
| `/cms-alt` | guarda le foto e scrive i testi alternativi |
| `/cms-traduci` | traduce il sito in una lingua, una parte alla volta |
| `/cms-visibilita` | migliora SEO, risposte dirette e presenza nei motori con AI |
| `/cms-adatta` | rende modificabili le sezioni rimaste nel codice |

Le modifiche restano in bozza: pubblica una persona, a meno che tu non imposti `CMS_AI_PUBLISH=1`.

### Dentro lo studio, con una chiave

Assistente, traduzione con un clic e testi alternativi automatici richiedono una chiave in `.env.local`. Il costo va sul tuo account.

```
CMS_AI_KEY=
```

Di partenza usa Claude. Per un altro fornitore compatibile con `/chat/completions` aggiungi `CMS_AI_URL` e `CMS_AI_MODEL`.

## Mettere online

Online servono almeno queste variabili. L'elenco completo e spiegato è in `.env.example`.

| Variabile | A cosa serve |
|---|---|
| `CMS_OWNER_EMAIL` | l'email dell'Admin. `npm run cms:accesso` prepara questa e le altre per l'accesso |
| `CMS_PASSWORD` | solo senza email né Google: la password del primo accesso |
| `CMS_SECRET` | firma le sessioni: `openssl rand -hex 32` |
| `CMS_HOST` | lo studio su un suo indirizzo, es. `cms.nomedominio.it`. Vuota = `/studio` |

Dove stanno i contenuti:

- **un tuo server**: nei file del progetto, non serve altro;
- **Cloudflare**: `npm run cms:cloudflare` prepara database e archivio;
- **Vercel, Netlify e simili**: lì i file sono in sola lettura, quindi serve Supabase.

I passi sono in [CMS.md, Hosting](CMS.md#hosting-dove-stanno-i-contenuti). Per una copia di sicurezza: `npm run cms:backup -- https://cms.nomedominio.it`.

## Aggiornare

Con la skill: `/patchwork aggiorna`. A mano, dalla cartella del sito:

```
git -C ~/patchwork pull
node ~/patchwork/install.mjs .
npm install
```

Cambia solo il motore: pagine, sezioni e contenuti restano. Se avevi modificato un file del motore, trovi la tua copia in `backup/`. Per aggiornare la skill rilancia `node ~/patchwork/install.mjs --skill`.

## Problemi frequenti

- **Non so se il mio sito va bene.** `node ~/patchwork/cms/scripts/stack.mjs` nella cartella del sito lo dice, senza cambiare nulla.
- **Una sezione non si modifica.** `npm run cms:sezioni` elenca ciò che è rimasto nel codice; `/cms-adatta` lo sistema.
- **Ho modificato e online non cambia.** È in bozza: premi Pubblica.
- **Una pagina che non esiste appare vuota per un istante.** È un limite noto: la risposta è un 404 corretto, ma menu e messaggio arrivano con il JavaScript.
- **Voglio tornare indietro.** Prima di pubblicare, Cmd+Z o Versioni. Per togliere il CMS, torna con git al punto prima dell'installazione.

## Lavorare al kit

```
npm test
npm run typecheck
npm run studio:build
```

`npm run studio:build` serve dopo ogni modifica in `cms/studio`. La guida completa è in [CMS.md](CMS.md), le novità di ogni versione in [NOVITA.md](NOVITA.md).
