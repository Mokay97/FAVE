// COPIA AUTOMATICA da js/ (functions/sync-cards.mjs): non modificare qui.
// Catalogo del Set Base 1.0.
// Ogni carta ha un codice fisso (SB-001…) che non cambia mai, anche se la carta viene rinominata:
// collezioni e partite puntano al codice, non al nome.
//
// Costi delle abilità: "F" = 1 Fava, "S" = 1 Superfava, "" = gratuita.
// Campi immagine facoltativi: focus = punto del ritaglio (object-position), fit:"contain" + bg = immagine intera su fondo.

export const SET = { code: "SB", name: "Set Base", version: "1.1" };

export const STAGES = ["Baby Fava", "Fava", "Fava Guardiana"];

export const LINES = {
  api: { name: "Linea delle api", cards: ["SB-002", "SB-003", "SB-004"] },
  veleno: { name: "Linea del veleno", cards: ["SB-005", "SB-006", "SB-007"] },
  giullare: { name: "Linea del giullare", cards: ["SB-008", "SB-009", "SB-010"] },
  seme: { name: "Linea del seme", cards: ["SB-011", "SB-012", "SB-013"] },
};

export const KINDS = {
  campione: { label: "Campione", plural: "Campioni" },
  equip: { label: "Equipaggiamento", plural: "Equipaggiamenti", short: "Equip." },
  magia: { label: "Magia", plural: "Magie" },
  benedizione: { label: "Benedizione", plural: "Benedizioni" },
  maledizione: { label: "Maledizione", plural: "Maledizioni" },
};

export const RARITY = {
  C: { label: "Comune", copies: 3 },
  R: { label: "Rara", copies: 2 },
  L: { label: "Leggendaria", copies: 1 },
};

export const COLORS = {
  Balanced: "#5f6e14", DPS: "#7a52a8", Tank: "#a8475a", Boss: "#3d4a10",
  equip: "#8a6a36", magia: "#2f6aa8", benedizione: "#a07c12", maledizione: "#4a4a57",
};

const GETTA_FIELE = "Danno base + 1d6 e avvelena il bersaglio. Se ha già un tuo veleno, infliggi subito il suo valore e aumentalo di 1 in modo permanente.";

const champ = (id, name, role, rarity, stage, atk, ps, line, abilities, extra = {}) =>
  ({ id, name, kind: "campione", role, rarity, stage, atk, ps, line, abilities, ...extra });
const ab = (name, cost, text, passive = false) => ({ name, cost, text, passive });
const shop = (id, kind, name, rarity, price, text, extra = {}) => ({ id, name, kind, rarity, price, text, ...extra });
const magic = (id, kind, name, tier, text, extra = {}) => ({ id, name, kind, tier, text, ...extra });

