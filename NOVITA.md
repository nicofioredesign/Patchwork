# Novità di Patchwork

La versione installata in un sito è in `cms/versione.json`. Per aggiornarlo: `/patchwork aggiorna` in Claude Code.

## 0.2.0
- Skill `/patchwork` per Claude Code: porta un sito in Patchwork e lo aggiorna.
- Riconosce lo stack e si adatta: Tailwind 3 e 4, shadcn/ui, ESLint, Prettier, TypeScript severo, gestore di pacchetti, hosting. `npm run cms:stack` lo mostra.
- L'importazione legge anche elenchi doppi e annidati, schede, sfondi, video e risposte con un link dentro. Una copia che non si compila non viene mai scritta.
- Palette e stili di testo del sito entrano da soli, a parità di aspetto. I link interni seguono la pagina se ne cambi l'indirizzo.
- Il motore tiene traccia della sua versione. Se hai cambiato a mano un suo file, l'aggiornamento ne salva una copia in `backup/`.

## 0.1.0
- Prima versione.
