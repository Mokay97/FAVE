// Logica dell'arbitro, indipendente da Firebase: riceve un adattatore del database (`db`),
// l'utente autenticato e i dati della richiesta. index.js la collega alle Cloud Functions;
// i test la eseguono con un database simulato.
//   db.get(path) · db.set(path, val) · db.update({ path: val }) · db.tx(path, fn) → { committed, val } · db.now()
import { createGame, act as engineAct, GameError, summary } from "./engine/engine.js";
import { byId, LINES } from "./engine/cards.js";
import { POOL, addCard, normalize as normalizeCol, unlockedLines, owns, craftCost } from "./engine/progress.js";

export class Refusal extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
const refuse = (msg, code = "failed-precondition") => { throw new Refusal(code, msg); };
export const PACK = { cost: 1, size: 3, rare: 0.2 };
const ACH = { evolved: "Prima evoluzione", favusKill: "Primo colpo finale su Favus", guardian: "Prima volta Guardiano" };

async function requireApproved(db, uid) {
  const [status, admin] = await Promise.all([db.get(`users/${uid}/status`), db.get(`admins/${uid}`)]);
  if (status !== "ok" && admin !== true) refuse("Il tuo account non è ancora approvato.", "permission-denied");
}

const CODE_RE = /^[A-Z0-9]{5}$/;

// ── Collezione ────────────────────────────────────────────
export async function chooseStarter(db, { uid }, { line }) {
  await requireApproved(db, uid);
  if (!LINES[line]) refuse("Linea non valida.", "invalid-argument");
  const r = await db.tx(`collections/${uid}`, (cur) => {
    cur = cur || {};
    if (cur.starter) return; // già scelto
    normalizeCol(cur);
    cur.starter = line;
    cur.own = { ...(cur.own || {}) };
    for (const id of LINES[line].cards) if (!owns(cur, id)) cur.own[id] = 1;
    return cur;
  });
  if (!r.committed) refuse("Hai già scelto il tuo Campione di partenza.");
  return { ok: true };
}

export async function importOld(db, { uid }, { own, spent, opened }) {
  await requireApproved(db, uid);
  const clean = {};
  let total = 0;
  for (const [id, n] of Object.entries(own || {})) {
    if (!POOL.some((c) => c.id === id)) continue;
    const k = Math.min(10, Math.max(0, Math.floor(+n || 0)));
    if (k) { clean[id] = k; total += k; }
  }
  const op = Math.min(50, Math.max(0, Math.floor(+opened || 0)));
  const sp = Math.min(50, Math.max(0, Math.floor(+spent || 0)));
  if (!total) refuse("Non ci sono carte da importare.", "invalid-argument");
  if (total > Math.max(1, op) * PACK.size) refuse("La collezione da importare non è coerente con le buste aperte.", "invalid-argument");
  const spirits = (await db.get(`stats/${uid}/spirits`)) || 0;
  const r = await db.tx(`collections/${uid}`, (cur) => {
    cur = cur || {};
    if (cur.opened || cur.imported) return;
    normalizeCol(cur);
    for (const [id, n] of Object.entries(clean)) for (let i = 0; i < n; i++) addCard(cur, id);
    cur.spent = Math.max(cur.spent || 0, Math.min(sp, spirits));
    cur.opened = op;
    cur.imported = true;
    return cur;
  });
  if (!r.committed) refuse("Hai già aperto buste o importato una collezione.");
  return { ok: true };
}

function drawPack(rng) {
  return Array.from({ length: PACK.size }, () => {
    const rare = rng() < PACK.rare;
    let q = POOL.filter((c) => (c.rarity !== "C") === rare);
    if (!q.length) q = POOL;
    return q[Math.floor(rng() * q.length)].id;
  });
}

export async function openPack(db, { uid }, _data, rng) {
  await requireApproved(db, uid);
  const spirits = (await db.get(`stats/${uid}/spirits`)) || 0;
  let drawn = [];
  const r = await db.tx(`collections/${uid}`, (cur) => {
    cur = cur || {};
    if ((cur.spent || 0) + PACK.cost > spirits) return;
    normalizeCol(cur);
    drawn = drawPack(rng).map((id) => [id, addCard(cur, id)]);
    cur.spent = (cur.spent || 0) + PACK.cost;
    cur.opened = (cur.opened || 0) + 1;
    return cur;
  });
  if (!r.committed) refuse("Non hai Spiriti Favolosi a sufficienza.");
  return { drawn };
}

