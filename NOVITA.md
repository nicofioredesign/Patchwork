# Novità di Patchwork

La versione installata in un sito è in `cms/versione.json`. Per aggiornarlo: `/patchwork aggiorna` in Claude Code.

## 0.12.0

- **Entra con Google**: un clic, senza password. Entrano solo le persone già in Account e accessi. Chi usa un indirizzo Google diverso lo collega da Il mio accesso.
- **Primo accesso e inviti via email.** Il titolare scrive la sua email e riceve il link per scegliere la password: `CMS_PASSWORD` non serve più. Aggiungi una persona e l'invito parte da solo, senza password provvisorie da copiare. Se la posta non funziona resta la password provvisoria.
- **Recupero più corto**: scelta la password nuova sei già dentro. Da Il mio accesso, "Non la ricordo" manda il link anche a chi è entrato.
- **`npm run cms:accesso`** collega Resend e Google una volta sola, per tutti i tuoi siti, e prepara le variabili di ognuno. Con `/patchwork` ti guida Claude. Le chiavi restano sul tuo computer.
- **Pagina d'accesso rifatta** con la barra, i campi e i pulsanti dello studio.

## 0.11.0

- **Patchwork anche in francese, spagnolo e tedesco**, oltre a italiano e inglese: menu, messaggi, email e nomi dati ai colori. Segue la lingua del sito e ognuno può cambiarla per sé.
- **Se il sito è in più lingue, chiede.** L'installazione riconosce i siti bilingui e domanda qual è la lingua principale prima di toccare qualunque file. Con `/patchwork` te lo chiede Claude. Chi installa con uno script passa `--lingua it`.
- In Impostazioni, Moduli ora si chiama **Strumenti**: la stessa parola indicava anche i moduli da compilare. Il pulsante che apre una voce dice Apri.

## 0.10.0

- **Patchwork parla la lingua del sito.** All'installazione legge i testi del sito: se sono in inglese lo studio è in inglese, se sono in italiano in italiano, negli altri casi in inglese. Ognuno può cambiarla per sé in Account e accessi, Il mio accesso, o nella pagina di accesso.
- **Cambia per chi c'è già**: le versioni prima segnavano ogni sito come italiano. Aggiornando, un sito scritto in un'altra lingua viene corretto, anche nell'attributo `lang` delle pagine fatte con lo studio. Se il sito tiene i contenuti online te lo propone Impostazioni, Sito.
- **ChatGPT, Claude, Codex, Gemini, Cursor e VS Code** lavorano sul sito online: in Impostazioni, AI e MCP crei un indirizzo personale e lo incolli. Nessun accesso da confermare. L'assistente ha i tuoi permessi, mai di più, e si scollega con un clic.
- **Colori da unificare**: in Design, Palette, i colori quasi uguali si vedono subito in cima. Scegli quale vale e gli altri lo prendono in tutto il sito, codice compreso. Si può sempre separare. Lo fanno anche gli assistenti collegati.
- **Passkey**: entri con impronta, volto o PIN del dispositivo, senza password.
- **Recupero password da una casella che hai già**: Gmail, iCloud, Yahoo, Libero, Aruba o quella del tuo dominio, con due variabili. Resend non serve più; se vuoi una chiave vanno bene anche Brevo e SendGrid. "Mandami una prova" controlla che funzioni.

## 0.9.0

- **Tecnologie**, in Impostazioni: hosting e archivio di adesso, servizi esterni (statistiche, pixel, video, mappe, font, pagamenti), framework, stile, animazioni e 3D con le versioni. L'elenco si copia.
- Per ogni servizio dice dove l'ha trovato (codice, pagine, impostazioni) e se **riceve dati da chi visita**, quindi va nell'informativa.
- Le librerie **installate ma non usate** sono a parte, e quelle che servono solo allo studio sono segnate.
- La vedono Admin e Design.

## 0.8.0

- **Cinque ruoli**: Admin, Design, Contenuti, SEO, Sola visione. Ognuno vede solo le sue icone, e il server rifiuta il resto anche a chi prova ad aggirare lo studio.
- **SEO** è un ruolo solo per Google, risposte e AI: titoli, indirizzi, reindirizzamenti, testi alternativi, sitemap, statistiche complete. "Può modificare i testi" si accende persona per persona.
- **Può pubblicare** è un permesso a parte, per le persone e per i link temporanei. Un link può avere qualunque ruolo tranne Admin.
- Codici di tracciamento, dominio, banner e codice HTML restano agli Admin.
- **Cambia per chi c'è già**: "Accesso completo" diventa Admin e "Solo contenuti" diventa Contenuti, che non cambia più l'indirizzo delle voci già sul sito. Le password restano le stesse.