export const CARDS = [
  // ── Campioni ───────────────────────────────────────────
  champ("SB-001", "Favus", "Balanced", "C", null, 5, 50, null, [
    ab("Regole del Guardiano", "", "Dopo il turno di tutti i giocatori attacca con l'attacco base il Campione con più PS attuali. In caso di pareggio sceglie a caso.", true),
    ab("Lancia dello Spirito", "", "Una sola volta quando scende al 50% dei PS e una sola volta al 25%: oltre all'attacco base, ogni giocatore subisce danni pari al 50% dei propri PS massimi. Recupera 10 PS per ogni giocatore mandato KO."),
  ], { boss: true, focus: "50% 12%" }),
  champ("SB-002", "Apetta", "Balanced", "C", 0, 2, 10, "api", [
    ab("Occhi dolci", "F", "Riduce del 50% i danni subiti fino al prossimo turno."),
  ]),
  champ("SB-003", "Apetta regina", "Balanced", "C", 1, 4, 18, "api", [
    ab("Psicosciame", "F", "Tira 1d6. 1-3: reindirizza il prossimo attacco subito sugli altri giocatori in parti uguali (inefficace contro i danni ad area). 4-6: infliggi danno base + 1d6."),
    ab("Pappareale", "FF", "Ripristina 2d6 PS."),
  ]),
  champ("SB-004", "Ape Regina", "Balanced", "R", 2, 10, 44, "api", [
    ab("Mindfulness", "", "+1 ai danni dei tuoi attacchi per ogni Superfava posseduta.", true),
    ab("Fendente regale", "SS", "Infligge 5 danni a ogni creatura."),
    ab("Sinfonia Aurea", "S", "Cura ogni creatura da ogni effetto o condizione negativa."),
  ]),
  champ("SB-005", "Gretolimp", "DPS", "C", 0, 3, 9, "veleno", [
    ab("Trabocca arsenico", "F", "Avvelena ogni altra creatura."),
    ab("Getta fiele", "F", GETTA_FIELE),
  ]),
  champ("SB-006", "Demodena", "DPS", "C", 1, 7, 14, "veleno", [
    ab("Velenrabbia", "FF", "Rimuove tutti i veleni da tutte le creature. Infliggi 1 danno a ogni creatura curata e aumenta di 1 il tuo attacco base per ognuna, in modo permanente."),
    ab("Getta fiele", "F", GETTA_FIELE),
  ]),
  champ("SB-007", "Satana", "DPS", "R", 2, 17, 35, "veleno", [
    ab("Doppia dose", "", "Raddoppia i danni dei veleni applicati dalla tua linea.", true),
    ab("Sgretola ossa", "S", "Applica un veleno grave a tutte le creature tranne Satana."),
    ab("Porca bomba", "S", "Ogni creatura avvelenata subisce subito i danni dei propri veleni e ne guarisce; poi tutte le altre creature, tranne Satana, ricevono un veleno grave."),
  ]),
  champ("SB-008", "Sferdino", "DPS", "C", 0, 3, 9, "giullare", [
    ab("Provocazione", "F", "Fino al prossimo turno, le creature che non hanno bersagliato Sferdino infliggono il 50% di danni in meno."),
  ]),
  champ("SB-009", "Ferjoke", "DPS", "C", 1, 7, 14, "giullare", [
    ab("Disperdy", "FF", "Se hai una Maledizione nella tua Area Magica, passala al bersaglio. La recuperi alla fine del suo prossimo turno."),
    ab("Mani avanti", "", "Consuma fino a 3 Fave: recuperi 5 PS per ogni Fava consumata. Nello stesso turno puoi anche attaccare o usare un'altra abilità."),
  ]),
  champ("SB-010", "Giullare Grasso", "DPS", "R", 2, 17, 35, "giullare", [
    ab("Contraccolpo", "", "Quando vieni attaccato, infliggi 1d6 danni all'attaccante.", true),
    ab("Ferdata", "S", "Riassegna casualmente tutte le Benedizioni e Maledizioni attive: ogni giocatore ne mantiene lo stesso numero di prima."),
    ab("Sproloquio", "S", "Tutti gli avversari scartano una Fava. Scegli: aumenta di 1 il danno di Contraccolpo oppure recupera 5 PS per ogni Fava scartata."),
  ]),
  champ("SB-011", "Semino", "Balanced", "C", 0, 1, 10, "seme", [
    ab("Gemmazione", "F", "Ruba 1 Fava al bersaglio. Puoi usarla più volte nello stesso turno, senza limiti."),
  ]),
  champ("SB-012", "Gemma", "Tank", "C", 1, 0, 70, "seme", [
    ab("Radica Ira", "F", "Ripristina PS pari al 50% dei segnalini danno raccolti."),
    ab("Dai", "F", "Fino al tuo prossimo turno intercetti il 50% dei danni inflitti agli altri giocatori (Guardiano escluso). Ogni danno intercettato è un segnalino danno: +1 al danno base fino alla fine del tuo prossimo turno."),
  ]),
  champ("SB-013", "Fiore", "DPS", "R", 2, 15, 50, "seme", [
    ab("Figlio della terra", "", "Se all'inizio del turno non hai Benedizioni, applicane una. Rimettila nel mazzo Benedizioni alla fine del turno.", true),
    ab("Panciollata", "S", "Infliggi 8 danni a tutti i Campioni."),
    ab("Petali del destino", "S", "Tira 1d6. Pari: curati del doppio del risultato. Dispari: infliggi il risultato come danno a tutti i Campioni."),
  ]),

  // ── Equipaggiamenti ────────────────────────────────────
  shop("SB-014", "equip", "Corona Reale", "C", 2, "Una volta per turno puoi guardare la prima carta del mazzo Shop e decidere se comprarla."),
  shop("SB-015", "equip", "Scettro regale", "C", 2, "Ogni volta che usi una Magia, recuperi 1 PS."),
  shop("SB-016", "equip", "Radicchio", "C", 2, "Aumenta di 2 il danno base. Mangialo per ottenere 1 Benedizione."),
  shop("SB-017", "equip", "Pirulino", "C", 2, "Alla fine del turno tira 1d6. Con 5-6 ottieni una Fava."),
  shop("SB-018", "equip", "Smitarra", "C", 3, "Attacchi due volte per turno con l'attacco base, ma infliggi metà danno."),
  shop("SB-019", "equip", "Dentini da vampiro", "R", 4, "Ogni volta che infliggi danno guadagni 1 Fava."),
  shop("SB-020", "equip", "Frascamaglia", "R", 4, "+2 a ogni danno inflitto per ogni Benedizione e Maledizione nella tua Area Magica."),
  shop("SB-021", "equip", "Granmartello spinoso", "L", 6, "Il tuo attacco base infligge sempre danni ad area. Subisci 1/3 dei danni inflitti."),

  // ── Magie ──────────────────────────────────────────────
  shop("SB-022", "magia", "Purificazione", "C", 1, "Rimuove una Maledizione minore."),
  shop("SB-023", "magia", "Dissoluzione", "C", 1, "Rimuove una Benedizione minore o maggiore dalla tua Area Magica."),
  shop("SB-024", "magia", "Rigenerazione", "C", 2, "Ripristina il 50% dei tuoi PS massimi.", { focus: "50% 25%" }),
  shop("SB-025", "magia", "Rinascita impura", "C", 2, "Ripristina tutti i tuoi PS, ma subisci una Maledizione."),
  shop("SB-026", "magia", "Sconto favoloso", "C", 1, "Fino alla fine del turno i prezzi dello Shop calano di 1 Fava."),
  shop("SB-027", "magia", "Arrabbiata arrabbiata", "C", 2, "Fino alla fine del turno aggiungi il tuo danno base ai danni inflitti. Subisci una Maledizione."),
  shop("SB-028", "magia", "Benedici", "C", 2, "Applica una Benedizione al bersaglio.", { fit: "contain", bg: "#e2c9a8" }),
  shop("SB-029", "magia", "Maledici", "C", 2, "Infliggi una Maledizione al bersaglio."),
  shop("SB-030", "magia", "Taumaturgia", "C", 2, "Cura il bersaglio del 50% dei suoi PS massimi. Se il bersaglio è un altro giocatore, ottieni una Benedizione."),
  shop("SB-031", "magia", "Esorcismo", "R", 3, "Rimuove una Maledizione minore o maggiore."),
  shop("SB-032", "magia", "Dissacrazione", "R", 2, "Rimuove una Benedizione minore dall'Area Magica del bersaglio."),
  shop("SB-033", "magia", "Scomunica", "R", 3, "Rimuove una Benedizione minore o maggiore dall'Area Magica del bersaglio."),
  shop("SB-034", "magia", "Contrappasso", "R", 2, "Se un giocatore ti infligge una Maledizione, ne pescate una entrambi.", { reaction: true }),
  shop("SB-035", "magia", "Rinascita", "R", 4, "Ripristina tutti i tuoi PS."),
  shop("SB-036", "magia", "Voodoo", "R", 3, "Quando subisci un attacco, reindirizza il danno verso un altro bersaglio.", { reaction: true }),
  shop("SB-037", "magia", "Grido traumatico", "L", 5, "Subisci una Maledizione. Infliggi 5 danni a tutti i Campioni avversari. Ogni bersaglio senza Maledizioni nella propria Area Magica ne pesca una."),
  shop("SB-038", "magia", "Gaslighting", "L", 5, "Scambia in modo permanente le tue Benedizioni e Maledizioni con quelle di un altro giocatore."),

  // ── Benedizioni ────────────────────────────────────────
  magic("SB-039", "benedizione", "Protezione", "Minore", "Riduci di 1 i danni subiti da ogni attacco."),
  magic("SB-040", "benedizione", "Resilienza", "Minore", "Quando vai KO conservi una Fava in più."),
  magic("SB-041", "benedizione", "Determinazione", "Minore", "Una volta per turno puoi ignorare il costo in Fave di un'abilità."),
  magic("SB-042", "benedizione", "Rapidità", "Minore", "La prima Magia che acquisti nel tuo turno costa 1 Fava in meno."),
  magic("SB-043", "benedizione", "Concentrazione", "Minore", "La prima abilità del Campione usata ogni turno costa 1 Fava in meno."),
  magic("SB-044", "benedizione", "Fortuna", "Minore", "Una volta per turno puoi ritirare un dado. Devi accettare il secondo risultato."),
  magic("SB-045", "benedizione", "Vitalità", "Minore", "Recuperi 1 PS alla fine del tuo turno."),
  magic("SB-046", "benedizione", "Grazia divina", "Maggiore", "La prima volta che dovresti andare KO, resti a 1 PS. Poi questa Benedizione si dissolve."),
  magic("SB-047", "benedizione", "Abbondanza", "Maggiore", "Quando ottieni Fave a Fine Giro, ottieni 1 Fava in più."),
  magic("SB-048", "benedizione", "Ascensione", "Maggiore", "Il tuo Campione evolve fino allo stadio Fava. Ottieni una Benedizione.", { focus: "50% 85%" }),

  // ── Maledizioni ────────────────────────────────────────
  magic("SB-049", "maledizione", "Debolezza", "Minore", "Infliggi 1 danno in meno con ogni attacco."),
  magic("SB-050", "maledizione", "Fragilità", "Minore", "Subisci 1 danno in più ogni volta che subisci danni."),
  magic("SB-051", "maledizione", "Torpore", "Minore", "La prima Magia che acquisti nel tuo turno costa 1 Fava in più."),
  magic("SB-052", "maledizione", "Avidità", "Minore", "Ogni acquisto dallo Shop costa 1 Fava in più."),
  magic("SB-053", "maledizione", "Sfortuna", "Minore", "Ogni volta che tiri un dado, tira due volte e tieni il risultato più basso."),
  magic("SB-054", "maledizione", "Fame", "Minore", "Ogni volta che ottieni una Fava da un effetto diverso dalla Fine Giro, perdi 1 PS."),
  magic("SB-055", "maledizione", "Impaccio", "Minore", "Non puoi fare scambi durante il tuo turno."),
  magic("SB-056", "maledizione", "Emorragia", "Maggiore", "Perdi 2 PS all'inizio del tuo turno."),
  magic("SB-057", "maledizione", "Catene", "Maggiore", "Annulla gli effetti di ogni oggetto equipaggiato."),
  magic("SB-058", "maledizione", "Oblio", "Maggiore", "Non puoi usare le abilità del Campione."),
];

CARDS.forEach((c) => {
  c.img = `img/cards/${c.id}.webp`;
  c.color = c.kind === "campione" ? (c.boss ? COLORS.Boss : COLORS[c.role]) : COLORS[c.kind];
});

export const byId = Object.fromEntries(CARDS.map((c) => [c.id, c]));
