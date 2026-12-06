// Il tavolo di gioco. Lo stato lo decide l'arbitro sul server: qui si mostra la partita
// e si inviano le azioni (fb.call("act")). Ogni giocatore vede solo la propria mano.
import { fb } from "../firebase.js";
import { session } from "../session.js";
import { byId, KINDS, STAGES } from "../data/cards.js";
import { renderCard, fitCards, esc } from "../ui/card.js";
import { attempt, toast } from "../ui/dom.js";
import { ICON } from "../ui/icons.js";
import { openDetail } from "./detail.js";

const arr = (x) => (Array.isArray(x) ? x.filter((v) => v != null) : x ? Object.values(x) : []);
const pct = (a, b) => (b ? Math.max(0, Math.min(100, Math.round((a / b) * 100))) : 0);
const hhmm = (t) => new Date(t).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

function norm(pub) {
  for (const k of ["order", "base", "shop", "log"]) pub[k] = arr(pub[k]);
  for (const p of Object.values(pub.players || {})) { p.equip = arr(p.equip); p.area = arr(p.area); p.poisons = arr(p.poisons); }
  if (pub.favus) pub.favus.poisons = arr(pub.favus.poisons);
  return pub;
}

// Foglio a comparsa unico, fuori dal tavolo: non si chiude quando arrivano aggiornamenti.
function sheetEl() {
  let d = document.querySelector("#sheet");
  if (!d) {
    d = document.createElement("dialog");
    d.id = "sheet"; d.className = "sheet";
    d.addEventListener("click", (e) => { if (e.target === d) d.close(); });
    document.body.append(d);
  }
  return d;
}

const EFFECTS = [
  ["damage", "Danni", { targets: "all", amount: true }],
  ["heal", "Cura", { targets: "players", amount: true }],
  ["poison", "Veleno", { targets: "all", grave: true }],
  ["boostPoison", "Rinforza veleno", { target: "all" }],
  ["cure", "Togli veleni", { targets: "all" }],
  ["fave", "Fave + o −", { target: "players", delta: true }],
  ["steal", "Ruba Fave", { from: true, n: true }],
  ["drawBen", "Benedizione", { targets: "players" }],
  ["drawMal", "Maledizione", { targets: "players" }],
  ["removeArea", "Rimuovi dall'Area", { areaCard: true }],
  ["moveArea", "Sposta dall'Area", { areaCard: true, to: true }],
  ["atkBonus", "Attacco base + o −", { target: "players", delta: true }],
  ["extra", "Azione in più", {}],
  ["roll", "Tira dadi", { n: true }],
  ["note", "Nota nel registro", { text: true }],
];

