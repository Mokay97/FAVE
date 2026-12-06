// Collaudo dell'arbitro con un database in memoria: stanza → partita → vittoria → ricompense, buste e Frammenti.
// Uso: node functions/test/handlers.mjs
import * as H from "../handlers.js";
import { GameError } from "../engine/engine.js";
import { byId } from "../engine/cards.js";

function memdb() {
  const tree = {};
  let clock = 1_700_000_000_000;
  const parts = (p) => String(p || "").split("/").filter(Boolean);
  const get = (p) => { let n = tree; for (const k of parts(p)) { if (n == null) return null; n = n[k]; } return n === undefined ? null : JSON.parse(JSON.stringify(n)); };
  const set = (p, v) => {
    const ks = parts(p); let n = tree;
    for (const k of ks.slice(0, -1)) { if (typeof n[k] !== "object" || n[k] == null) n[k] = {}; n = n[k]; }
    if (v == null) delete n[ks.at(-1)]; else n[ks.at(-1)] = JSON.parse(JSON.stringify(v));
  };
  return {
    tree, get: async (p) => get(p), set: async (p, v) => set(p, v),
    update: async (o) => { for (const [k, v] of Object.entries(o)) set(k, v); },
    tx: async (p, fn) => { const r = fn(get(p)); if (r === undefined) return { committed: false, val: get(p) }; set(p, r); return { committed: true, val: get(p) }; },
    now: () => (clock += 5000), tick: (ms) => (clock += ms), peek: get, put: set,
  };
}
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const ok = (c, m) => { if (!c) { console.error("FALLITO:", m); process.exit(1); } console.log("✓", m); };
const expectRefusal = async (p, m) => { try { await p; ok(false, m); } catch (e) { ok(e instanceof H.Refusal, `${m} (rifiutato: ${e.message})`); } };

const db = memdb();
const rng = mulberry32(42);
const A = { uid: "ivan" }, B = { uid: "greta" }, C = { uid: "fabio" };
db.put("users/ivan", { name: "Ivan", status: "ok" });
db.put("users/greta", { name: "Greta", status: "ok" });
db.put("users/fabio", { name: "Fabio", status: "pending" });
db.put("stats/ivan", { wins: 0, games: 0, spirits: 1 });
db.put("stats/greta", { wins: 0, games: 0, spirits: 1 });

await expectRefusal(H.chooseStarter(db, C, { line: "api" }, rng), "un utente non approvato non può scegliere");
await H.chooseStarter(db, A, { line: "veleno" }, rng);
await H.chooseStarter(db, B, { line: "seme" }, rng);
ok(db.peek("collections/ivan/starter") === "veleno" && db.peek("collections/ivan/own/SB-007") === 1, "Campione di partenza con linea completa");
await expectRefusal(H.chooseStarter(db, A, { line: "api" }, rng), "il Campione di partenza non si cambia");

const before = JSON.stringify(db.peek("collections/ivan"));
const pack = await H.openPack(db, A, {}, rng);
ok(pack.drawn.length === 3 && db.peek("collections/ivan/spent") === 1, `busta aperta dal server: ${pack.drawn.map(([id, g]) => byId[id].name + (g === "new" ? " (nuova)" : ` (+${g} Frammenti)`)).join(", ")}`);
await expectRefusal(H.openPack(db, A, {}, rng), "senza Spiriti niente busta");
db.put("collections/ivan/fragments", 6);
const target = ["SB-003", "SB-004", "SB-009", "SB-010"].find((id) => !db.peek(`collections/ivan/own/${id}`));
await H.craft(db, A, { card: target }, rng);
ok(db.peek(`collections/ivan/own/${target}`) === 1, `costruzione di ${byId[target].name} con i Frammenti`);
await expectRefusal(H.importOld(db, A, { own: { "SB-002": 1 }, opened: 1, spent: 1 }, rng), "niente import dopo aver aperto buste");
await expectRefusal(H.importOld(db, B, { own: { "SB-002": 9 }, opened: 1, spent: 1 }, rng), "import incoerente rifiutato");
await H.importOld(db, B, { own: { "SB-002": 2, "SB-011": 1 }, opened: 1, spent: 1 }, rng);
ok(db.peek("collections/greta/own/SB-002") === 1 && db.peek("collections/greta/fragments") === 2, "import della vecchia collezione: doppioni in Frammenti");

