# Patchwork

Un editor visuale per siti Next.js scritti a codice. Il codice resta nel progetto; il CMS gestisce quello che gli dichiari.

- `/studio` è l'editor. Nel canvas gira il sito vero (`/cms-preview`), con i suoi CSS e i suoi componenti.
- In locale `content/site.json` è la versione pubblicata, `content/draft.json` la bozza, `content/history/` le copie.
- Editor, MCP e sito usano lo stesso documento e le stesse operazioni (`cms/core/ops.ts`).

## Avvio

Serve Node 22.18 o più recente.

```
npm install
npm run dev      # poi apri http://localhost:3000/studio
```

## Installarlo in un sito che hai già

```
node install.mjs ../mio-sito                # Vercel, server tuo, solo locale
node install.mjs ../mio-sito --cloudflare   # prepara anche D1 e R2
```

Serve Next.js con App Router, in TypeScript o JavaScript. Non sovrascrive i tuoi file: aggiunge il motore e le route dello studio, porta nello studio le sezioni che trova (vedi sotto) e aggiunge `/patchwork`, il comando per Claude Code che completa ciò che resta.

### Con Claude Code: /patchwork

```
git clone https://github.com/nicofioredesign/Patchwork ~/patchwork
node ~/patchwork/install.mjs --skill
```

Da quel momento, nella cartella di qualsiasi sito, `/patchwork` riconosce lo stack, installa, importa, completa a mano le sezioni che l'importatore non legge, sistema palette, stili di testo e link, e confronta le pagine prima e dopo. Lavora in un ramo a parte e non pubblica nulla. `/patchwork controlla` guarda soltanto.

### Lo stack

`npm run cms:stack` dice con cosa è fatto il sito. Lo stesso elenco è in Impostazioni, Tecnologie, insieme a hosting, archivio e servizi esterni (statistiche, pixel, video, mappe, font, pagamenti): per ognuno dice da dove arriva e se riceve dati da chi visita. Lo vedono Admin e Design. L'elenco dei servizi è in `cms/core/servizi.json`. L'installazione si adatta da sola:

| Nel sito | Cosa fa Patchwork |
|---|---|
| Tailwind 4 | legge classi, colori e misure dei testi; il motore resta fuori dal CSS del sito |
| Tailwind 3 | lo stesso, e aggiunge le sezioni importate a `content` |
| shadcn/ui, Base UI, Radix | i componenti restano nel codice, testi e link si modificano |
| GSAP, Motion, Lenis | le animazioni restano; quelle GSAP e i nastri CSS stanno fermi mentre modifichi |
| ESLint, Prettier | il motore è escluso, i tuoi controlli continuano a passare |
| TypeScript severo | le regole valgono per il tuo codice, non per il motore |
| Cloudflare | aggiunge database e file a wrangler, e la cache a OpenNext se è quella di partenza |

Non funziona con Pages Router, Vite, Astro, HTML o `output: 'export'`: l'installazione si ferma e lo dice.

### Aggiornare

`/patchwork aggiorna`, oppure `node ~/patchwork/install.mjs .` dopo un `git pull` nel kit. Riscrive solo `cms/`, `public/cms-studio/` e questo file, più sitemap e robots se erano quelli del kit. La versione installata è in `cms/versione.json`; le novità in `NOVITA.md` nel kit. Se hai cambiato a mano un file del motore, la tua copia finisce in `backup/`.

## Il sito diviso in sezioni

Un sito entra nel CMS diviso in pezzi: testata, apertura, ogni sezione e piè di pagina. Se le sezioni sono indipendenti diventano blocchi separati, che poi sposti, duplichi e modifichi. Se vivono insieme (una scena, uno scroll o uno stato in comune) la pagina resta un blocco solo e i pezzi li trovi nel Navigator.

### Importazione automatica

L'installazione legge le tue pagine e le ricompone nello studio, senza toccare un tuo file. Se il CMS c'era già, lancia tu il comando: importa solo ciò che manca.

```
npm run cms:importa               # crea le sezioni e compone le pagine; il sito online resta com'è
npm run cms:importa -- --attiva   # le pagine passano al CMS; gli originali vanno in blocks/importati/originali
```

- **Due modi, scelti da solo**: *a sezioni*, quando ogni sezione si può staccare; *intero*, quando la pagina è fatta di componenti dentro altri componenti, ha contenuti nei file di dati o un indirizzo variabile. Per deciderlo tu alla prima importazione: `npm run cms:importa -- --intero` oppure `-- --a-sezioni`.
- **Pagina intera**: markup, CSS e animazioni non cambiano. In Pagine, scelta la pagina, a destra apri Parti della pagina: trovi i pezzi nell'ordine giusto, con testi, foto e voci; con un clic la pagina ci arriva. I pezzi si modificano ma non si spostano né si tolgono: l'ordine è nel codice.
- **In tutte le pagine**: menu, piè di pagina e altre parti del layout, più i dati usati in più punti ("Dati del sito").
- **Pagine con indirizzo variabile** (`/project/[slug]`): diventano una collezione e una pagina modello, con gli stessi indirizzi.
- **Cosa diventa modificabile**: titoli, testi (grassetti compresi), link, immagini, anche quelle importate con `import foto from`, ed elenchi scritti nel codice o in un file di dati. In un elenco le icone diventano una scelta tra quelle usate e le parole (`tags`) un campo separato da virgole. Valgono anche schede, nastri con le voci ripetute, elenchi dentro altri elenchi, sfondi e video.
- **Misure e griglia**: corpi e spazi ripetuti nel CSS diventano misure con lo stesso valore; colonne, spazio e margini della griglia entrano nel pannello Griglia, per ogni dispositivo. Se il sito non ha una griglia nel CSS, il pannello resta com'è.
- **Immagini**: tutte quelle di `public/` sono in File, con le stesse cartelle.
- **SEO e GEO**: non si importano, si rifanno dallo studio. Finché non attivi, online resta quello di prima. Quando tutte le pagine sono passate al CMS escono dal codice titoli, descrizioni, dati strutturati, robots, sitemap e llms.txt; icone, manifest e verifiche restano. Gli originali sono in `blocks/importati/originali`.
- **Palette**: le variabili di colore che il sito usa davvero, più i colori scritti a mano nelle classi (`bg-[#14211c]`), che nelle sezioni importate diventano variabili con lo stesso valore. Restano nel codice quelle che cambiano col tema scuro o sui dispositivi.
- **Testi**: con Tailwind ogni variante di H1, H2, H3 e paragrafo diventa uno stile in Design, Tipografia (H2, H2 grande, H2 piccolo). Parte dalle classi del sito, quindi a schermo non cambia nulla; ciò che imposti tu ha la precedenza.
- **Link**: sono tutti in Contatti e link. Quelli interni seguono la pagina se ne cambi l'indirizzo.
- **Titoli**: H1, H2, H3… e i paragrafi, con font, misura, peso, interlinea e spaziatura su ogni dispositivo, letti dal CSS, dai CSS Modules e da Tailwind. Chi ha lo stesso aspetto è lo stesso stile. Se un livello ha più aspetti, l'importatore lo dice e in **Tipografia** trovi **Da unificare**: a destra scegli l'aspetto giusto e gli altri lo prendono. A schermo non cambia nulla finché non lo decidi tu. Restano nel codice le misure scritte in `style`. Per un sito importato con una versione precedente: `npm run cms:importa -- --titoli`.
- **Cosa resta uguale**: classi, CSS, contenitori, animazioni GSAP. Ogni sezione è una copia in `blocks/importati/`: puoi rinominare campi ed etichette in `index.ts`.
- **Testata e piè di pagina** diventano componenti. Escono dal layout solo quando tutte le pagine sono passate al CMS.
- **Contatti**: telefono, email e social trovati nei link e nei testi finiscono in Contatti e link.
- **Cosa non importa**, e te lo dice con il motivo: sezioni che leggono dati dal server, testi disegnati dentro un canvas o in file troppo grandi da copiare, parole che il codice usa per decidere cosa fare. Segnala anche le regole CSS sui figli diretti (`main > section`), da ricontrollare. Una pagina con sezioni mancanti non si attiva, a meno di aggiungere `--comunque`.

