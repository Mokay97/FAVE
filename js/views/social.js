// Classifica e Collezione, sincronizzate con Firebase.
import { fb } from "../firebase.js";
import { session } from "../session.js";
import { CARDS, RARITY } from "../data/cards.js";
import { renderCard, fitCards, esc } from "../ui/card.js";
import { attempt, toast, fmtNum } from "../ui/dom.js";
import { ICON } from "../ui/icons.js";
import { oldCollections, markImported } from "./migrate.js";

// Unisce più ascolti in un'unica funzione di pulizia.
function watchAll(paths, draw) {
  const data = {};
  const offs = paths.map((p) => fb.watch(p, (v) => { data[p] = v; if (paths.every((x) => x in data)) draw(data); }));
  return () => offs.forEach((off) => off());
}

const approvedUsers = (users) =>
  Object.entries(users || {}).filter(([, u]) => u.status === "ok");

// ── Classifica ────────────────────────────────────────────
export function renderRanking(root) {
  root.innerHTML = `
    <h2 class="title">Classifica</h2>
    <p class="lead">Vittorie, partite giocate e Spiriti Favolosi guadagnati. Si aggiorna da sola.</p>
    <div class="tbl panel flush"><table><thead><tr><th>#</th><th>Giocatore</th><th class="num">Vittorie</th><th class="num">Partite</th><th class="num">Spiriti</th></tr></thead>
    <tbody id="rows"><tr><td colspan="5" class="mu">Caricamento…</td></tr></tbody></table></div>`;
  return watchAll(["users", "stats"], (d) => {
    const st = d.stats || {};
    const rows = approvedUsers(d.users).map(([id, u]) => ({ id, name: u.name, ...{ wins: 0, games: 0, spirits: 0 }, ...st[id] }))
      .sort((a, b) => b.wins - a.wins || a.games - b.games || a.name.localeCompare(b.name));
    root.querySelector("#rows").innerHTML = rows.length ? rows.map((r, i) => `
      <tr${r.id === session.user.uid ? ' class="me"' : ""}><td>${i + 1}</td><td>${esc(r.name)}</td>
      <td class="num">${fmtNum(r.wins)}</td><td class="num">${fmtNum(r.games)}</td><td class="num">${fmtNum(r.spirits)}</td></tr>`).join("")
      : `<tr><td colspan="5" class="mu">Ancora nessun giocatore approvato.</td></tr>`;
  });
}

// ── Collezione ────────────────────────────────────────────
export const PACK = { cost: 1, size: 3, rare: 0.2 };
export const POOL = CARDS.filter((c) => c.kind === "campione" && !c.boss);

function drawPack() {
  return Array.from({ length: PACK.size }, () => {
    const rare = Math.random() < PACK.rare;
    let q = POOL.filter((c) => (c.rarity !== "C") === rare);
    if (!q.length) q = POOL;
    return q[Math.floor(Math.random() * q.length)].id;
  });
}

let viewing = null; // di chi sto guardando la collezione
let lastPack = [];

