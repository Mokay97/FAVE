// Collaudo del motore: gioca molte partite con azioni casuali e controlla a ogni passo
// che le regole di base reggano (nessuna carta persa o duplicata, PS e Fave coerenti, partite che finiscono).
// Uso: node functions/test/simulate.mjs [numero partite]
import { createGame, act, GameError, TURN_MS, REACT_MS, attackValue, summary } from "../engine/engine.js";
import { CARDS, byId } from "../engine/cards.js";

function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const N = +process.argv[2] || 300;
const BABIES = CARDS.filter((c) => c.kind === "campione" && c.stage === 0 && !c.boss).map((c) => c.id);
const SHOP_TOTAL = CARDS.filter((c) => c.kind === "equip" || c.kind === "magia").reduce((n, c) => n + ({ C: 3, R: 2, L: 1 })[c.rarity], 0);

function check(s, tag) {
  const pub = s.pub;
  let shop = s.secret.shop.length + s.secret.discard.length + pub.shop.length, ben = s.secret.ben.length, mal = s.secret.mal.length;
  for (const [uid, p] of Object.entries(pub.players)) {
    shop += s.hands[uid].length + p.equip.length;
    for (const id of p.area) byId[id].kind === "benedizione" ? ben++ : mal++;
    if (p.ps < 0 || p.ps > p.max) throw new Error(`${tag}: PS fuori limite ${p.ps}/${p.max}`);
    if (p.ko && p.ps !== 0) throw new Error(`${tag}: KO con PS`);
    if (p.fave < 0 || (p.sf || 0) < 0) throw new Error(`${tag}: Fave negative`);
    if (s.hands[uid].length > 5) throw new Error(`${tag}: mano oltre 5`);
    if (p.equip.length > 2 || p.area.length > 5 || p.poisons.length > 2) throw new Error(`${tag}: limiti superati`);
    if (byId[p.champ].line !== p.line || byId[p.champ].stage !== p.stage) throw new Error(`${tag}: Campione incoerente`);
    if (uid === pub.guardian && p.stage !== 2 && !p.ko) throw new Error(`${tag}: Guardiano non allo stadio Guardiana`);
  }
  if (shop !== SHOP_TOTAL) throw new Error(`${tag}: carte Shop ${shop} invece di ${SHOP_TOTAL}`);
  if (ben !== 10 || mal !== 10) throw new Error(`${tag}: Benedizioni ${ben}, Maledizioni ${mal}`);
  if (pub.favus && (pub.favus.ps < 0 || pub.favus.ps > pub.favus.max)) throw new Error(`${tag}: PS di Favus`);
}

function randomAction(s, uid, rng) {
  const pub = s.pub, p = pub.players[uid], hand = s.hands[uid];
  const others = Object.keys(pub.players).filter((u) => u !== uid && !pub.players[u].ko);
  const foes = [...others, ...(pub.phase === 1 && pub.favus && !pub.favus.dead ? ["favus", "favus"] : [])];
  const pick = (a) => a[Math.floor(rng() * a.length)];
  const r = rng();
  if (r < 0.32 && !p.acted && foes.length) return { type: "attack", target: pick(foes) };
  if (r < 0.42 && !p.acted) return { type: "ability", index: Math.floor(rng() * 3) };
  if (r < 0.50 && pub.shop.length) return { type: "buy", slot: Math.floor(rng() * pub.shop.length), discard: hand[0] };
  if (r < 0.55 && hand.length) {
    const c = pick(hand);
    return byId[c].kind === "equip" ? { type: "equip", card: c, replace: p.equip[0] } : { type: "play", card: c };
  }
  if (r < 0.70) {
    const all = [uid, ...others];
    const ops = [
      { op: "damage", targets: [pick(foes.length ? foes : all)], amount: 1 + Math.floor(rng() * 8) },
      { op: "heal", targets: [uid], amount: 3 },
      { op: "poison", targets: [pick(foes.length ? foes : all)], grave: rng() < 0.3 },
      { op: "boostPoison", target: pick(foes.length ? foes : all) },
      { op: "cure", targets: all },
      { op: "drawBen", targets: [pick(all)] },
      { op: "drawMal", targets: [pick(all)] },
      { op: "fave", target: uid, delta: 1 },
      { op: "steal", from: pick(others.length ? others : [uid]), n: 1 },
      { op: "atkBonus", target: uid, delta: 1 },
      { op: "extra" },
      { op: "roll", n: 2 },
      { op: "removeArea", target: uid, card: p.area[0] },
    ];
    return { type: "effect", ...pick(ops) };
  }
  if (r < 0.72) return { type: "evolve" };
  return { type: "endTurn" };
}

let ended = 0, phase2 = 0, totalRounds = 0, gameErrors = 0, steps = 0, reactions = 0, guardFalls = 0;
for (let g = 0; g < N; g++) {
  const rng = mulberry32(1000 + g);
  let now = 1_700_000_000_000;
  const n = 2 + (g % 5);
  const seats = Array.from({ length: n }, (_, i) => ({ uid: `u${i}`, name: `G${i}`, champ: BABIES[Math.floor(rng() * BABIES.length)] }));
  let s = createGame({ seats, host: "u0", lobby: "TEST" + g }, { now, rng });
  check(s, `partita ${g} inizio`);
  let lastGuardian = null;
  for (let i = 0; i < 6000 && s.pub.status === "playing"; i++) {
    now += 1000 + Math.floor(rng() * 20000);
    const pend = s.pub.pending;
    let uid, a;
    if (pend?.kind === "reaction") {
      uid = pend.for; reactions++;
      const targets = Object.keys(s.pub.players).filter((u) => u !== uid && !s.pub.players[u].ko);
      a = rng() < 0.5 && targets.length ? { type: "react", target: targets[0] } : (rng() < 0.5 ? { type: "pass" } : null);
      if (!a) { now += REACT_MS; uid = "u0"; a = { type: "timeout" }; }
    } else if (pend?.kind === "discard") {
      uid = pend.for; a = { type: "discardKo", cards: s.hands[uid].slice(0, pend.n) };
    } else {
      uid = s.pub.order[s.pub.turn];
      if (rng() < 0.01) { now += TURN_MS; a = { type: "timeout" }; uid = "u1"; }
      else a = randomAction(s, uid, rng);
    }
    const before = JSON.stringify(s);
    try { s = act(JSON.parse(before), uid, a, { now, rng }); steps++; }
    catch (e) {
      if (!(e instanceof GameError)) { console.error("ERRORE INTERNO", g, i, a, e); process.exit(1); }
      gameErrors++; s = JSON.parse(before);
    }
    check(s, `partita ${g} passo ${i} ${JSON.stringify(a)}`);
    if (lastGuardian && s.pub.guardian !== lastGuardian) guardFalls++;
    lastGuardian = s.pub.guardian;
  }
  if (s.pub.status === "ended") { ended++; totalRounds += s.pub.round; }
  if (s.pub.phase === 2) phase2++;
  if (g === 0) console.log("Esempio di riepilogo:", JSON.stringify(summary(s)).slice(0, 300), "…");
}
console.log(`Partite: ${N} · concluse con un vincitore: ${ended} · arrivate in Fase 2: ${phase2}`);
console.log(`Giri medi delle partite concluse: ${(totalRounds / Math.max(1, ended)).toFixed(1)} · azioni valide: ${steps} · azioni rifiutate (normale): ${gameErrors}`);
console.log(`Finestre di Reazione: ${reactions} · cambi di Guardiano: ${guardFalls}`);
console.log("Tutti i controlli superati.");