## 0.7.0

- **Corretto: nella pagina di un progetto il testo cliccato poteva appartenere a un altro progetto.** Succedeva nei siti importati interi, quando la pagina prende i dati dall'elenco comune o due progetti hanno gli stessi testi.
- **Gli elenchi si scrivono una riga alla volta.** Se la pagina mostra Role 1 e Role 2 su due righe, clicchi una riga e cambi solo quella. Con una virgola diventano due, svuotandola sparisce.
- **I campi ancora da compilare hanno il bordo arancione**, senza più il pallino. Vale anche per i testi segnaposto rimasti. Anche il riquadro in cui scrivi nella pagina è arancione.
- **Ingrandisci la pagina**: − e + in basso a destra, o due dita sul trackpad. In Anteprima anche ⌘+, ⌘− e ⌘0. L'impaginazione non cambia; la rotella prima sposta la pagina ingrandita, poi la scorre.
- Il pannello Stile si chiama **Design**.
- In basso il percorso finisce con il nome del campo che stai cambiando.

## 0.6.1

- **Ti sposti tra le pagine dal sito.** Clicca un link o una voce del menu e sotto compare "Apri Progetti". Con Cmd (Ctrl su Windows) il clic funziona subito, come per chi visita. Il menu a tendina delle pagine non c'è più; l'elenco completo resta in Pagine.
- **In basso il percorso completo**: Home / Progetti / Nome del progetto, fino all'elemento scelto. Ogni passo si clicca.
- In alto a sinistra c'è Patchwork; il nome del sito è nel titolo della finestra.
- Checkbox ridisegnate, più aria sotto le schede e attorno a Chiudi, numeri blu tondi che non saltano più al passaggio del mouse, pulsante della colonna di destra uguale agli altri.
- Aprendo lo studio si parte da Pagine quando Aggiungi è nascosto.

## 0.6.0

- **Stile**: palette, tipografia e griglia stanno sotto una sola icona, con le schede in alto. Il numero dice quanti stili di testo sono da unificare.
- **Contatti e link** insieme, allo stesso modo.
- **Accessibilità nel Controllo**: contrasto dei testi (WCAG 2.2, livello AA), link e pulsanti senza nome, campi senza etichetta, immagini senza alt nel codice, punti che si usano solo con il mouse, titoli che saltano un livello, zoom bloccato. Di ogni problema vedi dove sta, perché conta e come si sistema; per il contrasto propone il colore più vicino che si legge.
- Se la pagina non risponde, il Controllo lo dice, invece di dare tutto per buono.

## 0.5.1

- **Aggiungi, Navigator e Componenti compaiono solo se servono.** Lo capisce dall'import: se ogni pagina è scritta a codice restano nascosti. Tornano da soli quando apri una pagina di blocchi o crei un componente, e li accendi o spegni tu da Impostazioni, Moduli.
- **Menu e dati comuni in Pagine**, sotto "In tutte le pagine". I pezzi di una pagina a codice sono a destra, in "Parti della pagina".

## 0.5.0