export function renderTable(root, gid) {
  const uid = session.user.uid;
  const sheet = sheetEl();
  let pub = null, hand = [], busy = false;
  const tries = {};
  root.innerHTML = `<p class="empty">Caricamento della partita…</p>`;

  const send = async (action, okMsg) => {
    if (busy) return false;
    busy = true;
    const r = await attempt(() => fb.call("act", { gid, action }), okMsg);
    busy = false;
    return r;
  };
  const name = (id) => (id === "favus" ? "Favus" : pub.players[id]?.name || "?");
  const atkOf = (id) => { const p = pub.players[id]; return Math.max(0, byId[p.champ].atk + (p.atkBonus || 0) - p.poisons.filter((x) => x.grave).length); };
  const favusUp = () => pub.phase === 1 && pub.favus && !pub.favus.dead;
  const current = () => pub.order[pub.turn];
  const myTurn = () => pub.status === "playing" && current() === uid && !pub.pending;
  const me = () => pub.players[uid];

  // ── Disegno del tavolo ───────────────────────────────
  function draw() {
    if (!pub) {
      root.innerHTML = `<h2 class="title">Partita non trovata</h2><p class="lead">Forse è stata annullata.</p><a class="btn ghost" href="#/partite">Torna alle partite</a>`;
      return;
    }
    const inGame = !!pub.players[uid];
    const cur = current();
    root.innerHTML = `
      <div class="tb-head">
        <div><h2 class="title tb-title">Giro ${pub.round} · Fase ${pub.phase}</h2>
          <p class="tb-turn">${pub.status === "playing" ? (cur === uid ? "<b>Tocca a te</b>" : `Tocca a <b>${esc(name(cur))}</b>`) : "Partita conclusa"}
          ${pub.status === "playing" ? `<span class="clock" id="clock"></span>` : ""}</p></div>
        <a class="btn ghost small" href="#/partite">Esci</a>
      </div>
      ${endBanner()}
      ${pendingBox()}
      ${bossPanel()}
      <h3 class="sect">Giocatori</h3>
      <div class="pls">${pub.base.map(playerRow).join("")}</div>
      ${inGame && pub.status === "playing" ? actionsBar() : ""}
      ${inGame ? `<h3 class="sect">La tua mano <span class="mu">${hand.length}/5</span></h3>
        <div class="grid cards-sm">${hand.length ? hand.map((id, i) => `<button class="cardbtn" data-hand="${i}" aria-label="${esc(byId[id].name)}">${renderCard(byId[id])}</button>`).join("") : `<p class="mu">Nessuna carta.</p>`}</div>` : ""}
      <h3 class="sect">Shop <span class="mu">${pub.decks ? `· mazzo ${pub.decks.shop} · scarti ${pub.decks.discard}` : ""}</span></h3>
      <div class="grid cards-sm">${pub.shop.map((id, i) => `<button class="cardbtn" data-shop="${i}" aria-label="${esc(byId[id].name)}, ${byId[id].price} Fave">${renderCard(byId[id])}</button>`).join("") || `<p class="mu">Lo Shop è vuoto.</p>`}</div>
      <h3 class="sect">Registro</h3>
      <ol class="tlog">${pub.log.slice(-40).reverse().map((l) => `<li><span class="mu">${hhmm(l.t)}</span> ${esc(l.m)}</li>`).join("")}</ol>
      ${pub.host === uid && pub.status === "playing" ? `<details class="host"><summary>Strumenti dell'host</summary>
        <div class="actions"><button class="btn ghost small" data-host="skip">Salta il turno di ${esc(name(cur))}</button>
        <button class="btn ghost small" data-host="abort">Annulla la partita</button></div></details>` : ""}`;
    fitCards(root);
    tick();
  }

  function endBanner() {
    if (pub.status !== "ended") return "";
    const r = pub.rewards?.[uid];
    return `<div class="panel endbox">
      <h3>${pub.aborted ? "Partita annullata" : `${ICON.crown} Vince ${esc(name(pub.winner))}!`}</h3>
      ${r ? `<p>Hai guadagnato <b>${r.spirits} ${r.spirits === 1 ? "Spirito Favoloso" : "Spiriti Favolosi"}</b>${r.ach?.length ? `, con le imprese: ${r.ach.map(esc).join(", ")}` : ""}.</p>` : pub.aborted ? "" : `<p class="mu">Ricompense in arrivo…</p>`}
      <div class="actions"><a class="btn" href="#/collezione">${ICON.gift}Apri buste</a><a class="btn ghost" href="#/partite">Torna alle partite</a></div>
    </div>`;
  }

  function pendingBox() {
    const pd = pub.pending;
    if (!pd || pub.status !== "playing") return "";
    if (pd.kind === "reaction") {
      if (pd.for !== uid) return `<div class="panel wait">${esc(name(pd.for))} può giocare ${esc(byId[pd.card].name)}… <span class="clock" id="rclock"></span></div>`;
      const c = byId[pd.card];
      const targets = [...(favusUp() ? ["favus"] : []), ...pub.base.filter((u) => u !== uid && !pub.players[u].ko)];
      return `<div class="panel react">
        <h3>${ICON.reaction} Puoi giocare ${esc(c.name)}! <span class="clock" id="rclock"></span></h3>
        <p>${pd.trigger === "attack" ? `${esc(name(pd.from))} ti attacca con <b>${pd.amount}</b> danni. Con Voodoo puoi rimandare il colpo su un altro bersaglio.` : `${esc(name(pd.from))} ti infligge una Maledizione. Con Contrappasso ne pesca una anche lui.`}</p>
        <div class="actions">${pd.trigger === "attack" ? targets.map((t) => `<button class="btn small" data-react="${t}">Rimanda su ${esc(name(t))}</button>`).join("") : `<button class="btn small" data-react="yes">Gioca Contrappasso</button>`}
        <button class="btn small ghost" data-react="no">Non reagire</button></div></div>`;
    }
    if (pd.kind === "discard") {
      if (pd.for !== uid) return `<div class="panel wait">${esc(name(pd.for))} sceglie le carte da scartare…</div>`;
      return `<div class="panel react"><h3>Rientro dal KO: scarta ${pd.n} ${pd.n === 1 ? "carta" : "carte"}</h3>
        <div class="chips wrap" id="dsc">${hand.map((id, i) => `<button class="chip" data-dsc="${i}" aria-pressed="${discardPick.has(i)}">${esc(byId[id].name)}</button>`).join("")}</div>
        <div class="actions"><button class="btn small" id="dscok"${discardPick.size === pd.n ? "" : " disabled"}>Scarta</button></div></div>`;
    }
    return "";
  }

  function bossPanel() {
    if (favusUp()) {
      const f = pub.favus;
      return `<div class="panel boss"><img src="${byId["SB-001"].img}" alt="" width="72" height="72">
        <div class="pl-main"><div class="pl-top"><b>Favus</b><span class="mu">Boss · attacco ${f.atk}</span></div>
        <div class="bar boss-bar"><span style="width:${pct(f.ps, f.max)}%"></span></div>
        <span class="small">${f.ps}/${f.max} PS ${poisonPills(f.poisons)}</span>
        <span class="mu small">Lancia dello Spirito: ${f.l50 === 2 ? "50% usata" : "al 50%"} · ${f.l25 === 2 ? "25% usata" : "al 25%"}</span></div></div>`;
    }
    const g = pub.guardian ? pub.players[pub.guardian] : null;
    if (!g) return "";
    return `<div class="panel boss guard"><img src="${byId[g.champ].img}" alt="" width="72" height="72">
      <div class="pl-main"><div class="pl-top"><b>${ICON.crown} Guardiano: ${esc(g.name)}</b><span class="mu">${esc(byId[g.champ].name)}</span></div>
      <div class="sfrow">${Array.from({ length: pub.target }, (_, i) => `<span class="sfdot${i < (g.sf || 0) ? " on" : ""}"></span>`).join("")}
      <span class="small">${g.sf || 0}/${pub.target} Superfave per vincere</span></div></div></div>`;
  }

  const poisonPills = (list) => arr(list).map((x) => `<span class="pill poison${x.grave ? " grave" : ""}">Veleno ${x.val}${x.grave ? " grave" : ""}</span>`).join(" ");
  const chip = (id, own) => `<button class="mini ${byId[id].kind}" data-view="${id}" title="${esc(byId[id].text)}">${esc(byId[id].name)}</button>`;

  function playerRow(id) {
    const p = pub.players[id];
    const c = byId[p.champ];
    const turn = pub.status === "playing" && current() === id;
    return `<div class="pl${turn ? " turn" : ""}${p.ko ? " ko" : ""}${id === uid ? " me" : ""}">
      <button class="pl-img" data-view="${p.champ}" aria-label="Scheda di ${esc(c.name)}"><img src="${c.img}" alt="" width="60" height="60"></button>
      <div class="pl-main">
        <div class="pl-top"><b>${esc(p.name)}${id === pub.guardian ? ` ${ICON.crown}` : ""}</b><span class="mu">${esc(c.name)} · ${STAGES[p.stage]}</span>
          ${turn ? `<span class="pill ok">Turno</span>` : ""}${p.ko ? `<span class="pill bad">KO</span>` : ""}</div>
        <div class="bar"><span style="width:${pct(p.ps, p.max)}%"></span></div>
        <div class="pl-stats">
          <span>${p.ps}/${p.max} PS</span>
          <span title="Attacco base">${ICON.sword} ${atkOf(id)}</span>
          <span title="Fave">${ICON.fava} ${p.fave}</span>
          ${p.sf ? `<span title="Superfave">${ICON.superfava} ${p.sf}</span>` : ""}
          <span title="Carte in mano">${ICON.cards} ${p.hand || 0}</span>
          ${p.kos ? `<span class="mu">KO subiti ${p.kos}</span>` : ""}
          ${poisonPills(p.poisons)}
        </div>
        ${p.equip.length || p.area.length ? `<div class="pl-cards">${p.equip.map((x) => chip(x)).join("")}${p.area.map((x) => chip(x)).join("")}</div>` : ""}
      </div></div>`;
  }

  function actionsBar() {
    if (!myTurn()) return "";
    const p = me();
    return `<div class="panel actbar">
      <button class="btn" data-a="attack"${p.acted ? " disabled" : ""}>${ICON.sword} Attacca (${atkOf(uid)})</button>
      <button class="btn" data-a="ability"${p.acted ? " disabled" : ""}>Abilità</button>
      <button class="btn ghost" data-a="effect">Pannello effetti</button>
      ${p.stage === 0 ? `<button class="btn ghost" data-a="evolve">Evolvi</button>` : ""}
      <button class="btn ghost" data-a="end">Fine turno</button>
      ${p.acted ? `<p class="note full">Hai già attaccato o usato un'abilità in questo turno.</p>` : ""}
    </div>`;
  }

  // ── Fogli: attacco, abilità, carte, effetti ─────────
  function openSheet(html) {
    sheet.innerHTML = `<div class="sheet-in"><button class="iconbtn close" aria-label="Chiudi">${ICON.close}</button>${html}</div>`;
    sheet.querySelector(".close").onclick = () => sheet.close();
    if (!sheet.open) sheet.showModal();
    fitCards(sheet);
    return sheet.querySelector(".sheet-in");
  }

  function attackSheet() {
    const targets = [...(favusUp() ? ["favus"] : []), ...pub.base.filter((u) => u !== uid && !pub.players[u].ko)];
    let mod = 0;
    const el = openSheet(`<h3>Attacca</h3>
      <p class="mu">Attacco base ${atkOf(uid)}. Usa il modificatore per Equipaggiamenti, Benedizioni o Maledizioni che cambiano il danno.</p>
      <div class="stepper"><button class="iconbtn" data-m="-1" aria-label="Meno">−</button><span id="mod">0</span><button class="iconbtn" data-m="1" aria-label="Più">+</button><span class="mu">→ <b id="tot">${atkOf(uid)}</b> danni</span></div>
      <div class="actions">${targets.map((t) => `<button class="btn" data-t="${t}">${esc(name(t))}</button>`).join("")}</div>`);
    el.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => {
      mod = Math.max(-20, Math.min(20, mod + +b.dataset.m));
      el.querySelector("#mod").textContent = mod > 0 ? `+${mod}` : mod;
      el.querySelector("#tot").textContent = Math.max(0, atkOf(uid) + mod);
    }));
    el.querySelectorAll("[data-t]").forEach((b) => (b.onclick = async () => {
      if (await send({ type: "attack", target: b.dataset.t, mod })) sheet.close();
    }));
  }

  function abilitySheet() {
    const p = me(), c = byId[p.champ];
    const el = openSheet(`<h3>Abilità di ${esc(c.name)}</h3>
      <label class="check"><input type="checkbox" id="free"> Ignora il costo di 1 Fava (Determinazione o Concentrazione)</label>
      <div class="list">${c.abilities.map((ab, i) => {
        const F = [...ab.cost].filter((x) => x === "F").length, S = [...ab.cost].filter((x) => x === "S").length;
        return `<div class="item abl"><span class="item-main"><b>${esc(ab.name)}</b><span class="mu">${esc(ab.text)}</span>
          <span class="mu small">${ab.passive ? "Passiva: sempre attiva" : `Costo: ${F ? `${F} ${F === 1 ? "Fava" : "Fave"}` : ""}${F && S ? " e " : ""}${S ? `${S} ${S === 1 ? "Superfava" : "Superfave"}` : ""}${!F && !S ? "gratuita" : ""}`}</span></span>
          ${ab.passive ? "" : `<button class="btn small" data-ab="${i}">Usa</button>`}</div>`;
      }).join("")}</div>`);
    el.querySelectorAll("[data-ab]").forEach((b) => (b.onclick = async () => {
      const ab = c.abilities[+b.dataset.ab];
      if (await send({ type: "ability", index: +b.dataset.ab, free: el.querySelector("#free").checked })) effectSheet(`${ab.name}: ${ab.text}`);
    }));
  }

  function cardSheet(id, where, index) {
    const c = byId[id], p = me(), mine = myTurn();
    let extra = "";
    if (where === "hand" && mine) {
      if (c.kind === "magia") extra += `<button class="btn" data-do="play">Gioca</button>`;
      if (c.kind === "equip") extra += p.equip.length >= 2
        ? `<label class="field"><span>Sostituisci</span><select id="rep">${p.equip.map((x) => `<option value="${x}">${esc(byId[x].name)}</option>`).join("")}</select></label><button class="btn" data-do="equip">Equipaggia</button>`
        : `<button class="btn" data-do="equip">Equipaggia</button>`;
      extra += `<button class="btn ghost" data-do="discard">Scarta</button>`;
    }
    if (where === "shop" && mine) {
      extra += `<div class="stepper"><span class="mu">Prezzo</span><button class="iconbtn" data-m="-1" aria-label="Meno">−</button><b id="price">${c.price}</b><button class="iconbtn" data-m="1" aria-label="Più">+</button><span class="mu small">(Rapidità, Avidità, Sconto…)</span></div>`;
      if (hand.length >= 5) extra += `<label class="field"><span>Mano piena: scarta</span><select id="dis">${hand.map((x) => `<option value="${x}">${esc(byId[x].name)}</option>`).join("")}</select></label>`;
      extra += `<button class="btn" data-do="buy">Compra</button>`;
    }
    const el = openSheet(`<div class="sheet-card"><div class="fcwrap">${renderCard(c)}</div>
      <div class="info"><h3>${esc(c.name)}</h3><p class="mu">${KINDS[c.kind].label}${c.reaction ? " · Reazione: si gioca da sola quando serve" : ""}</p>
      <div class="actions stack">${extra || `<p class="mu">${where === "shop" ? "Puoi comprare nel tuo turno." : ""}</p>`}</div></div></div>`);
    let pm = 0;
    el.querySelectorAll("[data-m]").forEach((b) => (b.onclick = () => {
      pm = Math.max(-5, Math.min(5, pm + +b.dataset.m));
      el.querySelector("#price").textContent = Math.max(0, c.price + pm);
    }));
    el.querySelectorAll("[data-do]").forEach((b) => (b.onclick = async () => {
      const d = b.dataset.do;
      let ok = false;
      if (d === "play") { ok = await send({ type: "play", card: id }); if (ok) return effectSheet(`${c.name}: ${c.text}`); }
      if (d === "equip") ok = await send({ type: "equip", card: id, replace: el.querySelector("#rep")?.value });
      if (d === "discard") ok = await send({ type: "discard", card: id });
      if (d === "buy") ok = await send({ type: "buy", slot: index, priceMod: pm, discard: el.querySelector("#dis")?.value });
      if (ok) sheet.close();
    }));
  }

  function effectSheet(hint) {
    let op = "damage";
    const el = openSheet(`<h3>Pannello effetti</h3>
      ${hint ? `<p class="hint">${esc(hint)}</p>` : `<p class="mu">Applica l'effetto della carta o dell'abilità che hai usato. Tutto finisce nel registro.</p>`}
      <div class="chips wrap" id="ops">${EFFECTS.map(([k, l]) => `<button class="chip" data-op="${k}" aria-pressed="${k === op}">${l}</button>`).join("")}</div>
      <form id="ef" class="stack"></form>`);
    const fields = () => {
      const cfg = EFFECTS.find((x) => x[0] === op)[2];
      const all = [...(favusUp() ? ["favus"] : []), ...pub.base];
      const playersOnly = pub.base;
      const pickList = (key, multi) => {
        const list = cfg[key] === "players" ? playersOnly : all;
        return `<div class="field"><span>${multi ? "Bersagli" : "Bersaglio"}</span><div class="chips wrap" data-pick="${multi ? "multi" : "one"}">${list.map((t) =>
          `<button type="button" class="chip" data-tg="${t}" aria-pressed="false">${esc(name(t))}${t === uid ? " (tu)" : ""}</button>`).join("")}</div></div>`;
      };
      const areaOpts = pub.base.flatMap((u) => pub.players[u].area.map((cid) => `<option value="${u}|${cid}">${esc(byId[cid].name)} — ${esc(name(u))}</option>`)).join("");
      return [
        cfg.targets ? pickList("targets", true) : "",
        cfg.target ? pickList("target", false) : "",
        cfg.from ? `<label class="field"><span>Da chi</span><select name="from">${pub.base.filter((u) => u !== uid).map((u) => `<option value="${u}">${esc(name(u))}</option>`).join("")}</select></label>` : "",
        cfg.amount ? `<label class="field"><span>Quantità</span><input name="amount" type="number" min="1" max="99" value="1" inputmode="numeric"></label>` : "",
        cfg.delta ? `<label class="field"><span>Variazione (negativa per togliere)</span><input name="delta" type="number" min="-10" max="10" value="1" inputmode="numeric"></label>` : "",
        cfg.n ? `<label class="field"><span>Quanti</span><input name="n" type="number" min="1" max="${op === "roll" ? 3 : 5}" value="1" inputmode="numeric"></label>` : "",
        cfg.grave ? `<label class="check"><input type="checkbox" name="grave"> Veleno grave (−1 ai danni inflitti)</label>` : "",
        cfg.areaCard ? (areaOpts ? `<label class="field"><span>Carta</span><select name="area">${areaOpts}</select></label>` : `<p class="mu">Nessuna carta nelle Aree Magiche.</p>`) : "",
        cfg.to ? `<label class="field"><span>A chi</span><select name="to">${pub.base.map((u) => `<option value="${u}">${esc(name(u))}</option>`).join("")}</select></label>` : "",
        cfg.text ? `<label class="field"><span>Testo</span><input name="text" maxlength="140"></label>` : "",
        `<button class="btn" type="submit">Applica</button>`,
      ].join("");
    };
    const form = el.querySelector("#ef");
    const build = () => {
      form.innerHTML = fields();
      form.querySelectorAll("[data-pick]").forEach((box) => box.addEventListener("click", (e) => {
        const b = e.target.closest("[data-tg]"); if (!b) return;
        if (box.dataset.pick === "one") box.querySelectorAll("[data-tg]").forEach((x) => x.setAttribute("aria-pressed", "false"));
        b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
      }));
    };
    el.querySelector("#ops").onclick = (e) => {
      const b = e.target.closest("[data-op]"); if (!b) return;
      op = b.dataset.op;
      el.querySelectorAll("[data-op]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      build();
    };
    form.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const picked = [...form.querySelectorAll("[data-tg][aria-pressed=true]")].map((b) => b.dataset.tg);
      const a = { type: "effect", op };
      const cfg = EFFECTS.find((x) => x[0] === op)[2];
      if (cfg.targets) a.targets = picked;
      if (cfg.target) a.target = picked[0];
      if (cfg.from) a.from = fd.get("from");
      if (cfg.amount) a.amount = +fd.get("amount");
      if (cfg.delta) a.delta = +fd.get("delta");
      if (cfg.n) a.n = +fd.get("n");
      if (cfg.grave) a.grave = fd.get("grave") === "on";
      if (cfg.text) a.text = fd.get("text");
      if (cfg.areaCard) { const [owner, cid] = String(fd.get("area") || "|").split("|"); a.card = cid; if (op === "removeArea") a.target = owner; else a.from = owner; }
      if (cfg.to) a.to = fd.get("to");
      if ((cfg.targets || cfg.target) && !picked.length) return toast("Scegli almeno un bersaglio.", true);
      await send(a, "Effetto applicato");
    };
    build();
  }

  // ── Clic sul tavolo ──────────────────────────────────
  const discardPick = new Set();
  root.onclick = async (e) => {
    const t = e.target.closest("button, a");
    if (!t || !pub) return;
    const d = t.dataset;
    if (d.view) return openDetail(document.querySelector("#detail"), d.view, () => document.querySelector("#detail").close());
    if (d.hand !== undefined) return cardSheet(hand[+d.hand], "hand", +d.hand);
    if (d.shop !== undefined) return cardSheet(pub.shop[+d.shop], "shop", +d.shop);
    if (d.a === "attack") return attackSheet();
    if (d.a === "ability") return abilitySheet();
    if (d.a === "effect") return effectSheet();
    if (d.a === "evolve") return send({ type: "evolve" });
    if (d.a === "end") return send({ type: "endTurn" });
    if (d.react) {
      if (d.react === "no") return send({ type: "pass" });
      return send(d.react === "yes" ? { type: "react" } : { type: "react", target: d.react });
    }
    if (d.dsc !== undefined) {
      const i = +d.dsc;
      discardPick.has(i) ? discardPick.delete(i) : discardPick.add(i);
      t.setAttribute("aria-pressed", String(discardPick.has(i)));
      const btn = root.querySelector("#dscok");
      if (btn) btn.disabled = discardPick.size !== pub.pending.n;
      return;
    }
    if (t.id === "dscok") {
      const cards = [...discardPick].map((i) => hand[i]);
      if (await send({ type: "discardKo", cards })) discardPick.clear();
      return;
    }
    if (d.host === "skip") return send({ type: "skip" });
    if (d.host === "abort") {
      if (!t.dataset.armed) { t.dataset.armed = "1"; t.textContent = "Tocca ancora per annullare"; return; }
      return send({ type: "abort" });
    }
  };

  // ── Orologio e tempi scaduti ─────────────────────────
  // Quando un tempo scade, l'app chiede all'arbitro di andare avanti (lui verifica che sia davvero scaduto).
  function tick() {
    if (!pub || pub.status !== "playing") return;
    const now = Date.now();
    const pd = pub.pending;
    const deadline = pd?.kind === "reaction" ? pd.deadline : pub.deadline;
    const left = deadline - now;
    const tc = root.querySelector("#clock");
    if (tc) tc.textContent = mmss(pub.deadline - now);
    const rc = root.querySelector("#rclock");
    if (rc && pd?.kind === "reaction") rc.textContent = mmss(pd.deadline - now);
    if (left < -1500) {
      const key = `${pd?.kind || "turn"}-${deadline}`;
      if (!tries[key] || now - tries[key] > 6000) {
        tries[key] = now;
        fb.call("act", { gid, action: { type: "timeout" } }).catch(() => {});
      }
    }
  }

  const offPub = fb.watch(`games/${gid}/pub`, (v) => { pub = v ? norm(v) : null; draw(); });
  const offHand = fb.watch(`games/${gid}/hands/${uid}`, (h) => { hand = arr(h); if (pub) draw(); });
  const timer = setInterval(tick, 1000);
  return () => { offPub(); offHand(); clearInterval(timer); if (sheet.open) sheet.close(); };
}