Prima di `--attiva` salva il lavoro in git, poi confronta le pagine.

- `npm run cms:sezioni` legge il codice e le elenca, pagina per pagina: dove stanno, quanti testi, foto, link ed elenchi hanno, se sono già nel CMS. L'installazione lo fa da sola alla fine. Finisce con errore finché manca qualcosa.
- `/patchwork` in Claude Code usa quell'elenco come lista di lavoro e lo rilancia alla fine come controllo.
- Segnala anche i blocchi che contengono più sezioni, perché nello studio sarebbero un pezzo unico.

Nel Navigator ogni sezione scritta a codice mostra le sue parti: titoli, testi, foto e voci.

Aggiungi, Navigator e Componenti compaiono solo se servono: quando almeno una pagina è fatta di blocchi, o hai creato un componente. Se ogni pagina è scritta a codice restano nascosti, e l'import lo dice. Se apri o crei una pagina di blocchi, tornano. Menu e dati comuni sono in Pagine, sotto In tutte le pagine. Per decidere tu: Impostazioni, Strumenti.

## Rendere modificabile una sezione

Il componente riceve i valori come props. `data-field` rende il testo scrivibile con un clic nel canvas. I campi `link` arrivano come attributi pronti per `<a>`.

```tsx
'use client'
export function Hero({ title, cta, link, image }) {
  const editing = useEditing()           // da cms/runtime/editing.tsx
  useEffect(() => { if (editing) return; /* la tua timeline GSAP */ }, [editing])
  return <section className="hero">
    <h1 data-field="title">{title}</h1>
    <a {...link} data-field="cta">{cta}</a>
    <img src={image.src} alt={image.alt ?? ''} />
  </section>
}
```

```ts
// blocks/index.ts
defineBlock({
  type: 'hero', label: 'Apertura', group: 'Sezioni del sito', component: Hero,
  fields: { title: { type: 'textarea', label: 'Titolo' }, cta: { type: 'text', label: 'Bottone' }, link: { type: 'link', label: 'Link' }, image: { type: 'image', label: 'Immagine' } },
  defaults: { title: 'Titolo', cta: 'Scopri', link: { href: '#' }, image: { src: '', alt: '' } },
})
```

Regole:
- Tipi di campo: `text`, `textarea`, `number`, `boolean`, `select`, `color`, `link`, `image`, `video`, `list`. Negli elenchi: `data-field={`items.${i}.name`}`.
- `blocks/index.ts` non deve avere `'use client'`; i componenti con hook sì, nel loro file.
- Un blocco non può essere un componente async del server: nell'editor gira nel browser.
- Non cambiare `type` né i nomi dei campi di un blocco già usato: i contenuti salvati li cercano con quel nome.
- Colori e font: usa le variabili della palette (`var(--accento)`), così cambiano dallo studio anche dentro il tuo codice.
- Se la sezione contiene l'H1 della pagina, aggiungi `h1: true` ai `defaults`.
- Testata e piè di pagina: `area: 'header'` e `area: 'footer'`. Escono da `<main>` e all'inizio della pagina arriva il link "Vai al contenuto", visibile solo col Tab. Per gli elementi creati nello studio basta il Tag HTML `header` o `footer`. L'aspetto non cambia, tranne se nel tuo CSS ci sono regole sul selettore `main`: spostale su una classe.

## Aggiungere un plugin

Installa il pacchetto e descrivilo con `definePlugin` (esempi in `cms/plugins/index.ts`), poi aggiungilo in `cms.config.ts`. Può portare blocchi, opzioni e un `effect` montato su ogni pagina. L'installazione da npm si fa nel progetto, non dallo studio.

## Hosting: dove stanno i contenuti

L'archivio si sceglie da solo. Il codice del sito e lo studio non cambiano.

| Dove gira | Contenuti e utenti | File |
| --- | --- | --- |
| In locale | `content/` e `.cms/` | `public/uploads` |
| Cloudflare | D1 | R2 |
| Vercel, Netlify | Supabase | Supabase Storage |
| Un tuo server | `content/` e `.cms/`, oppure Supabase | `public/uploads`, oppure Supabase |

Il sito online e la tua copia locale sono indipendenti: `content/site.json` serve solo come punto di partenza alla prima apertura online. Poi conta quello che c'è online.

### Cloudflare

```
npm run cms:cloudflare   # una volta sola: crea wrangler.jsonc e open-next.config.ts
npm install
npm run cf:preview       # prova in locale, nello stesso motore di Cloudflare
npx wrangler login
npm run cf:deploy        # crea database e spazio file, poi pubblica
```

Se hai già un `wrangler.jsonc`, il comando non lo tocca e ti mostra le righe da aggiungere. In quel caso `open-next.config.ts` deve avere `incrementalCache` e `tagCache`, altrimenti pubblicare dallo studio non aggiorna le pagine.

1. **Variabili.** `CMS_HOST` va in `.env.production`, perché serve anche durante la build. Le altre sono segrete: `npx wrangler secret put CMS_OWNER_EMAIL`, e così per quelle qui sotto. In locale stanno in `.dev.vars`.
2. **Sottodominio.** Nel Worker: Settings, Domains & Routes, Add, Custom Domain. Aggiungi sia il dominio del sito sia `cms.nomedominio.it`.
3. **Accesso.** Scegli uno dei due modi:
   - **Cloudflare Access**, consigliato e necessario sul piano gratuito di Workers. In Zero Trust crea un'applicazione self-hosted su `cms.nomedominio.it`, scegli come si entra (Google, codice via email) e chi può farlo. Poi imposta `CMS_ACCESS_TEAM` (es. `nome.cloudflareaccess.com`) e `CMS_ACCESS_AUD` (il codice AUD dell'applicazione). `CMS_PASSWORD` e `CMS_SECRET` non servono.
   - **Email e password** dello studio. Verificare bene una password richiede più dei 10 ms di calcolo che il piano gratuito concede a ogni richiesta: serve il piano a pagamento.
4. **Link temporanei con Access.** Access fermerebbe chi arriva con un link. Aggiungi al Worker un secondo Custom Domain, ad esempio `ospiti.nomedominio.it`, senza metterlo in Access, e imposta `CMS_GUEST_HOST=ospiti.nomedominio.it` (anche in `.env.production`) e `CMS_SECRET`. A quell'indirizzo si entra solo con un link valido: account e AI restano dietro Access.
5. **MCP con Access.** Crea un service token in Zero Trust, aggiungilo all'applicazione con una regola "Service Auth" e imposta `CF_ACCESS_CLIENT_ID` e `CF_ACCESS_CLIENT_SECRET` sul tuo computer, insieme a `CMS_TOKEN`.

Da sapere: serve OpenNext. Con `cacheComponents` attivo le pagine non si aggiornano alla pubblicazione, quindi il comando lo spegne (se il tuo codice usa `"use cache"`, te lo segnala e non tocca niente).

### Supabase

Esegui `cms/supabase.sql` (rieseguilo dopo un aggiornamento del kit: aggiunge tabelle e permessi che mancano, i dati restano), poi imposta `CMS_SUPABASE_URL`, `CMS_SUPABASE_KEY` (chiave segreta, solo lato server) e `CMS_SITE`. Un progetto Supabase può servire più siti.

## Sottodominio: cms.nomedominio.it

Lo studio vive nello stesso progetto del sito, ma si apre solo dal suo indirizzo.

