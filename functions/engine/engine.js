// Motore di gioco di FAVE (Regole 1.1). Codice puro: nessun accesso a Firebase.
// Lo usano le Cloud Functions (arbitro) e i test. Lo stato di una partita ha tre parti:
//   pub     → visibile a tutti i giocatori della partita
//   hands   → mano di ciascun giocatore (ognuno legge solo la sua)
//   secret  → ordine dei mazzi (lo legge solo il server)
import { CARDS, byId, LINES } from "./cards.js";

export class GameError extends Error {}
const fail = (m) => { throw new GameError(m); };

export const TURN_MS = 3 * 60 * 1000;   // turno saltato dopo 3 minuti
export const REACT_MS = 20 * 1000;      // finestra di Reazione
export const SCALE = {                  // adattamento al numero di giocatori
  2: { favus: 30, target: 4, shop: 3 },
  3: { favus: 40, target: 4, shop: 3 },
  4: { favus: 50, target: 5, shop: 4 },
  5: { favus: 60, target: 5, shop: 5 },
  6: { favus: 70, target: 5, shop: 6 },
};
export const REWARD = { favusPer: 10, playersPer: 15, favusKill: 2, ko: 1 };
const COPIES = { C: 3, R: 2, L: 1 };
const VOODOO = "SB-036", CONTRAPPASSO = "SB-034", SATANA = "SB-007";
const BACKUP_ROUND = 8;
const AREA_MAX = 5, HAND_MAX = 5, EQUIP_MAX = 2, POISON_MAX = 2;