- **A sinistra scegli, a destra lavori.** Vale per ogni pannello: la barra a sinistra resta ferma con il suo elenco, la colonna di destra mostra ciò che hai scelto e tutto quello che ci puoi fare. Se clicchi un elemento nella pagina, la destra segue quello.
- **Controllo sistema i problemi sul posto.** Scegli un avviso e a destra compare solo il campo che lo risolve, poi passi al prossimo. Segnala anche gli indirizzi provvisori o difficili da leggere.
- **Indirizzi delle pagine.** Ogni pagina mostra i suoi vecchi indirizzi e puoi aggiungerne a mano, utile quando arrivi da un altro sito. L'elenco completo è in Pagine, Vecchi indirizzi.
- **Nuova pagina, duplica, elimina** e le pagine di utilità si gestiscono dalla colonna di destra.
- **SEO**: a sinistra le pagine con ciò che manca, a destra i campi. A parte, le voci per tutto il sito.
- **Link**: scegli una destinazione, vedi dove compare e la cambi ovunque in un colpo.
- **Versioni**: prima di ripristinare vedi che cosa cambia, che cosa ritorna e che cosa sparisce.
- Dopo aver scelto una nuova password, l'accesso ha già la tua email: scrivi solo la password. Vale anche se nel browser era aperto un link temporaneo.
- Chi entra con un link temporaneo può uscire dal pulsante in fondo alla barra a sinistra.
- **Dashboard larga, non a tutto schermo**, con la pagina sfocata dietro. Finché non arrivano visite mostra numeri di esempio, segnati come tali: non si salvano e i clienti non li vedono.
- **Impostazioni e Accessi in due colonne affiancate**, con la pagina sfocata dietro. Un clic sulla pagina chiude il pannello. La voce Aspetto non c'è più: chiaro e scuro si cambiano dalla barra a sinistra.
- **Ogni account ha la sua scheda.** Nome, permessi, dispositivi, password, ultime attività e rimozione in un posto solo. Nuovo: si cambia il nome e si disconnettono i dispositivi di una persona.
- **File: cartelle a sinistra, contenuto a destra.** Cliccando una cartella vedi solo i suoi file, sottocartelle comprese.
- **Immagini in una tabella larga.** Foto, testo alternativo, misure, peso e dove compare, una riga ciascuna. I dettagli si aprono a destra solo quando clicchi una foto.
- **Niente più contorni blu al clic.** Pulsanti, campi, menu e miniature non si cerchiano di blu. Il contorno resta solo per chi si muove con il tasto Tab.
- **Il triangolo dice cosa manca.** Passaci sopra in Pagine, o apri la pagina: a destra c'è scritto cosa sistemare.
- **Dashboard in cima.** È la prima icona a sinistra, sopra Aggiungi, ed è sempre visibile. Prima si chiamava Statistiche e compariva solo a raccolta accesa. Finché non scegli, il sito continua a non contare niente.
- **Stili di testo per formato.** In Tipografia una scheda per formato, con le stesse icone della barra in alto: H1, H2 e gli altri nel loro font e con la misura di quel formato. Cambiando scheda la pagina passa a quel dispositivo, e a destra cambi solo quello.
- **L'import riconosce H1, H2 e testi.** Legge dal codice font, misura, peso e interlinea su ogni dispositivo. Se lo stesso livello ha aspetti diversi lo dice subito, e nello studio Tipografia mostra quanti sono: a destra scegli quello giusto e unifichi, oppure li lasci diversi. Si può sempre separare. Per un sito già importato: `npm run cms:importa -- --titoli`.
- Tipografia e Controllo segnalano le pagine con più di un H1.
- **Scrivere nella pagina è più pulito.** Clicchi un testo e a destra trovi font, misura, colore e allineamento; se la colonna è chiusa si apre da sola. La barretta compare solo quando scegli delle parole, su una riga, con ciò che vale per quelle. Da telefono il pulsante Stile apre la colonna.
- Colori, stili di testo, contatti, componenti e file dicono dove sono usati.

## 0.4.2

- **Collezioni in due colonne.** A sinistra resta fissa la barra con le collezioni. A destra c'è quella scelta: voci, ricerca, scheda, campi e impostazioni. La voce che apri si vede anche nella pagina.
- **Aree per trascinare i file** più alte, in 3:2, uguali per immagini, foto, video e file. Con un'immagine già scelta ne mostrano l'anteprima.
- **Niente più bordi tratteggiati** nello studio.
- Il "+" crea sempre la voce in fondo all'elenco, in bozza e con i segnaposto.

## 0.4.1

- **La pagina nella colonna di destra.** Apri una pagina e a destra trovi nome, indirizzo, anteprima di Google, titolo, descrizione e immagine di condivisione. Se la pagina mostra anche dei progetti, l'elenco è nella scheda accanto.
- **Le pagine di collezione** aprono a destra l'elenco delle voci, con "+" in alto.
- **Campi a tutta larghezza** nella colonna di destra, con il nome sopra.

## 0.4.0

