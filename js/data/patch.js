// Registro delle versioni. A ogni rilascio aggiungi una voce IN CIMA.
// Formato: { v, d: "AAAA-MM-GG" (vuoto se in sviluppo), t: titolo, c: [[tipo, testo], …] }
// Tipi: "Novità", "Correzione", "Bilanciamento", "Nota". Il codice patch (es. 0.4.0-01) va all'inizio del testo.

export const PATCH = [
  {
    v: "0.5.0", d: "2026-12-06", t: "Il tavolo di gioco",
    c: [
      ["Novità", "0.5.0-01 · Si gioca nell'app! Un arbitro sul server mescola, tira i dadi e gestisce turni, Fave, Shop, mani nascoste, attacco base, costi delle abilità, veleno, KO, Favus con la Lancia dello Spirito, Guardiano e vittoria."],
      ["Novità", "0.5.0-01 · Pannello effetti per applicare le carte (danni, cure, veleni, Fave, Benedizioni e Maledizioni, dadi…), tutto scritto nel registro della partita."],
      ["Novità", "0.5.0-01 · Reazioni: Voodoo e Contrappasso si giocano entro 20 secondi; chi non gioca entro 3 minuti salta il turno; l'host può saltare un turno o annullare la partita."],
      ["Novità", "0.5.0-01 · Fave per i danni (1 ogni 10 a Favus, 2 per il colpo finale, 1 ogni 15 agli avversari) e partite adattate al numero di giocatori."],
      ["Novità", "0.5.0-02 · Buste, Frammenti, Campione di partenza e import passano dall'arbitro: niente più trucchi."],
      ["Novità", "0.5.0-03 · A fine partita Spiriti, imprese e classifica si aggiornano da soli."],
      ["Novità", "0.5.0-04 · Ogni partita viene registrata per il bilanciamento."],
      ["Nota", "Gli scambi tra giocatori e gli effetti automatici delle carte arrivano con la 0.6.0."],
    ],
  },
  {
    v: "0.4.1", d: "2026-12-06", t: "Collezione e sblocchi",
    c: [
      ["Novità", "0.4.1-05 · Al primo accesso scegli il tuo Campione di partenza e ricevi la sua linea completa."],
      ["Novità", "0.4.1-06 · Nelle stanze puoi scegliere solo i Campioni di cui possiedi la linea completa."],
      ["Novità", "0.4.1-07 · I doppioni diventano Frammenti (1 per una Comune, 2 per una Rara), con cui costruisci le carte che ti mancano (3 o 6 Frammenti). Le copie in più già trovate vengono convertite."],
      ["Novità", "0.4.1-04 · Regole 1.1: decisi i 13 punti aperti e aggiunta la sezione Progressione e premi."],
      ["Bilanciamento", "0.4.1-03 · Set Base 1.1: Radicchio fa ottenere 1 Benedizione, senza distinzione tra minori e maggiori."],
      ["Correzione", "0.4.1-01 · Un amministratore senza profilo passa comunque dalla scelta del nome."],
      ["Correzione", "0.4.1-02 · Nel pannello Amministrazione una data di richiesta mancante non mostra più un errore."],
      ["Correzione", "0.4.1-08 · Cambiare il nome al tavolo funziona anche con un profilo senza data di iscrizione."],
    ],
  },
  {
    v: "0.4.0", d: "2026-12-05", t: "Fondamenta",
    c: [
      ["Novità", "0.4.0-01 · Carte disegnate in codice: testo più leggibile, icone per Fave, Superfave, Passive e Reazioni."],
      ["Novità", "0.4.0-02 · Illustrazioni in alta risoluzione e formato leggero (da 48 MB a 4 MB)."],
      ["Novità", "0.4.0-04 · Catalogo del Set Base 1.0 con codici fissi SB-001…SB-058 e le correzioni approvate."],
      ["Novità", "0.4.0-05 · Nuova app: Album con scheda di dettaglio e linee evolutive, Regole 1.0, Novità, tema chiaro e scuro, installabile sulla schermata Home."],
      ["Novità", "0.4.0-06 · Accesso con Google come prima pagina; i nuovi giocatori scelgono il nome e attendono l'approvazione di un amministratore."],
      ["Novità", "0.4.0-07 · Partite: stanze in tempo reale con codice da condividere, scelta del Campione e stato Pronto. Il tavolo di gioco arriva con la 0.5.0."],
      ["Novità", "0.4.0-08 · Classifica sincronizzata per tutti; vittorie, partite e Spiriti si registrano dal pannello Amministrazione."],
      ["Novità", "0.4.0-09 · Collezione sincronizzata: apertura delle buste con gli Spiriti Favolosi e collezioni degli amici consultabili."],
      ["Novità", "0.4.0-10 · Descrizioni delle carte visibili a tutti e criteri evolutivi segreti, modificabili solo dagli amministratori (sostituisce il pulsante EDIT)."],
      ["Novità", "0.4.0-11 · Chi ha già installato FAVE sul telefono riceve la nuova app da solo, senza reinstallare."],
      ["Novità", "0.4.0-12 · Le collezioni salvate sul telefono dalla versione precedente si possono importare nel nuovo FAVE."],
      ["Correzione", "0.4.0-13 · Accesso Google adattato all'app installata su iPhone."],
      ["Nota", "Le buste si aprono nel browser: diventeranno a prova di trucco quando la logica passerà sul server."],
      ["Bilanciamento", "Rapidità e Torpore ora agiscono sul prezzo d'acquisto della prima Magia del turno."],
      ["Correzione", "Gemma passa allo stadio Fava; Emorragia, Fame, Catene e Oblio corretti; PV uniformati in PS."],
    ],
  },
  {
    v: "0.3.0", d: "2026-10-08", t: "Installazione come app",
    c: [
      ["Novità", "Il sito si può installare come app (Android: Installa app), con icona FAVE e schermo intero."],
      ["Novità", "Funziona anche senza connessione, mostrando l'ultima versione salvata."],
    ],
  },
  {
    v: "0.2.0", d: "2026-10-08", t: "Modifica del retro e registro novità",
    c: [
      ["Novità", "Pulsante EDIT nell'Album, protetto da password, per scrivere criteri evolutivi e descrizione sul retro delle carte."],
      ["Novità", "Esportazione delle modifiche, da incollare nel file dei retri per renderle visibili a tutti."],
      ["Novità", "Tab Novità con il registro delle versioni."],
    ],
  },
  {
    v: "0.1.1", d: "2026-10-07",
    c: [["Correzione", "Menu a tendina leggibile anche nel tema scuro."]],
  },
  {
    v: "0.1.0", d: "2026-10-07", t: "Prima versione",
    c: [
      ["Novità", "Album con le 58 carte del Set Base, con ricerca, filtri e retro delle carte."],
      ["Novità", "Regole: sintesi del Regolamento Beta (ora Regole 0.9)."],
      ["Novità", "Classifica, Segnapunti di partita da 2 a 6 giocatori e Collezione con apertura buste."],
    ],
  },
];