export async function craft(db, { uid }, { card }) {
  await requireApproved(db, uid);
  if (!POOL.some((c) => c.id === card)) refuse("Carta non valida.", "invalid-argument");
  const cost = craftCost(card);
  const r = await db.tx(`collections/${uid}`, (cur) => {
    cur = cur || {};
    normalizeCol(cur);
    if (owns(cur, card) || (cur.fragments || 0) < cost) return;
    cur.fragments -= cost;
    cur.own = { ...(cur.own || {}), [card]: 1 };
    return cur;
  });
  if (!r.committed) refuse("Frammenti insufficienti o carta già posseduta.");
  return { ok: true, lineComplete: unlockedLines(r.val).includes(byId[card].line) };
}

// ── Partite ───────────────────────────────────────────────
export async function startGame(db, { uid }, { lobby }, rng) {
  await requireApproved(db, uid);
  if (!CODE_RE.test(String(lobby))) refuse("Stanza non valida.", "invalid-argument");
  const l = await db.get(`lobbies/${lobby}`);
  if (!l) refuse("La stanza non esiste più.", "not-found");
  if (l.host !== uid) refuse("Solo chi ha creato la stanza può iniziare la partita.", "permission-denied");
  if (l.status !== "open" || l.game) refuse("La partita è già iniziata.");
  const seats = Object.entries(l.players || {}).sort((a, b) => a[1].joinedAt - b[1].joinedAt)
    .map(([id, p]) => ({ uid: id, name: p.name, champ: p.champ, ready: p.ready }));
  if (seats.length < 2) refuse("Servono almeno 2 giocatori.");
  const notReady = seats.filter((p) => !p.ready);
  if (notReady.length) refuse(`Non sono ancora pronti: ${notReady.map((p) => p.name).join(", ")}.`);
  for (const p of seats) {
    const col = (await db.get(`collections/${p.uid}`)) || {};
    if (!unlockedLines(col).includes(byId[p.champ]?.line)) refuse(`${p.name} non ha ancora sbloccato la linea di ${byId[p.champ]?.name || "quel Campione"}.`);
  }
  const now = db.now();
  const gid = `${lobby}-${now.toString(36)}`;
  const state = createGame({ seats, host: uid, lobby }, { now, rng });
  const upd = { [`games/${gid}`]: state, [`lobbies/${lobby}/status`]: "closed", [`lobbies/${lobby}/game`]: gid };
  for (const p of seats) upd[`activeGames/${p.uid}/${gid}`] = { name: l.name, at: now };
  await db.update(upd);
  return { gid };
}

export async function act(db, { uid }, { gid, action }, rng) {
  if (!/^[A-Z0-9]{5}-[a-z0-9]+$/.test(String(gid))) refuse("Partita non valida.", "invalid-argument");
  let err = null;
  const r = await db.tx(`games/${gid}`, (cur) => {
    if (cur === null) return null; // primo tentativo senza dati in memoria: il database lo ripete con i dati veri
    try { err = null; return engineAct(cur, uid, action, { now: db.now(), rng }); }
    catch (e) { err = e; return; }
  });
  if (err) { if (err instanceof GameError) refuse(err.message); throw err; }
  if (!r.val) refuse("La partita non esiste.", "not-found");
  if (r.val.pub?.status === "ended") await finishGame(db, gid);
  return { ok: true };
}

// A fine partita: Spiriti, imprese, classifica, registro. Una sola volta per partita.
export async function finishGame(db, gid) {
  const lock = await db.tx(`games/${gid}/pub/rewarded`, (v) => (v ? undefined : true));
  if (!lock.committed) return;
  const g = await db.get(`games/${gid}`);
  const pub = g.pub;
  const rewards = {};
  if (!pub.aborted && pub.winner) {
    for (const [uid, p] of Object.entries(pub.players)) {
      const ach = [];
      const r = await db.tx(`achievements/${uid}`, (cur) => {
        cur = cur || {};
        ach.length = 0;
        for (const k of Object.keys(ACH)) if (p.ach?.[k] && !cur[k]) { cur[k] = db.now(); ach.push(k); }
        return ach.length ? cur : undefined;
      });
      const got = r.committed ? ach.slice() : [];
      const win = uid === pub.winner;
      const spirits = 1 + (win ? 1 : 0) + got.length;
      await db.tx(`stats/${uid}`, (cur) => {
        cur = cur || { wins: 0, games: 0, spirits: 0 };
        return { wins: (cur.wins || 0) + (win ? 1 : 0), games: (cur.games || 0) + 1, spirits: (cur.spirits || 0) + spirits };
      });
      rewards[uid] = { spirits, ach: got.map((k) => ACH[k]) };
    }
  }
  const upd = {
    [`games/${gid}/pub/rewards`]: rewards,
    [`gameLogs/${gid}`]: summary(g),
  };
  if (pub.lobby) upd[`lobbies/${pub.lobby}`] = null;
  for (const uid of Object.keys(pub.players)) upd[`activeGames/${uid}/${gid}`] = null;
  await db.update(upd);
}