- **Aggiungere è veloce.** Scrivi il nome e la scheda si apre. Con più foto nasce una voce per foto; un elenco incollato diventa tante voci.
- **Progetti in ogni sito.** Collezioni mostra anche gli elenchi scritti dentro le pagine, con gli stessi gesti: aggiungi, duplica, trascina, elimina.
- **Galleria di foto**: un campo con più immagini, da caricare insieme. L'ordine si cambia trascinando, con il mouse o con il dito, oppure da tastiera con Alt e le frecce. Riempie anche gli elenchi di foto delle sezioni.
- La scheda dice cosa manca, propone i valori già usati e passa alla voce accanto. Ruoli e parole si aggiungono uno alla volta, i colori si scelgono.
- **Testi uguali per tutte le voci**: lo studio avvisa quando ne cambi uno, e con un clic ogni voce ha il suo.
- **Studio più leggero.** Titoli tutti uguali e sottili. Si apre scuro: chiaro o come il sistema si scelgono in Impostazioni.
- **I progetti nella colonna di destra.** Su una pagina che li mostra vedi subito l'elenco: trascini per cambiare ordine, cambi copertina, nome e ruoli. Con la freccia entri nel progetto: foto da riordinare e testi nell'ordine della pagina. Un clic su un testo del progetto porta al suo campo.
- **Progetto nuovo già impaginato.** Il pulsante in fondo all'elenco ne crea uno in bozza con foto e testi segnaposto; un puntino giallo segna quelli ancora da sostituire.
- **Pulsanti e campi tutti uguali**: stessa altezza, stesso angolo, stesso bordo in ogni pannello, in chiaro e in scuro. Dal telefono sono più alti.
- **Scheda essenziale.** Ogni riga è un campo e si scrive sul posto. Chi gestisce il sito rinomina un campo dal suo nome, ne aggiunge o ne elimina senza uscire dalla voce.
- L'importazione porta anche gallerie e colori delle voci.
- Non si può più togliere l'ultima voce che una pagina importata si aspetta: la pagina dava errore.
- Dal telefono la barra in alto non si sovrappone più.

## 0.3.0
- L'importazione porta nel CMS anche i siti fatti di componenti dentro altri componenti, con i contenuti nei file di dati o nelle animazioni: la pagina entra intera e nel Navigator è divisa nei suoi pezzi, nell'ordine in cui si vedono.
- Entrano tutte le pagine. Quelle con indirizzo variabile (`/project/[slug]`) diventano una collezione con la sua pagina modello.
- Menu, piè di pagina e ciò che sta nel layout si modificano da "In tutte le pagine". I dati usati in più punti si scrivono una volta sola.
- Colori, misure e griglia si leggono anche dal CSS senza Tailwind. Tutte le immagini di `public/` finiscono in File, i contatti si trovano in qualsiasi testo.
- SEO e GEO del sito non si importano: si rifanno dallo studio. Quando tutte le pagine passano al CMS, titoli, descrizioni, dati strutturati, robots, sitemap e llms.txt scritti nel codice escono; la copia resta in `blocks/importati/originali`.
- **Immagini**: un pannello con tutte le foto, i testi alternativi, le pagine in cui compaiono e il peso. Il testo si scrive una volta e vale ovunque. Una foto si sostituisce in tutto il sito in un colpo.
- I testi alternativi li può scrivere l'AI guardando le foto: dallo studio (con `CMS_AI_KEY`), al caricamento, o da Claude Code con `/cms-alt`. Restano da rileggere finché non li approvi, e si traducono come gli altri testi.
- Un lavoro lungo dell'AI, traduzioni comprese, si toglie sempre con un solo Annulla.
- Passando le pagine al CMS le icone del sito e i codici di verifica del layout restano al loro posto.
- Si può cliccare un testo anche se sopra c'è un'animazione o una galleria 3D.
- Il tondo di Next.js in basso a sinistra non compare più in sviluppo. Si riaccende in Impostazioni, Sito.
- Da Claude Code un font si sostituisce anche col nome e una collezione si trova anche dall'indirizzo.
- `cms:importa` si può rilanciare: le pagine già nello studio restano come sono.
- Eliminando la pagina di manutenzione il sito riapre del tutto, sitemap compresa.

## 0.2.0
- Skill `/patchwork` per Claude Code: porta un sito in Patchwork e lo aggiorna.
- Riconosce lo stack e si adatta: Tailwind 3 e 4, shadcn/ui, ESLint, Prettier, TypeScript severo, gestore di pacchetti, hosting. `npm run cms:stack` lo mostra.
- L'importazione legge anche elenchi doppi e annidati, schede, sfondi, video e risposte con un link dentro. Una copia che non si compila non viene mai scritta.
- Palette e stili di testo del sito entrano da soli, a parità di aspetto. I link interni seguono la pagina se ne cambi l'indirizzo.
- Il motore tiene traccia della sua versione. Se hai cambiato a mano un suo file, l'aggiornamento ne salva una copia in `backup/`.

## 0.1.0
- Prima versione.