1. Nell'hosting aggiungi `cms.nomedominio.it` come secondo dominio **dello stesso progetto**.
2. Imposta `CMS_HOST=cms.nomedominio.it`, anche tra le variabili di build.
3. Ripubblica. `cms.nomedominio.it` apre lo studio; sul dominio pubblico `/studio`, API e canvas risultano "non trovato".

Serve `withCms()` in `next.config.ts` (lo aggiunge l'installer). Usa solo rewrites e headers, niente middleware. In locale puoi provarlo con `CMS_HOST=cms.localhost:3000`.

## Sicurezza

| Chi | Come entra | Cosa può fare |
| --- | --- | --- |
| Admin | Email, password, codice dal telefono | Tutto: anche persone, dominio, codici di tracciamento, statistiche, banner, codice HTML e backup. Il titolare è sempre Admin |
| Design | Email, password, codice dal telefono | Aspetto, pagine, componenti, contenuti, indirizzi e SEO. Non ciò che resta agli Admin |
| Contenuti | Email, password, codice dal telefono | Testi (grassetto, corsivo, link), voci, immagini, contatti, titolo e descrizione della pagina per Google. Non il design, gli indirizzi, le impostazioni |
| SEO | Email, password, codice dal telefono | Titoli e descrizioni, indirizzi e reindirizzamenti, testi alternativi, dati per Google e per le AI, sitemap e robots, statistiche complete. Testi e immagini della pagina solo con **Può modificare i testi** |
| Sola visione | Email, password, codice dal telefono | Guarda la bozza. Il server rifiuta ogni modifica |
| Ospite | Link temporaneo | Il ruolo che scegli, mai Admin, fino alla scadenza. Pubblica solo se lo permetti, non vede le statistiche |
| Assistente collegato (MCP) | Indirizzo personale | Quello che può la persona che l'ha collegato, in bozza. Non inserisce HTML, non ripristina, non gestisce utenti, non pubblica (salvo `CMS_AI_PUBLISH=1`, se la persona può pubblicare) |
| AI (MCP) | `CMS_TOKEN` | Tutto in bozza. Non inserisce HTML, non ripristina, non vede gli utenti, non pubblica (salvo `CMS_AI_PUBLISH=1`) |

- **Può pubblicare** è un permesso a parte, su ogni persona e su ogni link: senza, le modifiche restano in bozza. L'Admin pubblica sempre, chi ha la sola visione mai. Un cambio di permessi vale subito, anche per chi è già dentro.
- Ogni ruolo vede nello studio solo le sue icone.
- I limiti li applica il server, confrontando il sito prima e dopo ogni modifica. Prima di salvare controlla anche tutto il documento: id, indirizzi, tipi dei campi e proprietà animabili.
- Password con scrypt (parametri OWASP), verifica in due passaggi con app e codici di riserva, blocco dopo 8 tentativi in 15 minuti. Un browser da cui sei già entrato ha un conteggio suo, così chi prova a caso non può chiuderti fuori. Per attivare la verifica in due passaggi serve la password.
- Cookie `__Host-`, HttpOnly, Secure, SameSite=Strict: vale solo sul sottodominio, non è leggibile da JavaScript, scade dopo 24 ore senza uso e comunque dopo 14 giorni. Esci chiude la sessione anche sul server. Eliminare un utente o cambiare password chiude subito tutte le sue.
- Il titolare è chi sta in `CMS_OWNER_EMAIL`. Per consegnare il sito a un'altra persona cambia email e `CMS_PASSWORD` nelle variabili: al primo accesso diventa titolare lei, e può togliere chi c'era prima.
- Aggiungere, reimpostare, togliere persone o cambiarne i permessi richiede di nuovo la password.
- **Link temporanei**: durano da 1 ora a 30 giorni, si revocano in un clic e chi era dentro esce subito. Nell'archivio resta solo l'impronta del codice. Il codice sta dopo il `#`, quindi non finisce nei log del server, e serve premere "Entra": l'anteprima di una chat non consuma un link valido una volta sola. Non danno mai accesso completo, permettono di caricare solo immagini e video, e si spengono se chi li ha creati perde l'accesso completo.
- **AI**: dal computer carica solo immagini, video e font da progetto, Scrivania, Download, Immagini e Filmati (PDF solo dal progetto), mai JSON o ZIP. Altre cartelle: `CMS_UPLOAD_DIR`.
- **In locale** senza password lo studio risponde solo a questo computer. Per aprirlo dal telefono in rete imposta `CMS_OWNER_EMAIL` e `CMS_PASSWORD`.
- **Server tuo**: il limite dei tentativi legge l'ultimo indirizzo di `X-Forwarded-For`, quello scritto dal tuo proxy. Se il proxy usa un'altra intestazione, indicala in `CMS_IP_HEADER`.
- I file si controllano dal contenuto, non dal nome. Gli SVG con codice vengono rifiutati, e gli altri serviti in modo che non possano eseguire nulla.
- Tabelle Supabase senza policy: dal browser non si legge niente, passa tutto dal server.
- In Account e accessi, **Persone** elenca gli account: clicca il nome per cambiare nome e permessi, disconnettere i suoi dispositivi, dargli una nuova password, vedere cosa ha fatto o togliergli l'accesso.
- In Account e accessi, Attività trovi il registro di accessi, link, pubblicazioni e persone.
- Il blocco Codice inserisce HTML vero nel sito: lo può inserire solo un Admin. Incolla solo codice di cui ti fidi.

- **Password dimenticata**: il link nell'email vale 30 minuti e una volta sola. La pagina risponde sempre allo stesso modo, così nessuno scopre quali email hanno un account. Cambiare password chiude tutte le sessioni e non salta la verifica in due passaggi.


### Passkey

In Account e accessi, **Il mio accesso**, aggiungi una passkey: da quel momento entri con impronta, volto o PIN del dispositivo, senza password e senza codice dal telefono. Vale solo sul dominio dello studio, quindi un sito che lo imita non la può usare. Se cambi dominio ne serve una nuova.

La password resta, per le azioni delicate e come riserva. Chi la reimposta via email, o la riceve da un Admin, riparte senza passkey: così nessuno mantiene un accesso aggiunto di nascosto.

### Primo accesso, email e Google

Il modo più comodo è un comando solo, dalla cartella del sito:

```
npm run cms:accesso -- --email tu@esempio.it --studio https://cms.esempio.it
```

La prima volta crea `~/.patchwork/accesso.env`, con i passaggi per Resend e Google scritti dentro: incolli lì le chiavi, una volta sola per tutti i tuoi siti. Poi rilancialo: prepara `.cms/variabili.env` (fuori da git) con tutto ciò che serve a questo sito, `CMS_SECRET` compresa, e dice come portarlo sul tuo hosting. `--prova` manda un'email di prova all'Admin. `--aggiorna` riprende le chiavi comuni se le hai cambiate. Se consegni il sito a un cliente, conviene che usi chiavi sue.

L'email serve per il primo accesso del titolare, per gli inviti e per chi dimentica la password. Con email o Google `CMS_PASSWORD` non serve.

### Entra con Google

Un progetto Google basta per tutti i siti. In [Google Cloud, Client](https://console.cloud.google.com/auth/clients) crea un client "Applicazione web", poi per ogni sito aggiungi tra gli URI di reindirizzamento `https://<indirizzo dello studio>/api/cms/login-google`. Se lo studio sta su `/studio`, l'indirizzo è quello del sito: `https://esempio.it/api/cms/login-google`. Le variabili sono `CMS_GOOGLE_ID` e `CMS_GOOGLE_SECRET`. Quando hai finito, in Pubblico pubblica l'app: si leggono solo nome ed email.

- Entra solo chi è già in Account e accessi. Il ruolo lo decidi lì.
- La prima volta conta l'email, se è Gmail o di un dominio gestito con Google. Poi conta l'account, anche se cambia email. Per gli altri indirizzi si entra la prima volta con la password o con il link, e si collega Google da Il mio accesso.
- La verifica in due passaggi dello studio, se attiva, si chiede comunque.
- Chi non ha una password conferma le azioni delicate rientrando con Google: vale 15 minuti.

### Con una casella che hai già

Imposta due variabili:

```
CMS_MAIL_USER=tu@gmail.com
CMS_MAIL_PASSWORD=password per le app
```

- **Gmail, iCloud, Yahoo**: serve una "password per le app", che si crea nelle impostazioni di sicurezza del tuo account. Quella normale viene rifiutata.
- **Libero, Virgilio, Aruba, Zoho, Fastmail, GMX**: il server si trova da solo.
- **Una casella del tuo dominio**: aggiungi `CMS_MAIL_HOST`, es. `smtps.aruba.it`, oppure `smtp.nomedominio.it:587`. Il collegamento è sempre cifrato.
- **Con un servizio di invio**: `CMS_MAIL_KEY` e `CMS_MAIL_FROM` (es. `Studio <studio@nomedominio.it>`). Resend, Brevo e SendGrid si riconoscono dalla chiave.
- **Un servizio tuo**: `CMS_MAIL_URL`.
- **Su Cloudflare** puoi usare anche Email Service, che richiede il piano Workers a pagamento: verifica il dominio, aggiungi a `wrangler.jsonc` `"send_email": [{ "name": "EMAIL" }]` e imposta solo `CMS_MAIL_FROM`.

Le caselle Microsoft personali non accettano più questo tipo di invio. L'indirizzo dello studio si ricava da `CMS_HOST`, da Vercel o da Netlify; altrove imposta `CMS_STUDIO_URL`. **Mandami una prova**, in Il mio accesso, controlla che tutto funzioni.

Con Cloudflare Access non serve: dell'accesso si occupa Cloudflare.

## Pubblicazione

Pubblica mostra cosa cambia rispetto al sito online. Puoi mandare online tutto, solo la pagina aperta o le parti che spunti: pagine, voci, componenti, stile, impostazioni, lingue. Se una parte ne richiede un'altra (un componente nuovo, una collezione nuova) viene aggiunta e te lo dice. Il resto rimane in bozza.

**Programma** pubblica a un orario, fino a un anno dopo. Esce la versione di quando l'hai programmata: quello che cambi dopo resta in bozza. Se intanto pubblichi a mano le stesse parti, la programmazione le lascia stare. Le trovi in Versioni, dove si annullano.

**Confronta con online**, in basso nel canvas o accanto a ogni pagina quando pubblichi, mostra la stessa pagina com'è online e com'è in bozza, nello stesso punto. I riquadri segnano cosa è nuovo, modificato, spostato o eliminato. Spazio passa da una versione all'altra, le frecce da una differenza all'altra.

Non serve un cron. La nuova versione appare con le prime visite dopo l'orario, di solito entro uno o due minuti. Per averla più puntuale chiama `POST /api/cms/tick` con le intestazioni `Authorization: Bearer <CMS_TOKEN>`, `x-cms: 1` e `x-cms-client: mcp` da un servizio a orario.

## Backup e copia locale

- **Dallo studio**: Impostazioni, Backup. Scarichi uno zip con bozza, versione online, immagini, video e font. Il ripristino torna in bozza, ricarica i file che mancano e si può annullare.
- **Dal computer**, con lo stesso `CMS_TOKEN` del sito online in `.env.local`:

```
npm run cms:backup -- https://cms.nomedominio.it   # uno zip in backup/, tiene gli ultimi 10 (--keep 30)
npm run cms:pull   -- https://cms.nomedominio.it   # porta qui il sito online, per lavorarci con npm run dev
```

Il primo si può mettere a orario (cron, Utilità di pianificazione). Il secondo mette da parte i contenuti locali in `backup/` prima di sostituirli, e non modifica mai il sito online. Se lo studio è dietro Cloudflare Access imposta anche `CF_ACCESS_CLIENT_ID` e `CF_ACCESS_CLIENT_SECRET`.

Nel backup non ci sono utenti, password, chiavi, registro né programmazioni. Contiene la bozza: tienilo dove tieni gli altri file di lavoro.

## Limiti da conoscere

- Il sito intero sta in un solo documento: fino a 4 MB di contenuti, 2 MB su Cloudflare. Provato con 5000 elementi, 100 pagine e 500 articoli (1,15 MB). Le collezioni arrivano a 2000 voci.
- Togliere un file dalla libreria non lo cancella dallo storage: le versioni precedenti e i backup potrebbero usarlo ancora.
- Se due persone pubblicano nello stesso istante parti diverse, su hosting con più server può restare online solo l'ultima. L'altra è ancora in bozza: ripubblicala.
- Le pagine pubbliche hanno solo le regole di base della Content Security Policy (niente plugin del browser, niente `<base>` esterni, niente cornici da altri siti). Quella sugli script no, perché dipende da cosa incorpori (mappe, video, statistiche). Se il sito non usa servizi esterni, aggiungila in `next.config.ts`.
- Si tengono le ultime 30 versioni. Per conservarne di più usa i backup.

## Immagini e video

La conversione avviene nel browser di chi carica, quindi non pesa sull'hosting.
- JPG e PNG diventano **WebP**, con versioni a 480, 960 e 1600 px. Nei tuoi componenti arrivano pronte: `<img src={image.src} srcSet={image.srcSet} sizes="50vw" alt={image.alt ?? ''} />`.
- MP4 e MOV diventano **WebM** (VP9, max 1920 px) con copertina. L'MP4 resta come riserva per gli iPhone meno aggiornati. Serve Chrome o Edge; altrove un MP4 si carica com'è.
- Un video che parte da solo resta fermo, con i comandi, per chi ha "riduci movimento" attivo nel sistema.
- I video lontani si scaricano solo quando ci si avvicina.
- Dall'MCP converte `sharp`, e `ffmpeg` per i video se è installato sul computer.

**Punto focale**: nei File, o sotto l'immagine in Contenuto, clicca sul soggetto. Resta visibile quando la foto viene ritagliata, in tutte le pagine che la usano. Vale anche nelle sezioni scritte a codice, senza modificarle: il CMS aggiunge una regola CSS che non pesa, quindi un `object-position` già scritto nel tuo CSS o nello stile dell'elemento vince. Con `next/image`, che riscrive l'indirizzo, usa `style={{ objectPosition: image.focus }}`.

## Testo formattato e tipografia

Nei campi con `rich: true` si selezionano le parole e si formattano nella pagina. Il componente riceve già gli elementi pronti: scrivi `{title}` e basta. Tipizzalo come `ReactNode`, non come `string`.

Nel documento il testo resta leggibile: `**grassetto**`, `*corsivo*`, `[link](page:id)`, `[parole]{c=--accento w=600 a=page:id}` (b, i, u, s, a link, c colore, h evidenziatore, f font, w peso, z corpo).

Clicca un testo e cambi font, peso, corpo, interlinea e spaziatura, dalla barra sopra il testo o dalla scheda Stile. Senza parole selezionate cambia tutto il testo; in un elenco cambia lo stesso testo in ogni voce. Il menu dei pesi mostra solo quelli che il font ha davvero.

I font si scelgono in Design, Tipografia o da qualsiasi testo: tutto il catalogo Google Fonts, oppure un tuo `.woff2`. Quelli di Google vengono copiati nel sito, così chi lo visita non contatta Google. Se il tuo codice carica già un font con `next/font`, continua a funzionare: è la variabile nella palette a decidere quale si usa.

La scala tipografica vale per i tag `h1`…`h6`, `small` e per il testo base. Nel codice non impostare corpo e interlinea dei titoli, oppure usa le variabili: `--h1-size`, `--h1-line`, `--h1-weight`, `--h1-space`, e così per `h2`, `lead`, `p`, `small`.

## Pagine

Le sottopagine pendono dalla loro pagina con una linea. Trascina una pagina sopra un'altra per farne una sottopagina, o tra due per riordinarle: mentre la sposti leggi dove andrà e il nuovo indirizzo. Nel Navigator funziona allo stesso modo con sezioni, elementi e voci degli elenchi; i testi fissi di una sezione a codice restano dove li mette il codice.

Il pannello Pagine le divide in tre gruppi.

**Statiche.** La gerarchia è quella degli indirizzi: `/servizi/loghi` sta sotto `/servizi`. Trascini una pagina sopra un'altra per annidarla. Indirizzo, sottopagine e reindirizzamenti si aggiornano insieme, e i link interni non si rompono perché puntano alla pagina, non all'indirizzo.

**Di collezione.** Una collezione è un elenco di voci con gli stessi campi (articoli, progetti, prodotti). Disegni una pagina modello sola: ogni voce la riempie e ha il suo indirizzo, es. `/blog/nome-articolo`.
- Nelle proprietà di un elemento, "Collega a un campo" prende il valore dalla voce. Un clic sul testo nella pagina modifica la voce, non il modello.
- "Elenco di collezione" (pannello Aggiungi) mostra le voci in qualunque pagina: disegni la prima, le altre la seguono.
- Anche le tue sezioni a codice possono riempirsi da una collezione: seleziona la sezione, poi "Riempi da una collezione" sul campo elenco. Il componente riceve lo stesso array di prima.
- Nel titolo e nella descrizione SEO del modello i campi si scrivono tra graffe: `{$name}`, `{estratto}`.
- Le voci in bozza non compaiono nel sito, nella ricerca e nella sitemap.
- Le voci stanno nello stesso documento del sito: conta su qualche centinaio di voci. Su Cloudflare il limite è di circa 2 MB di testi in tutto.

**Di utilità.** 404 (risponde davvero 404), Ricerca (indice già nella pagina, nessun servizio esterno) e Manutenzione, che copre tutto il sito finché è attiva. La 404 usa `app/not-found.tsx`: se ne hai già una tua, l'installer non la tocca.

## SEO, AEO e GEO

Il pannello ha quattro schede. Tutto esce dal documento del sito: non ci sono file da scrivere a mano.

- **Google.** Titolo, descrizione, immagine, canonico, tipo di contenuto. I dati strutturati (schema.org) si compilano da soli: sito, chi c'è dietro, percorso, articoli, servizi, prodotti, domande e risposte. Descrivono solo ciò che nella pagina si vede. Se il tuo codice ne scrive già di suoi, toglili per non averli doppi.
- **Risposte (AEO).** Un controllo per pagina: titolo principale, apertura che risponde subito, titoletti, domande. Il blocco "Domande e risposte" è già pronto, e si può riempire da una collezione.
- **AI (GEO).** Chi siete, quali robot delle AI possono leggere il sito (ricerca, letture chieste da una persona, addestramento) e `llms.txt`.
- **Sitemap.** `/sitemap.xml` con date, immagini e lingue; `/robots.txt` con i percorsi vietati.

Da sapere:
- Google dichiara che per le sue risposte AI non servono né `llms.txt` né dati strutturati speciali: contano contenuti utili e una buona SEO. `llms.txt` può servire ad altri strumenti.
- Da maggio 2026 Google non mostra più le FAQ a tendina nei risultati. Le domande restano utili a chi legge.
- `robots.txt` è una richiesta, non un blocco. Le risposte AI di Google si regolano da Search Console.
- Su Cloudflare, Security, Settings ha regole sue per i robot AI: valgono prima di `robots.txt`.
- Dopo la prima pubblicazione inserisci la sitemap in Google Search Console e Bing Webmaster Tools.

Se il sito aveva già `app/sitemap.ts` o `app/robots.ts`, l'installer non li tocca: per avere quelli nuovi eliminali e rilancialo.

## La lingua di Patchwork

Menu e messaggi seguono la lingua principale del sito (Impostazioni, Sito). L'installazione la ricava dai testi, non da `<html lang>`, che spesso è rimasto quello del modello. Ci sono italiano, inglese, francese, spagnolo e tedesco; con un sito in un'altra lingua lo studio è in inglese. Ognuno può scegliere la sua in Account e accessi, Il mio accesso: vale per quel browser e non cambia il sito.

**Siti in più lingue.** L'installazione le riconosce dai file delle lingue (`messages/it.json`, `locales/en/`), dall'elenco `locales` nella configurazione o dai testi scritti in due lingue. Allora chiede qual è la principale, prima di toccare qualunque file. Fuori da un terminale non può chiedere: si ferma e dice quali sono, e la risposta si dà con `--lingua it`. La stessa opzione vale anche quando la lingua riconosciuta non è quella giusta.

Per aggiungerne una: un file in `cms/lingue`, con le stesse chiavi di `en.json`, una riga in `LINGUE` (`cms/core/lingua.ts`) e `npm run studio:build` nel kit.

## Lingue e traduzione

Il pannello Lingue aggiunge una lingua al sito. Design, immagini e link restano unici: si traducono solo le parole. La lingua vive su `/en/…`, anche con indirizzi tradotti, e resta nascosta finché non la metti online.

Per tradurre tutto il sito ci sono due strade:
- **Dallo studio**, con "Traduci tutto il sito". Serve `CMS_AI_KEY`, una chiave API di Claude (il costo va sul tuo account), oppure un altro fornitore con `CMS_AI_URL` e `CMS_AI_MODEL`. La chiave resta sul server.
- **Da Claude Code**, con `/cms-traduci en`. Non serve nessuna chiave in più.

In entrambi i casi il lavoro va una pagina alla volta, con il suo contesto e il glossario. Un controllo automatico rifiuta le traduzioni che perdono link, formattazione o segnaposto e le fa correggere; poi c'è una rilettura. Dallo studio un solo Annulla toglie tutta la traduzione.

- Per correggere a mano scegli la lingua in alto e clicca i testi nella pagina, oppure usa l'elenco nel pannello.
- Se cambi un testo originale, la sua traduzione resta e viene segnata "da rivedere".
- Le pagine tradotte per meno di due terzi si possono visitare, ma non vengono proposte a Google in quella lingua.
- `hreflang`, sitemap, dati strutturati e ricerca seguono la lingua. Cambiare un indirizzo tradotto lascia un reindirizzamento.
- Il blocco "Scelta della lingua" è il menu per chi visita. In una navigazione scritta a codice usa `useLanguages()` da `cms/runtime/languages.ts`.
- I testi scritti nel codice ("Menu", "Chiudi") non si traducono: falli diventare campi del blocco.
- Ogni lingua aggiunge circa il peso dei testi al documento: su Cloudflare il limite resta 2 MB in tutto.

## Lavorare in più persone

Più persone possono modificare insieme. In alto vedi chi c'è: un clic ti porta dove sta lavorando. Nella pagina, il riquadro col nome mostra cosa ha selezionato, tratteggiato mentre scrive.
- Le modifiche degli altri arrivano in 1-2 secondi. Cambi diversi si sommano. Se due persone cambiano lo stesso valore, resta l'ultimo salvato.
- Annulla riporta indietro solo le tue modifiche, non quelle degli altri.
- Un testo su cui qualcuno sta scrivendo è occupato finché non ha finito.

Non serve configurare nulla: lo studio chiede al server cosa è cambiato, senza WebSocket, quindi funziona su ogni hosting. Su Cloudflare ogni persona attiva con altri vale circa 3000 richieste l'ora: per studi molto affollati conviene il piano a pagamento.

## File

Cartelle e sottocartelle, senza limiti di livelli. Spostare un file non cambia il suo indirizzo, quindi nessuna pagina si rompe.

- **A sinistra le cartelle, a destra i file.** Clicca una cartella e a destra vedi solo i suoi file, sottocartelle comprese. Clicca un file per i dettagli; la freccia in alto torna all'elenco.
- **Trascina** i file sulle cartelle, una cartella dentro un'altra, o i file dal computer direttamente su una cartella.
- **Più file insieme**: spunta quelli che vuoi, o ⇧ clic per un intervallo. Sopra l'elenco compaiono Sposta in e Togli; quelli usati nelle pagine restano.
- **Cerca** nella cartella aperta, o in tutta la libreria da Tutti i file, filtra per tipo o per **Non usati**, passa da griglia a elenco.
- **Nei dettagli**: punto focale, nome, cartella, testo alternativo (vedi sotto).
- L'importazione di un sito porta qui le foto di `public/`, con le stesse cartelle.
- Via MCP: `move_files` (crea da solo le cartelle che mancano), `move_folder`, `delete` con `folder`.

**Che foto ci vuole.** Scegliendo un'immagine nella pagina, nella scheda Contenuto trovi formato e pixel consigliati per quel posto, misurati dalla pagina sul dispositivo aperto, e come sta la foto che c'è: perfetta, sfocata, tagliata e di quanto. È un consiglio: si carica qualsiasi file.

## Testi alternativi delle immagini
**Immagini**, sotto File, è una tabella larga accanto alla barra: una riga per foto, con testo alternativo, misure, peso e dove compare. In alto le schede (senza testo, da rileggere, non usate…), la ricerca e + per caricare. Clicca una riga e i dettagli si aprono a destra; con le caselle lavori su più foto insieme.

- Il testo si scrive **una volta sola**, sul file, e vale ovunque compaia la foto, anche nelle parti disegnate dal codice importato. Dentro un elemento puoi scriverne uno solo per quel posto.
- La stessa foto in più misure (`foto-512.webp`, `foto@2x.png`) conta come una. Le anteprime sfocate (`foto-blur.webp`) restano fuori.
- **È decorativa**: sfondi e ornamenti restano senza testo di proposito, e il Controllo non li segnala più.
- **Sostituisci** cambia una foto in tutto il sito. Quella di prima resta nei file.
- Con più lingue, i testi entrano tra quelli da tradurre, nel gruppo Immagini.

Farli scrivere all'AI:
- **Dallo studio**: "Scrivi i testi che mancano", o una foto alla volta. Serve `CMS_AI_KEY`, con un modello che legge le immagini. All'AI arriva una copia piccola della foto (768 px al massimo), con nome del file, pagina e parole vicine. Restano segnati "Da rileggere" finché non li approvi o li correggi; un solo Annulla toglie tutto il lavoro.
- **Al caricamento**: Impostazioni, Immagini e video, "Scrivili con l'AI quando carico". Di partenza è spento.
- **Da Claude Code**, con `/cms-alt`. Non serve nessuna chiave in più.

Sono in bozza come il resto: vanno online con Pubblica, alla voce Immagini. Le foto disegnate su canvas, WebGL o come sfondo CSS non hanno un posto dove mettere il testo.

## Accessibilità

In **Controllo**, "Controlla questa pagina" misura la pagina aperta così com'è disegnata, prima a computer e poi a 834, 667 e 390 px.

- **Contrasto**: 4,5 a 1 per i testi e 3 a 1 per quelli grandi, come chiede la norma WCAG 2.2 al livello AA. Propone il colore più vicino che si legge. Se è un colore della palette lo cambi da lì con un clic, e cambia ovunque.
- **Sopra foto e sfumature** il contrasto cambia da punto a punto: questi testi li segnala con un punto di domanda, da guardare a occhio.
- **Nel codice**: link e pulsanti senza nome, campi senza etichetta, immagini senza `alt`, clic che la tastiera non raggiunge, titoli che saltano un livello, lingua mancante, zoom bloccato. "Copia la richiesta per Claude Code" prepara il testo con i punti esatti.

Un controllo automatico trova solo una parte dei problemi: non certifica che il sito sia a norma. Prova anche a usarlo con il solo tasto Tab. Controlla una pagina alla volta, nello stato in cui la vedi: menu e finestre chiusi vanno aperti e controllati a parte nel sito.

## Contatti

Telefono, email, WhatsApp, indirizzo e social si scrivono una volta sola in Contatti e link. Quando ne cambi uno cambiano tutti i link che lo usano, e anche il numero o l'email scritti nelle pagine.

- **Nei link** scegli "Contatto del sito", sia sui pulsanti sia sulle parole selezionate.
- I campi dipendono dal sito: compaiono i contatti già scritti nei link, ognuno con la sua etichetta e il suo campo. **Importa dal sito** li collega tutti; gli altri li aggiungi con un clic.
- L'elemento **Contatti** (in Aggiungi) li mostra tutti insieme.
- Telefono, email e social finiscono da soli nei dati per Google e per le AI, se non li hai già scritti in Visibilità.
- Via MCP: `set_contact` e `delete_contact`. In un link si usa `contact:id`.

## Strumenti dello studio

Impostazioni, Strumenti: scegli quali strumenti vedere (assistente, collezioni, componenti, interazioni, lingue, gestione link, plugin, statistiche, pubblicazioni programmate). Con "Si adatta", attivo nei siti nuovi, ognuno compare quando il sito inizia a usarlo. Spegnerne uno non toglie nulla dal sito, e i pannelli di collezioni e lingue si scaricano solo se li apri.

## Aggiungere voci con lo stesso layout

Scegli una voce in una griglia o in una riga e premi il **+** sul suo bordo inferiore (oppure Sotto, nella scheda Contenuto, ⇧Alt ↓). Sotto compare una copia con lo stesso layout, e le voci accanto non si muovono. Per metterla di lato usa Accanto. Via MCP: `add_below`.

- **Incolla un elenco** (Elenco, nella scheda Contenuto): ogni riga copiata da un documento, una chat o un foglio di calcolo diventa una voce, fino a 100. Capisce "Titolo: testo", "Titolo - testo", i blocchi separati da una riga vuota, le celle e le tabelle con `|`. Prima di aggiungere vedi come è stato letto. C'è anche negli elenchi delle sezioni a codice, dentro Impostazioni.
- **Elenchi dentro una sezione** (domande frequenti, link del menu, prodotti): clicca una voce, poi **+** per aggiungerne una subito dopo. Il cursore è già nel primo testo, Tab passa al successivo. Con la sezione scelta, + aggiunge in fondo. Canc toglie la voce, ⌘D la duplica, la maniglia o Alt ↑ ↓ la spostano. Una voce lasciata vuota non arriva sul sito. Funziona con ogni campo `list` che ha `data-field` sui testi. Via MCP: `edit_list`.
- **Trascina**: prendi la maniglia a puntini sotto l'elemento scelto. La linea blu mostra dove cade: accanto a una voce, sopra o sotto. Esc annulla.
- **Colonne**: da 1 a 6 con un clic. Da computer adatta anche tablet e telefono; con un altro dispositivo aperto cambia solo quello.

## Immagini nel layout

Il posto lo decide il layout, la foto si cambia:

- **Sostituire**: lascia una foto dal computer, o dal pannello File, sopra un'altra. Oppure doppio clic. Se ne lasci più di una, le altre riempiono i segnaposto vuoti che seguono.
- **Scambiare**: trascina una foto sopra un'altra. Colonne, misure e ritaglio restano di ogni posto. Verso il bordo di una foto, invece, l'elemento si sposta lì (solo per gli elementi del CMS, non dentro le sezioni a codice).
- **Copia senza foto** (scheda Contenuto) ripete una sezione con lo stesso layout e i segnaposto. In Pagine, Duplica senza foto fa lo stesso con una pagina intera: comodo per un nuovo progetto di portfolio.
- **Schermate con segnaposto** (Aggiungi): una schermata progetto e una griglia già impaginate.

Nelle sezioni a codice le foto si riconoscono da sole quando l'`<img>` usa il valore del campo. Per far accettare foto anche al segnaposto metti `data-field` su entrambi:

```tsx
{p.image.src ? <img src={p.image.src} alt={p.image.alt} data-field={`items.${i}.image`} /> : <span className="vuoto" data-field={`items.${i}.image`} />}
```

Un segnaposto rimasto vuoto non compare sul sito pubblico, se il componente non lo disegna da sé. Via MCP: `list_images`, `set_image`, `swap_images`, `insert_screen`, `duplicate` e `duplicate_page` con `empty`.

## Assistente e lavoro agentico

Un solo catalogo di strumenti, in `cms/core/agent.ts`, copre quello che lo studio sa fare. Lo usano in due:

- **Assistente nello studio** (prima icona a sinistra): chiedi in parole tue. Legge la pagina aperta, sa quale elemento hai scelto, fa più passi da solo e si corregge se uno non riesce. Ogni passo è cliccabile, Ferma lo interrompe, Annulla tutto toglie l'intera richiesta, Confronta mostra le differenze con il sito online. Serve `CMS_AI_KEY`: la chiave resta sul server e il costo va sul tuo account. Limite: 200 passi ogni dieci minuti a persona, traduzioni comprese.
- **MCP** (Claude Code e altri client): gli stessi strumenti, più file dal computer, traduzioni e pubblicazione. Non serve `CMS_AI_KEY`.

Regole uguali per tutti e due: si lavora sulla bozza, niente codice HTML, niente account, e un gruppo di passi riesce tutto o non cambia nulla. L'assistente non può pubblicare; l'MCP solo con `CMS_AI_PUBLISH=1`. Chi ha il design bloccato può chiedere solo modifiche ai contenuti. Gli ospiti e chi ha la sola visione non lo usano. Al fornitore del modello arrivano i contenuti del sito che servono alla richiesta.

Per aggiungere uno strumento basta una voce in `agent.ts`: compare in entrambi. Un test controlla che ogni operazione dello studio ne abbia uno.

## Font e stili globali

In Design, scheda Tipografia:

- **Font del sito**: i ruoli (Titoli, Testi). Cambi il ruolo e cambia ovunque, codice compreso.
- **Font in uso**: tutti i font presenti e dove compaiono. **Sostituisci** ne cambia uno con un altro in palette, stili, elementi e singole parole.
- **Niente salti**: per i font salvati nel sito lo studio misura il carattere e adatta Arial o Times, che si vedono finché non arriva. Vale per i font aggiunti da adesso: per quelli di prima, caricali di nuovo.
- **Carica un font**: WOFF2, WOFF, TTF o OTF, anche trascinati. Più file della stessa famiglia diventano un font solo; peso e corsivo si leggono dal nome e si correggono lì. WOFF2 è il più leggero.
- **Stili globali**: H1, H2, Paragrafo e gli altri, con quante volte compaiono nella pagina aperta. Se il sito ha già le sue misure nel codice, "Usa gli stili del sito" le legge su computer, tablet e telefono e le porta qui senza cambiare nulla a schermo.

Corpo, interlinea e spaziatura hanno ognuno la sua unità. Cambiandola la misura a schermo resta la stessa. I valori più tenui sono quelli già attivi nella pagina, che arrivano dal codice o da uno stile.

Via MCP: `add_font`, `replace_font`, `set_type_style`, `unify_type_styles`.

### Colori da unificare

In Design, scheda Palette, **Da unificare** raccoglie i colori che a occhio quasi non si distinguono. Scegli quello che vale: gli altri ne prendono il valore in tutto il sito, codice compreso, perché le variabili restano dove sono. **Separa**, dal colore che vale, li riporta com'erano; **Lascia diversi** toglie la segnalazione. Un colore unito non compare più tra quelli da scegliere.

Via MCP: `site_overview` li elenca in `coloriSimili`, `unify_colors` li unisce e li separa.

## Google e Pixel

Impostazioni, Google e Pixel. Incolla il codice o tutto lo script: resta solo l'identificativo.

- **Search Console**: il tag di verifica entra in ogni pagina. Poi pubblica e premi Verifica.
- **Analytics, Tag Manager, Google Ads, Pixel di Meta e di TikTok.**
- **Consenso**: il banner compare solo se c'è qualcosa da chiedere (questi servizi, o le statistiche con consenso). Prima del sì non parte nessuna richiesta verso Google, Meta o TikTok. Chi visita accetta tutto, rifiuta tutto o sceglie tra Statistiche (Analytics) e Marketing (Tag Manager, Ads, Pixel). Se il browser chiede di non essere tracciato (Global Privacy Control), il banner non insiste e vale come un no. Chi aveva risposto al vecchio banner vede la nuova domanda una volta. La scelta vale sei mesi, e un link con destinazione `#cookie` la riapre: un pulsante lo aggiunge al piè di pagina. Chi ritira il consenso perde anche i cookie già scritti. Spegnilo solo se il consenso lo chiede già un altro servizio.
- **Aspetto del banner**: posizione, colori della palette, forma dei pulsanti, font, misure, ombra e testi per ogni lingua, con l'anteprima nella pagina. Rifiuta resta sempre uguale ad Accetta e nessuna casella parte spuntata.
- **Per ogni pagina**, nel pannello SEO: se è indicizzata, dati strutturati, velocità e risultati di ricerca, ognuno con il suo strumento di Google. E l'evento da segnare all'apertura, per esempio la richiesta di preventivo sulla pagina di ringraziamento.

Questi codici li può impostare solo un Admin: né l'AI né gli altri ruoli. Informativa e testi falli controllare a chi segue la privacy.

## Dashboard e statistiche

La Dashboard è la prima icona della barra a sinistra, sopra Aggiungi. Si può nascondere da Impostazioni; chi entra con un link temporaneo non la vede.

Dicono come viene usato il sito, senza servizi esterni. Il pannello ha Panoramica, Pagine (fin dove si arriva e quanto si resta su ogni sezione), Clic, Moduli, Obiettivi, Mappa sopra la pagina online e Vista del cliente. Occupano tutto lo spazio di lavoro, anche sul telefono; un clic su una riga chiude le statistiche e porta all'elemento nella pagina.

**Non partono da sole.** La prima volta che apri la Dashboard il pannello spiega cosa si conta e chiede come iniziare: sempre attive, solo dopo il consenso, oppure non ora. Fino ad allora il sito non raccoglie nulla. La scelta si cambia da Raccolta e vale dopo aver pubblicato.

| | Di base | Dettagliate, solo con il consenso |
| --- | --- | --- |
| Cosa | Pagine viste, arrivi, provenienza, dispositivo, sezioni raggiunte e tempo, clic, clic ripetuti e a vuoto, moduli visti, iniziati e inviati | Visitatori unici e di ritorno, percorsi, punto esatto dei clic, campo in cui ci si ferma |
| Sul dispositivo | Niente cookie, niente salvataggi, nessun codice | Un codice casuale, `cms-visita` nel localStorage |
| Durata | 24 mesi | 90 giorni, oppure 30 o 180 |

- **Mai registrati**: cosa si scrive nei campi, indirizzo IP, video della visita. L'indirizzo serve solo, in memoria e per dieci minuti, a fermare chi manda messaggi a raffica.
- **Arrivi, non visitatori**: senza riconoscere le persone, chi torna conta di nuovo. Chi blocca gli script non si vede. 
- **Le tue visite non contano**: chi apre lo studio riceve un segno nel browser (`cms-mio`, senza dati), valido anche sul sito se lo studio è su `cms.nomedominio.it`. Per il telefono basta aprire lo studio una volta da lì. Si spegne da Raccolta. Con lo studio su un dominio diverso dal sito non funziona.
- **Chi cambia idea** dal link `#cookie` perde il codice nel browser e, sul server, le visite già arrivate.
- **Permessi**: Admin e SEO le vedono intere. Gli altri ruoli ricevono dal server solo cinque numeri e una frase, gli ospiti niente. L'AI legge le somme e gestisce gli obiettivi, ma non può cambiare cosa si raccoglie né il banner.
- **Moduli**: si riconoscono da soli. `data-cms-form="preventivo"` sul `<form>` dà il nome. `data-cms-done` sul messaggio di conferma dice che l'invio è riuscito: senza, si contano i tentativi e il pannello lo scrive. Di Typeform, Tally, Jotform e Google Forms si vede solo quante volte compaiono.
- **Consenso chiesto da un altro servizio**: quando la persona risponde, avvisa la pagina con `dispatchEvent(new CustomEvent('cms-consent', { detail: { stats: true, ads: false } }))`.
- **Quanto scrive**: circa 10 contatori per pagina vista, in una sola istruzione. Il piano gratuito di Cloudflare D1 permette 100.000 righe scritte al giorno e oltre blocca tutto il database, studio compreso. Per questo le statistiche si fermano da sole a 70.000, circa 7.000 pagine viste al giorno, e il pannello lo dice. Con il piano a pagamento imposta `CMS_STATS_MAX=0` per togliere il limite. Su Supabase conta lo spazio: circa 150 byte per contatore, e i contatori uguali dello stesso giorno si sommano.

È uno strumento, non un parere legale. Anche il livello di base va descritto nell'informativa: prima di usarlo sui siti dei clienti fallo verificare a chi segue la privacy.

## Pannello a destra e interazioni

In testa c'è **Modifichi**: tutta la sezione, oppure una sua parte (il titolo, il nome in ogni voce di un elenco). Vale per tutte e tre le schede: Contenuto, Stile, Interazioni. Passando su una voce del menu la parte si illumina nella pagina; se clicchi un testo nella pagina è già scelto.

Interazioni:
- Scegli quando si muove: al caricamento, quando entra in vista, seguendo lo scroll, col mouse sopra, al clic.
- **Tempi**: trascina una barra per dire quando parte, il suo bordo destro per dire quanto dura. Oppure scrivi i secondi, o usa le frecce (con Maiusc cambi la durata). **Passo** aggiunge un movimento successivo; le barre si possono sovrapporre.
- **Curva**: otto curve di GSAP pronte, due maniglie per ritoccarle, o il valore scritto a mano (`power3.out`, `back.out(1.7)`, `0.16,1,0.3,1`, `cubic-bezier(…)`).
- Con lo scroll la durata la decide chi scorre: le barre dicono la proporzione tra i passi.
- Se il codice del sito anima già quell'elemento all'entrata, vince l'interazione dello studio, solo su quell'elemento.

Via MCP: `set_motion`, con `part` per animare un solo campo (es. `title`, `items.*.name`).

## Impostazioni canvas

Il pulsante con la larghezza, accanto ai dispositivi: dispositivi veri (MacBook, iPhone, iPad, portatili Windows) con le barre del browser e la rotazione, larghezza e scala libere, simulazione del daltonismo e della vista sfocata, zoom del testo, bordi, elementi vuoti, raggi X e spazi. Vale solo nel tuo browser e non tocca il sito.

Colonne, griglia e righelli hanno una sezione loro.

## Griglia e righelli

In Design, scheda Griglia. Si vedono solo nello studio.

- **Colonne e gutter**: colonne, gutter e margine letti dalla pagina, per ogni dispositivo. Se vuoi altri valori scrivili: restano salvati per tutti, e "Rileggi dal sito" torna a quelli della pagina.
- **Griglia** a passo fisso, 8 px o quello che scegli, **righelli** in px o rem, **linee al centro**. Si accendono anche insieme. Tasti: ⇧G colonne, ⇧R righelli.

Anche le sezioni a codice con un elenco in griglia mostrano **Colonne di…** nella scheda Stile: il numero di partenza è quello del codice, e puoi cambiarlo dispositivo per dispositivo.

 I dispositivi simulano le misure, non il motore: Safari si comporta a modo suo, quindi prova anche su un telefono vero.

## MCP

### ChatGPT, Claude e gli altri, sul sito online

In Impostazioni, AI e MCP, scegli l'assistente e premi **Crea indirizzo**. Lo incolli nell'assistente come server MCP senza autenticazione, e ha finito: non c'è un accesso da confermare.

- L'indirizzo è una chiave: chi lo ha lavora sulla bozza con i tuoi permessi. Non metterlo in un file pubblico o su git. Come ogni indirizzo può restare nei registri del tuo hosting.
- Si vede una volta sola. Ognuno si scollega da solo, e smette di valere se cambi password, chiudi gli altri dispositivi, perdi l'accesso o non lo usi per 90 giorni.
- Se il programma permette un'intestazione, puoi usare `/api/cms/mcp` con `Authorization: Bearer` e l'ultimo pezzo dell'indirizzo.
- Con Cloudflare Access gli assistenti sul web non arrivano: dal computer usa `CMS_TOKEN` e un service token.

### Che cosa può fare

| Sì, in bozza | Solo nello studio |
| --- | --- |
| Testi, link, immagini già nel sito, sezioni, colonne, stili, animazioni | Caricare file dal sito online (dal computer del progetto sì) |
| Pagine, indirizzi, reindirizzamenti, SEO, collezioni e voci | Codice HTML |
| Palette, colori simili, scala tipografica, titoli diversi, font | Persone, ruoli, password, accessi |
| Contatti, lingue, traduzioni, obiettivi | Codici di Google e Pixel, banner dei cookie |
| Controllo del sito, statistiche | Ripristino delle versioni e backup |

Non tocca il codice del sito: per quello c'è Claude Code nella cartella del progetto. Esempi: "Nella palette ci sono troppi grigi quasi uguali, uniscili", "Gli H2 hanno tre misure diverse: tieni quella della home".

### Dal computer del progetto


Per visibilità e lingue: `audit`, `set_site`, `set_language`, `set_glossary`, `list_translations`, `save_translations`. Per i testi alternativi: `image_library`, `update_file` e `replace_file`. Comandi pronti: `/cms-visibilita`, `/cms-alt` e `/cms-traduci en`.

Per le statistiche: `get_stats` (solo somme), `set_goal`, `delete_goal`. Esempio: "Quale sezione della home perde più persone?".

Per più modifiche insieme: `batch`. Un passo può usare l'id creato da uno precedente, es. `$1.id`. Per i file: `upload_file` e `update_file` (nome, testo alternativo, punto focale). Per eliminare pagine, componenti, collezioni, colori, font, stili, file e lingue: `delete`.

Per pubblicare: `list_changes`, `publish` (anche solo alcune parti, o a un orario) e `cancel_scheduled`. Serve `CMS_AI_PUBLISH=1`.

Con le collezioni: `create_collection`, `list_items`, `save_item`, `delete_item`, `bind`. Esempio: "Crea la collezione Progetti e aggiungi questi cinque lavori".

`.mcp.json` collega Claude Code al sito in locale. Per lavorare su quello online imposta `CMS_URL`. Le modifiche finiscono in bozza e compaiono nello studio aperto, dove si possono annullare.

## Modificare l'editor

Il codice è in `cms/studio/`. Il cursore dei valori tipografici è adattato da Scrubber di [SmoothUI](https://smoothui.dev) (licenza MIT, © 2024 Eduardo Calvo). Dopo una modifica: `npm run studio:build`.
