# FAVE

Il gioco di carte FAVE in versione web: album, regole e (presto) partite online.

**Versioni attuali:** App 0.4.1 · Regole 1.1 · Set Base 1.1 · ambiente fave-test

## Pubblicare su GitHub Pages

1. Carica tutto il contenuto di questa cartella nella radice del repository (non la cartella stessa).
2. Su GitHub: Settings › Pages › Source: *Deploy from a branch* › Branch `main`, cartella `/ (root)`.
3. Dopo un minuto l'app è su `https://<utente>.github.io/<repository>/`.

L'app usa moduli JavaScript: aprendo `index.html` con doppio clic dal computer la pagina resta vuota.
Per provarla in locale serve un piccolo server, per esempio `npx serve .` dalla cartella.

## Aggiornare alla 0.4.1

1. **Prima le regole:** Realtime Database › Regole, incolla il nuovo `database.rules.json` e premi Pubblica (aggiunge Campione di partenza e Frammenti).
2. **Poi i file:** carica il contenuto dello zip nella radice del repository, sostituendo quelli esistenti.

Se carichi i file prima delle regole, la scelta del Campione di partenza risponde "Operazione non permessa" finché le regole non sono pubblicate.

## Aggiornare il sito già pubblicato (dalla 0.3.0)

Chi ha installato FAVE sul telefono non deve fare nulla: al primo avvio con la rete l'app si aggiorna da sola.
Perché funzioni:

- carica i file nella radice del repository, **sostituendo** `index.html`, `manifest.webmanifest`, `sw.js` e le icone;
- non rinominare né spostare `sw.js`, `manifest.webmanifest`, `icon-192.png` e `icon-512.png`;
- i vecchi `classifica.js`, `retro.js` e `patch.js` nella radice non servono più: puoi cancellarli.

Le collezioni salvate sui telefoni dalla vecchia app restano lì: in Collezione il gioco propone di importarle.

**A ogni nuovo rilascio** cambia il nome della cache in `sw.js` (`const V = "fave-v4.1"` → per esempio `"fave-v5.0"`)
e, se aggiungi file JavaScript o CSS, aggiungili all'elenco `CORE` nello stesso file.

## Primo avvio con Firebase (una volta sola)

1. **Indirizzo del database.** Console Firebase › Realtime Database › Dati: in alto c'è un indirizzo che finisce in `firebasedatabase.app`. Deve coincidere con `databaseURL` in `js/config.js`; se è diverso, correggilo lì.
2. **Regole di sicurezza.** Realtime Database › Regole: cancella tutto, incolla il contenuto di `database.rules.json` e premi **Pubblica**.
3. **Carica i file** su GitHub e attendi che Pages si aggiorni.
4. **Primo accesso.** Apri il sito, premi *Accedi con Google*, scegli il nome. Arrivi alla pagina di attesa: apri *Sei l'amministratore?* e copia il codice utente.
5. **Diventa amministratore.** Console › Realtime Database › Dati: passa il mouse sulla riga della radice e premi **+**. Chiave `admins`, poi dentro `admins` un'altra voce con chiave = il tuo codice utente e valore `true`. Il sito si apre da solo.
6. **Approva te stesso e gli amici.** Nell'app: Altro › Amministrazione › Approva. Ogni nuovo giocatore riceve uno Spirito di benvenuto.

Ogni amico fa solo il punto 4 e aspetta la tua approvazione.

## Struttura

```
index.html              pagina unica dell'app
database.rules.json     regole di sicurezza da incollare nella console Firebase
js/config.js            configurazione Firebase (fave-test)
js/firebase.js          unico punto di contatto con Firebase
js/session.js           utente collegato e permessi
js/progress.js          linee, sblocchi e Frammenti
manifest.webmanifest    permette "Aggiungi a schermata Home" (non cambiare id, start_url, scope)
sw.js                   service worker: aggiornamenti automatici e uso senza rete
icon-192.png, icon-512.png   icone dell'app installata
css/app.css             stile dell'app (tema chiaro e scuro)
css/card.css            layout della carta
img/cards/SB-xxx.webp   illustrazioni, una per codice carta
js/app.js               avvio, navigazione, tema
js/version.js           numeri di versione mostrati nell'app
js/data/cards.js        catalogo carte  ← qui si correggono testi e statistiche
js/data/rules.js        regolamento
js/data/patch.js        registro delle Novità
js/ui/card.js           disegno della carta
js/views/               pagine: accesso, Album, dettaglio carta, Partite, Collezione,
                        Classifica, Altro, Amministrazione, Regole, Novità
```

## Come si lavora

- **Correggere una carta:** modifica la sua riga in `js/data/cards.js`. Il codice (`SB-001`…) non si cambia mai.
- **Cambiare un'illustrazione:** sostituisci `img/cards/SB-xxx.webp` mantenendo il nome. Se il ritaglio non convince, aggiungi alla carta `focus: "50% 20%"` (punto da inquadrare) oppure `fit: "contain", bg: "#colore"` per mostrarla intera.
- **Ogni modifica** riceve un codice patch (es. `0.4.0-06`) e va in cima a `js/data/patch.js` al rilascio.
- **A ogni rilascio** aggiorna `js/version.js` e crea un tag Git con il numero di versione.