export function renderCollection(root) {
  const uid = session.user.uid;
  viewing = viewing || uid;
  root.innerHTML = `
    <h2 class="title">Collezione</h2>
    <p class="lead">Ogni vittoria vale uno Spirito Favoloso. Con uno Spirito apri una busta da ${PACK.size} Campioni, con il ${PACK.rare * 100}% di probabilità di Rara per carta.</p>
    <div id="migrate"></div><div id="top"></div><div id="reveal"></div>
    <div class="row between"><h3 class="sect" id="who"></h3>
      <label class="field inline"><span>Collezione di</span><select id="pick"></select></label></div>
    <div id="grid" class="grid"></div>`;

  let lastD = null;
  const draw = (d) => {
    lastD = d;
    const users = approvedUsers(d.users);
    const st = (d.stats || {})[uid] || { spirits: 0 };
    const mineCol = (d.collections || {})[uid] || {};
    const spent = mineCol.spent || 0;
    const avail = Math.max(0, (st.spirits || 0) - spent);
    const pendingOld = !Object.keys(mineCol.own || {}).length && oldCollections().length > 0;
    const own = ((d.collections || {})[viewing] || {}).own || {};
    const count = POOL.filter((c) => own[c.id]).length;
    const whoName = viewing === uid ? "La mia collezione" : `Collezione di ${esc(d.users?.[viewing]?.name || "—")}`;

    root.querySelector("#top").innerHTML = `
      <div class="panel spirits">
        <div><span class="big-num">${avail}</span><span class="mu">Spiriti disponibili</span>
        <span class="mu small">Guadagnati ${fmtNum(st.spirits)} · spesi ${spent} · buste aperte ${mineCol.opened || 0}</span></div>
        <button class="btn" id="open"${avail < PACK.cost || pendingOld ? " disabled" : ""}>${ICON.gift}Apri busta</button>
      </div>${pendingOld ? `<p class="note">Prima di aprire buste, importa la vecchia collezione o scegli "Non serve".</p>` : ""}`;
    root.querySelector("#who").textContent = "";
    root.querySelector("#who").insertAdjacentHTML("beforeend", `${whoName} <span class="mu">${count}/${POOL.length}</span>`);
    const sel = root.querySelector("#pick");
    sel.innerHTML = users.map(([id, u]) => `<option value="${id}"${id === viewing ? " selected" : ""}>${esc(u.name)}${id === uid ? " (tu)" : ""}</option>`).join("");
    sel.onchange = () => { viewing = sel.value; lastPack = []; draw(lastD); };

    root.querySelector("#grid").innerHTML = POOL.map((c) => `
      <button class="cardbtn coll${own[c.id] ? "" : " missing"}" data-id="${c.id}" aria-label="${esc(c.name)}${own[c.id] ? `, ${own[c.id]} copie` : ", non posseduta"}">
        ${renderCard(c)}${own[c.id] ? `<span class="badge">×${own[c.id]}</span>` : ""}</button>`).join("");
    root.querySelector("#grid").onclick = (e) => {
      const b = e.target.closest("[data-id]");
      if (b) location.hash = `#/carta/${b.dataset.id}`;
    };
    drawReveal(root);
    drawMigrate(root, uid, mineCol, st, () => draw(lastD));
    fitCards(root);

    root.querySelector("#open").onclick = async () => {
      let drawn = [];
      const res = await attempt(() => fb.tx(`collections/${uid}`, (cur) => {
        cur = cur || { spent: 0, opened: 0, own: {} };
        if ((cur.spent || 0) + PACK.cost > (st.spirits || 0)) return; // annulla: niente Spiriti
        drawn = drawPack();
        const before = { ...(cur.own || {}) };
        cur.own = { ...(cur.own || {}) };
        drawn = drawn.map((id) => { const isNew = !cur.own[id] && !before[id]; cur.own[id] = (cur.own[id] || 0) + 1; return [id, isNew]; });
        cur.spent = (cur.spent || 0) + PACK.cost;
        cur.opened = (cur.opened || 0) + 1;
        return cur;
      }));
      if (res && res.committed) { lastPack = drawn; viewing = uid; draw(lastD); }
      else if (res) toast("Non hai Spiriti a sufficienza.", true);
    };
  };
  return watchAll(["users", "stats", "collections"], draw);
}

// Propone di portare in Firebase la collezione della vecchia app trovata su questo telefono.
function drawMigrate(root, uid, mineCol, st, draw) {
  const el = root.querySelector("#migrate");
  const remoteEmpty = !Object.keys(mineCol.own || {}).length;
  const found = remoteEmpty ? oldCollections() : [];
  if (!found.length) { el.innerHTML = ""; return; }
  el.innerHTML = `<div class="panel">
    <h3>${ICON.gift} Collezione della vecchia app</h3>
    <p class="mu">Su questo telefono c'è una collezione salvata dalla versione precedente. Scegli la tua per portarla nel nuovo FAVE.</p>
    <div class="actions">${found.map((f, i) => `<button class="btn small" data-imp="${i}">Importa quella di ${esc(f.name)} (${f.cards} carte)</button>`).join("")}
    <button class="btn small ghost" id="skipimp">Non serve</button></div></div>`;
  el.querySelector("#skipimp").onclick = () => { markImported(); draw(); };
  el.querySelectorAll("[data-imp]").forEach((b) => (b.onclick = async () => {
    const f = found[+b.dataset.imp];
    const res = await attempt(() => fb.tx(`collections/${uid}`, (cur) => {
      if (cur && Object.keys(cur.own || {}).length) return; // c'è già una collezione: non sovrascrivo
      return { spent: Math.min(f.spent, st.spirits || 0), opened: f.opened, own: f.own };
    }));
    if (res && res.committed) { markImported(); toast("Collezione importata"); draw(); }
    else if (res) toast("Hai già una collezione: import annullato.", true);
  }));
}

function drawReveal(root) {
  const el = root.querySelector("#reveal");
  if (!lastPack.length) { el.innerHTML = ""; return; }
  el.innerHTML = `<h3 class="sect">Hai trovato</h3><div class="grid reveal">${lastPack.map(([id, isNew], i) => {
    const c = POOL.find((x) => x.id === id);
    return `<div class="rv" style="animation-delay:${i * 0.3}s">${renderCard(c)}
      <span class="rv-tag${isNew ? " new" : ""}">${isNew ? "Nuova!" : "Doppione"} · ${RARITY[c.rarity].label}</span></div>`;
  }).join("")}</div>`;
  fitCards(el);
}