// Stanza e partita
db.put("lobbies/ABCDE", { host: "ivan", name: "Prova", status: "open", max: 4, createdAt: 1,
  players: { ivan: { name: "Ivan", champ: "SB-005", ready: true, joinedAt: 1 }, greta: { name: "Greta", champ: "SB-002", ready: true, joinedAt: 2 } } });
await expectRefusal(H.startGame(db, B, { lobby: "ABCDE" }, rng), "solo l'host avvia");
await expectRefusal(H.startGame(db, A, { lobby: "ABCDE" }, rng), "Greta non ha la linea delle api: avvio rifiutato");
db.put("lobbies/ABCDE/players/greta/champ", "SB-011");
const { gid } = await H.startGame(db, A, { lobby: "ABCDE" }, rng);
ok(db.peek(`games/${gid}/pub/status`) === "playing" && db.peek("lobbies/ABCDE/status") === "closed", `partita ${gid} avviata, stanza chiusa`);
ok(db.peek(`games/${gid}/pub/favus/max`) === 30 && db.peek(`games/${gid}/pub/target`) === 4, "adattamento a 2 giocatori: Favus 30 PS, 4 Superfave");
ok(!JSON.stringify(db.peek(`games/${gid}/pub`)).includes('"secret"'), "i mazzi non sono nella parte pubblica");

// Gioca fino alla fine: attacchi a Favus, poi tra giocatori
let steps = 0, refused = 0;
while (db.peek(`games/${gid}/pub/status`) === "playing" && steps < 4000) {
  const pub = db.peek(`games/${gid}/pub`);
  const turnUid = pub.order[pub.turn];
  const auth = { uid: pub.pending?.for || turnUid };
  let action;
  if (pub.pending?.kind === "reaction") action = { type: "pass" };
  else if (pub.pending?.kind === "discard") action = { type: "discardKo", cards: (db.peek(`games/${gid}/hands/${auth.uid}`) || []).slice(0, pub.pending.n) };
  else if (!pub.players[turnUid].acted) {
    const other = Object.keys(pub.players).find((u) => u !== turnUid);
    action = { type: "attack", target: pub.phase === 1 && !pub.favus.dead ? "favus" : other };
  } else action = { type: "endTurn" };
  try { await H.act(db, auth, { gid, action }, rng); } catch (e) { if (!(e instanceof H.Refusal)) throw e; refused++; if (action.type === "attack") await H.act(db, auth, { gid, action: { type: "endTurn" } }, rng); }
  steps++;
}
const pub = db.peek(`games/${gid}/pub`);
ok(pub.status === "ended" && pub.winner, `partita conclusa in ${pub.round} giri: vince ${pub.players[pub.winner].name}`);
ok(pub.rewarded === true && pub.rewards[pub.winner].spirits >= 2, `ricompense: ${JSON.stringify(pub.rewards)}`);
const sw = db.peek(`stats/${pub.winner}`);
ok(sw.wins === 1 && sw.games === 1, "classifica aggiornata in automatico");
ok(db.peek(`gameLogs/${gid}`)?.rounds === pub.round, "partita registrata nel registro");
ok(db.peek("lobbies/ABCDE") === null, "stanza rimossa a fine partita");
await H.finishGame(db, gid);
ok(db.peek(`stats/${pub.winner}`).games === 1, "le ricompense non si assegnano due volte");
await expectRefusal(H.act(db, A, { gid, action: { type: "endTurn" } }, rng), "a partita finita non si gioca");
console.log(`Azioni giocate: ${steps}, rifiutate: ${refused}. Tutto a posto.`);
