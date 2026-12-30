# Patchwork

Un CMS visuale per siti Next.js scritti a codice. Il codice resta tuo: Patchwork importa le sezioni del sito e ti fa modificare testi, immagini, pagine, stili e contatti cliccandoci sopra.

## Provarlo

```
npm install
npm run dev      # poi apri http://localhost:3000/studio
```

## Metterlo in un sito che hai già

```
node install.mjs ../mio-sito
```

Serve Node 22.18 o più recente e Next.js con App Router. L'installazione non sovrascrive i tuoi file: importa le sezioni nello studio e lascia il sito online com'è, finché non lanci `npm run cms:importa -- --attiva`.

## Con Claude Code

```
git clone https://github.com/nicofioredesign/Patchwork ~/patchwork
node ~/patchwork/install.mjs --skill
```

Poi, nella cartella di un sito: `/patchwork` lo porta nel CMS per intero, `/patchwork aggiorna` aggiorna il motore, `/patchwork controlla` guarda senza cambiare nulla.

Le novità di ogni versione sono in [NOVITA.md](NOVITA.md). La guida completa è in [CMS.md](CMS.md).