// Contesto della chiamata in corso: ora e generatore casuale (iniettati dall'arbitro o dai test).
let CTX = { now: 0, rng: Math.random };
const d6 = () => 1 + Math.floor(CTX.rng() * 6);
const pick = (list) => list[Math.floor(CTX.rng() * list.length)];
function shuffle(a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(CTX.rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// Firebase non salva le liste vuote: le ricostruisco sempre.
const arr = (x) => (Array.isArray(x) ? x.filter((v) => v !== null && v !== undefined) : x ? Object.values(x) : []);

// ── Utilità sullo stato ──────────────────────────────────
export function normalize(s) {
  s.pub = s.pub || {};
  s.hands = s.hands || {};
  s.secret = s.secret || {};
  const P = s.pub;
  P.order = arr(P.order); P.base = arr(P.base); P.shop = arr(P.shop); P.log = arr(P.log);
  for (const [uid, p] of Object.entries(P.players || {})) {
    p.equip = arr(p.equip); p.area = arr(p.area); p.poisons = arr(p.poisons);
    p.ach = p.ach || {}; p.st = p.st || {}; p.st.fave = p.st.fave || {};
    s.hands[uid] = arr(s.hands[uid]);
  }
  if (P.favus) P.favus.poisons = arr(P.favus.poisons);
  for (const k of ["shop", "ben", "mal", "discard"]) s.secret[k] = arr(s.secret[k]);
  return s;
}

const players = (s) => s.pub.players;
const P = (s, uid) => s.pub.players[uid] || fail("Giocatore non in partita.");
const current = (s) => s.pub.order[s.pub.turn];
const nameOf = (s, id) => (id === "favus" ? "Favus" : s.pub.players[id]?.name || "?");
const card = (id) => byId[id] || fail("Carta sconosciuta.");
const champAt = (line, stage) => byId[LINES[line].cards[stage]];
const isPlayer = (s, id) => !!(id && id !== "favus" && s.pub.players[id]);
const canGainFave = (s, uid) => isPlayer(s, uid) && uid !== s.pub.guardian;
const favusAlive = (s) => !!(s.pub.favus && !s.pub.favus.dead && s.pub.phase === 1);

function log(s, m) {
  s.pub.log.push({ t: CTX.now, m });
  if (s.pub.log.length > 80) s.pub.log.splice(0, s.pub.log.length - 80);
}

function gainFave(s, uid, n, source) {
  if (!canGainFave(s, uid) || n <= 0) return 0;
  const p = P(s, uid);
  p.fave += n;
  p.st.fave[source] = (p.st.fave[source] || 0) + n;
  return n;
}

export function attackValue(s, uid) {
  const p = P(s, uid);
  const grave = p.poisons.filter((x) => x.grave).length;
  return Math.max(0, card(p.champ).atk + (p.atkBonus || 0) - grave);
}

function evolve(s, uid, stage, why) {
  const p = P(s, uid);
  if (stage <= p.stage) return;
  const c = champAt(p.line, stage);
  p.stage = stage; p.champ = c.id; p.max = c.ps;
  if (!p.ko) p.ps = c.ps;
  p.ach.evolved = true;
  p.st.evolvedRound = p.st.evolvedRound || s.pub.round;
  log(s, `${p.name} evolve in ${c.name}${why ? ` (${why})` : ""}.`);
}

// ── Mazzi ────────────────────────────────────────────────
function drawShop(s) {
  if (!s.secret.shop.length && s.secret.discard.length) {
    s.secret.shop = shuffle(s.secret.discard); s.secret.discard = [];
    log(s, "Il mazzo Shop è finito: gli scarti vengono rimescolati.");
  }
  return s.secret.shop.shift() || null;
}
const discard = (s, id) => s.secret.discard.push(id);

function refillShop(s) {
  const n = SCALE[s.pub.order.length].shop;
  while (s.pub.shop.length < n) { const c = drawShop(s); if (!c) break; s.pub.shop.push(c); }
}

// Pesca una Benedizione o Maledizione nell'Area Magica del bersaglio.
function drawMagic(s, deck, uid) {
  const p = P(s, uid);
  const id = s.secret[deck].shift();
  if (!id) { log(s, `Il mazzo ${deck === "ben" ? "Benedizioni" : "Maledizioni"} è vuoto.`); return; }
  if (p.area.length >= AREA_MAX) {
    s.secret[deck].push(id);
    log(s, `${p.name} ha l'Area Magica piena: ${card(id).name} non si applica.`);
    return;
  }
  p.area.push(id);
  log(s, `${p.name} riceve ${card(id).name}: ${card(id).text}`);
}

// ── Danni, KO, Favus, Guardiano ──────────────────────────
function damage(s, src, tgt, amount, kind = "effect") {
  amount = Math.max(0, Math.floor(amount));
  if (!amount) return 0;
  if (tgt === "favus") {
    const f = s.pub.favus;
    if (!favusAlive(s) || f.ps <= 0) return 0;
    const dealt = Math.min(amount, f.ps);
    f.ps -= dealt;
    log(s, `${nameOf(s, src)} infligge ${dealt} danni a Favus (${f.ps}/${f.max}).`);
    if (canGainFave(s, src)) {
      const p = P(s, src);
      p.st.dmgFavus = (p.st.dmgFavus || 0) + dealt;
      p.dmgF = (p.dmgF || 0) + dealt;
      while (p.dmgF >= REWARD.favusPer) { p.dmgF -= REWARD.favusPer; gainFave(s, src, 1, "danniFavus"); }
    }
    if (f.l50 === 0 && f.ps <= Math.floor(f.max / 2)) f.l50 = 1;
    if (f.l25 === 0 && f.ps <= Math.floor(f.max / 4)) f.l25 = 1;
    if (f.ps <= 0) favusDefeated(s, src);
    return dealt;
  }
  const p = s.pub.players[tgt];
  if (!p || p.ko) return 0;
  const dealt = Math.min(amount, p.ps);
  p.ps -= dealt;
  log(s, `${nameOf(s, src)} infligge ${dealt} danni a ${p.name}${kind === "poison" ? " con il veleno" : ""} (${p.ps}/${p.max}).`);
  if (isPlayer(s, src) && src !== tgt) {
    const q = P(s, src);
    q.st.dmgPlayers = (q.st.dmgPlayers || 0) + dealt;
    if (kind === "poison") q.st.dmgPoison = (q.st.dmgPoison || 0) + dealt;
    if (canGainFave(s, src)) {
      q.dmgP = (q.dmgP || 0) + dealt;
      while (q.dmgP >= REWARD.playersPer) { q.dmgP -= REWARD.playersPer; gainFave(s, src, 1, "danniGiocatori"); }
    }
  }
  if (p.ps <= 0) knockOut(s, tgt, src);
  return dealt;
}

function knockOut(s, uid, src) {
  const p = P(s, uid);
  p.ko = true; p.ps = 0; p.kos = (p.kos || 0) + 1; p.poisons = [];
  p.st.kos = (p.st.kos || 0) + 1;
  log(s, `${p.name} va KO!`);
  if (isPlayer(s, src) && src !== uid) {
    P(s, src).st.koGiven = (P(s, src).st.koGiven || 0) + 1;
    gainFave(s, src, REWARD.ko, "ko");
  }
  if (src === "favus" && s.pub.favus) {
    const f = s.pub.favus;
    f.ps = Math.min(f.max, f.ps + 10);
    log(s, `Favus recupera 10 PS (${f.ps}/${f.max}).`);
  }
  if (uid === s.pub.guardian) guardianDefeated(s, uid);
}

function favusDefeated(s, src) {
  const f = s.pub.favus;
  f.ps = 0;
  log(s, `Favus è sconfitto${isPlayer(s, src) ? ` da ${nameOf(s, src)}` : ""}!`);
  if (isPlayer(s, src)) {
    P(s, src).ach.favusKill = true;
    gainFave(s, src, REWARD.favusKill, "colpoFavus");
  }
  const eligible = Object.keys(players(s)).filter((u) => P(s, u).stage >= 1);
  if (!eligible.length) {
    for (const u of Object.keys(players(s))) evolve(s, u, 1, "nessuno era allo stadio Fava");
    f.ps = 10;
    log(s, "Favus si rialza con 10 PS: alla prossima sconfitta si sceglie il Guardiano.");
    return;
  }
  f.dead = true;
  s.pub.phase = 2;
  s.pub.phase2Round = s.pub.round;
  log(s, "Inizia la Fase 2: il Dominio del Guardiano.");
  chooseGuardian(s, eligible);
}

function chooseGuardian(s, candidates) {
  if (!candidates.length) { s.pub.guardian = null; return; }
  const best = Math.max(...candidates.map((u) => P(s, u).fave));
  const tied = candidates.filter((u) => P(s, u).fave === best);
  const uid = tied.length > 1 ? pick(tied) : tied[0];
  const g = P(s, uid);
  s.pub.guardian = uid;
  const c = champAt(g.line, 2);
  g.stage = 2; g.champ = c.id; g.max = c.ps; g.ps = c.ps; g.ko = false; g.poisons = [];
  g.fave = 0;
  g.ach.guardian = true;
  g.ach.evolved = true;
  log(s, `${g.name} diventa il Guardiano: ${c.name}!${tied.length > 1 ? " (spareggio ai dadi)" : ""}`);
}

function guardianDefeated(s, uid) {
  const g = P(s, uid);
  const c = champAt(g.line, 1);
  g.stage = 1; g.champ = c.id; g.max = c.ps;
  const half = Math.floor((g.sf || 0) / 2);
  g.sf = (g.sf || 0) - half;
  s.pub.guardian = null;
  const others = Object.keys(players(s)).filter((u) => u !== uid);
  const share = others.length ? Math.floor((half * 2) / others.length) : 0;
  if (half) {
    others.forEach((u) => { P(s, u).fave += share; P(s, u).st.fave.superfave = (P(s, u).st.fave.superfave || 0) + share; });
    log(s, `Il Guardiano cade: ${half} Superfave diventano ${half * 2} Fave, ${share} a testa. A ${g.name} restano ${g.sf} Superfave.`);
  } else log(s, `Il Guardiano ${g.name} cade.`);
  let cand = others.filter((u) => P(s, u).stage >= 1);
  if (!cand.length) cand = [uid];
  chooseGuardian(s, cand);
}

function win(s, uid) {
  s.pub.status = "ended";
  s.pub.winner = uid;
  s.pub.pending = null;
  s.pub.endedAt = CTX.now;
  log(s, `${nameOf(s, uid)} vince la partita!`);
}

// ── Veleno ───────────────────────────────────────────────
function addPoison(s, src, tgt, grave) {
  const target = tgt === "favus" ? (favusAlive(s) ? s.pub.favus : null) : s.pub.players[tgt];
  if (!target || target.ko) return;
  target.poisons = arr(target.poisons);
  if (target.poisons.length >= POISON_MAX) { log(s, `${nameOf(s, tgt)} ha già ${POISON_MAX} veleni: il nuovo fallisce.`); return; }
  const line = isPlayer(s, src) ? P(s, src).line : null;
  target.poisons.push({ src, line, val: 1, grave: !!grave, at: CTX.now });
  log(s, `${nameOf(s, src)} avvelena${grave ? " gravemente" : ""} ${nameOf(s, tgt)}.`);
}

function poisonValue(s, x) {
  const doubled = isPlayer(s, x.src) && P(s, x.src).champ === SATANA && x.line === P(s, x.src).line;
  return x.val * (doubled ? 2 : 1);
}

// Danni del veleno a inizio turno, poi un d6 per veleno: ogni pari ne rimuove uno (dal più vecchio).
function tickPoison(s, id) {
  const t = id === "favus" ? s.pub.favus : P(s, id);
  if (!t || !arr(t.poisons).length) return;
  for (const x of [...arr(t.poisons)]) {
    damage(s, x.src, id, poisonValue(s, x), "poison");
    if (id === "favus" ? !favusAlive(s) : t.ko) return;
  }
  const rolls = arr(t.poisons).map(() => d6());
  const cured = rolls.filter((r) => r % 2 === 0).length;
  t.poisons = arr(t.poisons).slice(cured);
  log(s, `${nameOf(s, id)} tira per il veleno: ${rolls.join(", ")}${cured ? ` — guarisce da ${cured}` : ""}.`);
}

// ── Turni e giri ─────────────────────────────────────────
function beginTurn(s, guard = 0) {
  if (s.pub.status !== "playing" || guard > 20) return;
  const uid = current(s);
  const p = P(s, uid);
  s.pub.turnStartedAt = CTX.now;
  s.pub.deadline = CTX.now + TURN_MS;
  p.acted = false;
  log(s, `Turno di ${p.name}.`);
  if (p.ko) revive(s, uid);
  tickPoison(s, uid);
  if (p.ko) { log(s, `${p.name} salta il turno.`); s.pub.pending = null; advanceTurn(s, guard + 1); }
}

function revive(s, uid) {
  const p = P(s, uid);
  p.ko = false;
  if (p.kos >= 3 && p.stage === 0) evolve(s, uid, 1, "terzo KO");
  p.ps = p.max;
  const lost = p.fave - Math.floor(p.fave / 2);
  p.fave = Math.floor(p.fave / 2);
  log(s, `${p.name} rientra in gioco con ${p.ps} PS${lost ? ` e perde ${lost} Fave` : ""}.`);
  const hand = s.hands[uid].length;
  const roll = d6();
  const n = Math.min(roll, Math.floor(hand / 2));
  if (n > 0) {
    s.pub.pending = { kind: "discard", for: uid, n };
    log(s, `${p.name} tira ${roll}: deve scartare ${n} ${n === 1 ? "carta" : "carte"}.`);
  }
}

function advanceTurn(s, guard = 0) {
  s.pub.pending = null;
  s.pub.turn += 1;
  if (s.pub.turn >= s.pub.order.length) {
    endRound(s);
    if (s.pub.status !== "playing") return;
  }
  beginTurn(s, guard);
}

function endRound(s) {
  const G = s.pub.guardian;
  for (const [uid, p] of Object.entries(players(s))) {
    if (uid === G) { p.sf = (p.sf || 0) + 1; p.st.guardianRounds = (p.st.guardianRounds || 0) + 1; }
    else gainFave(s, uid, 1, "fineGiro");
  }
  log(s, `Fine del giro ${s.pub.round}: ogni giocatore ottiene 1 Fava${G ? `, il Guardiano 1 Superfava (${P(s, G).sf}/${s.pub.target})` : ""}.`);
  if (G && P(s, G).sf >= s.pub.target) { win(s, G); return; }
  if (favusAlive(s)) favusTurn(s);
  if (s.pub.status !== "playing") return;
  refillShop(s);
  if (s.pub.round === BACKUP_ROUND) {
    for (const [uid, p] of Object.entries(players(s))) if (p.stage === 0) evolve(s, uid, 1, `fine dell'ottavo giro`);
  }
  s.pub.round += 1;
  const G2 = s.pub.guardian;
  s.pub.order = G2 ? [G2, ...s.pub.base.filter((u) => u !== G2)] : [...s.pub.base];
  s.pub.turn = 0;
}

function favusTurn(s) {
  const f = s.pub.favus;
  log(s, "Tocca a Favus.");
  tickPoison(s, "favus");
  if (!favusAlive(s)) return;
  const alive = Object.entries(players(s)).filter(([, p]) => !p.ko);
  if (alive.length) {
    const top = Math.max(...alive.map(([, p]) => p.ps));
    const target = pick(alive.filter(([, p]) => p.ps === top))[0];
    damage(s, "favus", target, f.atk, "attack");
  }
  for (const k of ["l50", "l25"]) {
    if (f[k] === 1 && favusAlive(s)) {
      f[k] = 2;
      log(s, "Favus scaglia la Lancia dello Spirito!");
      for (const [uid, p] of Object.entries(players(s))) if (!p.ko) damage(s, "favus", uid, Math.floor(p.max / 2), "attack");
    }
  }
}

// ── Creazione della partita ──────────────────────────────
// seats: [{ uid, name, champ }] con champ = Campione Baby scelto nella stanza.
export function createGame({ seats, host, lobby }, ctx) {
  CTX = { now: ctx.now, rng: ctx.rng || Math.random };
  const n = seats.length;
  if (n < 2 || n > 6) fail("Servono da 2 a 6 giocatori.");
  const sc = SCALE[n];
  const order = shuffle(seats.map((x) => x.uid));
  const shopDeck = shuffle(CARDS.filter((c) => c.kind === "equip" || c.kind === "magia")
    .flatMap((c) => Array(COPIES[c.rarity]).fill(c.id)));
  const s = normalize({
    pub: {
      v: 1, status: "playing", lobby: lobby || null, host, created: CTX.now,
      phase: 1, round: 1, turn: 0, order, base: [...order], guardian: null, target: sc.target,
      favus: { ps: sc.favus, max: sc.favus, atk: 5, l50: 0, l25: 0, dead: false, poisons: [] },
      players: {}, shop: [], log: [], pending: null, winner: null,
    },
    hands: {},
    secret: {
      shop: shopDeck,
      ben: shuffle(CARDS.filter((c) => c.kind === "benedizione").map((c) => c.id)),
      mal: shuffle(CARDS.filter((c) => c.kind === "maledizione").map((c) => c.id)),
      discard: [],
    },
  });
  for (const seat of seats) {
    const c = card(seat.champ);
    if (c.kind !== "campione" || c.stage !== 0 || c.boss) fail("Campione non valido.");
    s.pub.players[seat.uid] = {
      name: String(seat.name || "Giocatore").slice(0, 20), line: c.line, stage: 0, champ: c.id,
      ps: c.ps, max: c.ps, atkBonus: 0, fave: 5, sf: 0, ko: false, kos: 0, acted: false,
      equip: [], area: [], poisons: [], dmgF: 0, dmgP: 0, hand: 0, ach: {}, st: { fave: {} },
    };
    s.hands[seat.uid] = [drawShop(s)].filter(Boolean);
  }
  refillShop(s);
  log(s, `La partita inizia! Favus ha ${sc.favus} PS; per vincere servono ${sc.target} Superfave.`);
  beginTurn(s);
  syncCounts(s);
  return s;
}

function syncCounts(s) {
  for (const [uid, p] of Object.entries(players(s))) p.hand = s.hands[uid].length;
  s.pub.decks = { shop: s.secret.shop.length, ben: s.secret.ben.length, mal: s.secret.mal.length, discard: s.secret.discard.length };
}

// ── Azioni ───────────────────────────────────────────────
const int = (v, lo, hi) => { const n = Math.floor(Number(v)); if (!Number.isFinite(n) || n < lo || n > hi) fail("Valore non valido."); return n; };
const targetsOf = (s, list, { favus = true, self = true, uid } = {}) => {
  const out = [...new Set(arr(list))];
  if (!out.length) fail("Scegli almeno un bersaglio.");
  for (const t of out) {
    if (t === "favus") { if (!favus || !favusAlive(s)) fail("Favus non è un bersaglio valido."); continue; }
    const p = s.pub.players[t];
    if (!p) fail("Bersaglio non valido.");
    if (!self && t === uid) fail("Non puoi scegliere te stesso.");
  }
  return out;
};
const takeFromHand = (s, uid, id) => {
  const h = s.hands[uid]; const i = h.indexOf(id);
  if (i < 0) fail("Non hai questa carta in mano.");
  h.splice(i, 1);
  return id;
};

// Applica un'azione di un giocatore. Modifica e restituisce lo stato; lancia GameError se l'azione non è valida.
export function act(state, uid, a, ctx) {
  CTX = { now: ctx.now, rng: ctx.rng || Math.random };
  const s = normalize(state);
  const pub = s.pub;
  if (pub.status !== "playing") fail("La partita è finita.");
  if (!a || typeof a.type !== "string") fail("Azione non valida.");
  const isHost = uid === pub.host;
  if (!pub.players[uid] && !isHost) fail("Non sei in questa partita.");

  // Azioni sempre disponibili (con condizioni)
  if (a.type === "timeout") { doTimeout(s); syncCounts(s); return s; }
  if (a.type === "skip") {
    if (!isHost) fail("Solo l'host può saltare un turno.");
    log(s, `L'host salta il turno di ${nameOf(s, current(s))}.`);
    if (pub.pending?.kind === "reaction") resolveReaction(s, false);
    else advanceTurn(s);
    syncCounts(s); return s;
  }
  if (a.type === "abort") {
    if (!isHost) fail("Solo l'host può annullare la partita.");
    pub.status = "ended"; pub.winner = null; pub.aborted = true; pub.pending = null; pub.endedAt = CTX.now;
    log(s, "La partita è stata annullata dall'host.");
    syncCounts(s); return s;
  }

  const pend = pub.pending;
  if (pend?.kind === "reaction") {
    if (uid !== pend.for) fail(`Attendi la Reazione di ${nameOf(s, pend.for)}.`);
    if (a.type === "pass") resolveReaction(s, false);
    else if (a.type === "react") resolveReaction(s, true, a);
    else fail("Prima decidi se giocare la Reazione.");
    syncCounts(s); return s;
  }
  if (pend?.kind === "discard") {
    if (uid !== pend.for) fail(`Attendi che ${nameOf(s, pend.for)} scarti.`);
    if (a.type !== "discardKo") fail("Prima scegli le carte da scartare.");
    const ids = arr(a.cards);
    if (ids.length !== pend.n) fail(`Devi scartare ${pend.n} ${pend.n === 1 ? "carta" : "carte"}.`);
    ids.forEach((id) => discard(s, takeFromHand(s, uid, id)));
    log(s, `${nameOf(s, uid)} scarta ${ids.map((id) => card(id).name).join(", ")}.`);
    pub.pending = null;
    syncCounts(s); return s;
  }

  if (uid !== current(s)) fail("Non è il tuo turno.");
  const p = P(s, uid);
  switch (a.type) {
    case "endTurn":
      log(s, `${p.name} passa il turno.`);
      advanceTurn(s);
      break;
    case "attack": {
      if (p.acted) fail("In questo turno hai già attaccato o usato un'abilità.");
      const [t] = targetsOf(s, [a.target], { self: false, uid });
      if (t !== "favus" && pub.players[t].ko) fail("Il bersaglio è KO.");
      const mod = a.mod ? int(a.mod, -20, 20) : 0;
      const amount = Math.max(0, attackValue(s, uid) + mod);
      p.acted = true;
      log(s, `${p.name} attacca ${nameOf(s, t)}${mod ? ` (modificatore ${mod > 0 ? "+" : ""}${mod})` : ""}.`);
      if (t !== "favus" && s.hands[t].includes(VOODOO)) {
        pub.pending = { kind: "reaction", for: t, card: VOODOO, trigger: "attack", from: uid, amount, deadline: CTX.now + REACT_MS };
        log(s, `${nameOf(s, t)} può reagire…`);
      } else damage(s, uid, t, amount, "attack");
      break;
    }
    case "ability": {
      if (p.acted) fail("In questo turno hai già attaccato o usato un'abilità.");
      const ab = card(p.champ).abilities[int(a.index, 0, 5)] || fail("Abilità non valida.");
      if (ab.passive) fail("Le abilità passive non si attivano.");
      const F = [...ab.cost].filter((x) => x === "F").length, S = [...ab.cost].filter((x) => x === "S").length;
      const disc = a.free ? 1 : 0; // es. Determinazione/Concentrazione dichiarate dal giocatore
      const needF = Math.max(0, F - disc);
      if (p.fave < needF) fail(`Servono ${needF} Fave.`);
      if ((p.sf || 0) < S) fail(`Servono ${S} Superfave.`);
      p.fave -= needF; p.sf = (p.sf || 0) - S;
      p.acted = true;
      log(s, `${p.name} usa ${ab.name}: ${ab.text}`);
      break;
    }
    case "buy": {
      const slot = int(a.slot, 0, 10);
      const id = pub.shop[slot] || fail("Questa carta non è più nello Shop.");
      const price = Math.max(0, card(id).price + (a.priceMod ? int(a.priceMod, -5, 5) : 0));
      if (p.fave < price) fail(`Servono ${price} Fave.`);
      if (s.hands[uid].length >= HAND_MAX) {
        if (!a.discard) fail("Hai la mano piena: scegli una carta da scartare.");
        discard(s, takeFromHand(s, uid, a.discard));
        log(s, `${p.name} scarta ${card(a.discard).name}.`);
      }
      p.fave -= price;
      pub.shop.splice(slot, 1);
      s.hands[uid].push(id);
      log(s, `${p.name} compra ${card(id).name} per ${price} ${price === 1 ? "Fava" : "Fave"}.`);
      break;
    }
    case "equip": {
      const id = a.card;
      if (!s.hands[uid].includes(id) || card(id).kind !== "equip") fail("Non hai questo Equipaggiamento in mano.");
      if (p.equip.length >= EQUIP_MAX) {
        const i = p.equip.indexOf(a.replace);
        if (i < 0) fail("Hai già 2 Equipaggiamenti: scegli quale sostituire.");
        discard(s, p.equip.splice(i, 1)[0]);
      }
      takeFromHand(s, uid, id);
      p.equip.push(id);
      log(s, `${p.name} equipaggia ${card(id).name}.`);
      break;
    }
    case "play": {
      const id = a.card;
      if (!s.hands[uid].includes(id) || card(id).kind !== "magia") fail("Non hai questa Magia in mano.");
      takeFromHand(s, uid, id);
      discard(s, id);
      log(s, `${p.name} gioca ${card(id).name}: ${card(id).text}`);
      break;
    }
    case "discard":
      discard(s, takeFromHand(s, uid, a.card));
      log(s, `${p.name} scarta ${card(a.card).name}.`);
      break;
    case "evolve":
      if (p.stage !== 0) fail("Puoi evolvere a mano solo dallo stadio Baby Fava.");
      evolve(s, uid, 1, "condizione evolutiva");
      break;
    case "effect":
      effect(s, uid, a);
      break;
    default:
      fail("Azione sconosciuta.");
  }
  syncCounts(s);
  return s;
}

// Pannello effetti: il giocatore di turno dichiara l'effetto della carta o abilità appena usata.
function effect(s, uid, a) {
  const me = P(s, uid);
  switch (a.op) {
    case "damage": {
      const amount = int(a.amount, 1, 99);
      for (const t of targetsOf(s, a.targets)) damage(s, uid, t, amount, "effect");
      break;
    }
    case "heal": {
      const amount = int(a.amount, 1, 99);
      for (const t of targetsOf(s, a.targets, { favus: false })) {
        const p = P(s, t); if (p.ko) continue;
        const was = p.ps; p.ps = Math.min(p.max, p.ps + amount);
        log(s, `${me.name} cura ${p.name} di ${p.ps - was} PS (${p.ps}/${p.max}).`);
      }
      break;
    }
    case "poison":
      for (const t of targetsOf(s, a.targets)) addPoison(s, uid, t, !!a.grave);
      break;
    case "boostPoison": { // Getta fiele su un bersaglio già avvelenato dalla tua linea
      const [t] = targetsOf(s, [a.target]);
      const tg = t === "favus" ? s.pub.favus : P(s, t);
      const x = arr(tg.poisons).find((v) => v.line === me.line);
      if (!x) fail("Il bersaglio non ha un veleno della tua linea.");
      damage(s, uid, t, poisonValue(s, x), "poison");
      x.val += 1;
      log(s, `Il veleno su ${nameOf(s, t)} ora vale ${x.val}.`);
      break;
    }
    case "cure": {
      let n = 0;
      for (const t of targetsOf(s, a.targets)) {
        const tg = t === "favus" ? s.pub.favus : P(s, t);
        if (arr(tg.poisons).length) { tg.poisons = []; n++; }
      }
      log(s, `${me.name} cura dal veleno ${n} ${n === 1 ? "creatura" : "creature"}.`);
      break;
    }
    case "fave": {
      const [t] = targetsOf(s, [a.target], { favus: false });
      const d = int(a.delta, -10, 10);
      if (d > 0) { const got = gainFave(s, t, d, "effetto"); log(s, `${nameOf(s, t)} ottiene ${got} Fave.`); }
      else { const p = P(s, t); const lost = Math.min(p.fave, -d); p.fave -= lost; log(s, `${p.name} perde ${lost} Fave.`); }
      break;
    }
    case "steal": {
      const [t] = targetsOf(s, [a.from], { favus: false, self: false, uid });
      const p = P(s, t); const n = Math.min(p.fave, int(a.n, 1, 5));
      p.fave -= n; me.fave += n; me.st.fave.rubate = (me.st.fave.rubate || 0) + n;
      log(s, `${me.name} ruba ${n} ${n === 1 ? "Fava" : "Fave"} a ${p.name}.`);
      break;
    }
    case "drawBen":
      for (const t of targetsOf(s, a.targets, { favus: false })) drawMagic(s, "ben", t);
      break;
    case "drawMal": {
      const ts = targetsOf(s, a.targets, { favus: false });
      for (const t of ts) {
        if (t !== uid && !s.pub.pending && s.hands[t].includes(CONTRAPPASSO)) {
          s.pub.pending = { kind: "reaction", for: t, card: CONTRAPPASSO, trigger: "maledizione", from: uid, deadline: CTX.now + REACT_MS };
          log(s, `${nameOf(s, t)} può reagire…`);
        } else drawMagic(s, "mal", t);
      }
      break;
    }
    case "removeArea": {
      const [t] = targetsOf(s, [a.target], { favus: false });
      const p = P(s, t); const i = p.area.indexOf(a.card);
      if (i < 0) fail("Quella carta non è nell'Area Magica.");
      const id = p.area.splice(i, 1)[0];
      s.secret[card(id).kind === "benedizione" ? "ben" : "mal"].push(id);
      log(s, `${me.name} rimuove ${card(id).name} dall'Area Magica di ${p.name}.`);
      break;
    }
    case "moveArea": {
      const [from] = targetsOf(s, [a.from], { favus: false });
      const [to] = targetsOf(s, [a.to], { favus: false });
      const pf = P(s, from), pt = P(s, to);
      const i = pf.area.indexOf(a.card);
      if (i < 0) fail("Quella carta non è nell'Area Magica.");
      if (pt.area.length >= AREA_MAX) fail(`${pt.name} ha l'Area Magica piena.`);
      pt.area.push(pf.area.splice(i, 1)[0]);
      log(s, `${me.name} sposta ${card(a.card).name} da ${pf.name} a ${pt.name}.`);
      break;
    }
    case "atkBonus": {
      const [t] = targetsOf(s, [a.target], { favus: false });
      const d = int(a.delta, -10, 10);
      P(s, t).atkBonus = (P(s, t).atkBonus || 0) + d;
      log(s, `L'attacco base di ${nameOf(s, t)} cambia di ${d > 0 ? "+" : ""}${d} (ora ${attackValue(s, t)}).`);
      break;
    }
    case "extra":
      me.acted = false;
      log(s, `${me.name} ottiene un'azione in più in questo turno.`);
      break;
    case "roll": {
      const rolls = Array.from({ length: int(a.n || 1, 1, 3) }, d6);
      s.pub.lastRoll = { by: uid, rolls, t: CTX.now };
      log(s, `${me.name} tira ${rolls.length > 1 ? "i dadi" : "il dado"}: ${rolls.join(", ")}.`);
      break;
    }
    case "note": {
      const text = String(a.text || "").trim().slice(0, 140);
      if (!text) fail("Scrivi la nota.");
      log(s, `${me.name}: ${text}`);
      break;
    }
    default:
      fail("Effetto sconosciuto.");
  }
}

function resolveReaction(s, reacted, a = {}) {
  const pend = s.pub.pending;
  s.pub.pending = null;
  const who = pend.for;
  if (reacted) {
    if (!s.hands[who].includes(pend.card)) fail("Non hai più questa Reazione.");
    takeFromHand(s, who, pend.card);
    discard(s, pend.card);
  }
  if (pend.trigger === "attack") {
    let target = who;
    if (reacted) {
      const [t] = targetsOf(s, [a.target], { self: false, uid: who });
      if (t !== "favus" && s.pub.players[t].ko) fail("Il bersaglio è KO.");
      target = t;
      log(s, `${nameOf(s, who)} gioca Voodoo: il colpo va su ${nameOf(s, target)}!`);
    } else log(s, `${nameOf(s, who)} non reagisce.`);
    damage(s, pend.from, target, pend.amount, "attack");
  } else if (pend.trigger === "maledizione") {
    drawMagic(s, "mal", who);
    if (reacted) { log(s, `${nameOf(s, who)} gioca Contrappasso!`); drawMagic(s, "mal", pend.from); }
    else log(s, `${nameOf(s, who)} non reagisce.`);
  }
}

function doTimeout(s) {
  const pub = s.pub;
  if (pub.pending?.kind === "reaction") {
    if (CTX.now < pub.pending.deadline) fail("Il tempo per reagire non è ancora scaduto.");
    log(s, `Tempo scaduto per la Reazione di ${nameOf(s, pub.pending.for)}.`);
    resolveReaction(s, false);
    return;
  }
  if (CTX.now < pub.deadline) fail("Il turno non è ancora scaduto.");
  if (pub.pending?.kind === "discard") {
    const h = s.hands[pub.pending.for];
    for (let i = 0; i < pub.pending.n && h.length; i++) discard(s, h.splice(Math.floor(CTX.rng() * h.length), 1)[0]);
  }
  log(s, `Tempo scaduto: ${nameOf(s, current(s))} salta il turno.`);
  advanceTurn(s);
}

// Riepilogo per il registro delle partite (bilanciamento).
export function summary(s) {
  const pub = s.pub;
  return {
    created: pub.created, ended: pub.endedAt || null, aborted: !!pub.aborted,
    durationMin: pub.endedAt ? Math.round((pub.endedAt - pub.created) / 60000) : null,
    players: pub.base.length, rounds: pub.round, phase2Round: pub.phase2Round || null,
    winner: pub.winner || null,
    seats: Object.fromEntries(Object.entries(pub.players).map(([uid, p]) => [uid, {
      name: p.name, line: p.line, finalStage: p.stage, kos: p.st.kos || 0, koGiven: p.st.koGiven || 0,
      dmgFavus: p.st.dmgFavus || 0, dmgPlayers: p.st.dmgPlayers || 0, dmgPoison: p.st.dmgPoison || 0,
      fave: p.st.fave, evolvedRound: p.st.evolvedRound || null, guardianRounds: p.st.guardianRounds || 0, sf: p.sf || 0,
    }])),
  };
}
