// Classifica e Collezione, sincronizzate con Firebase.
import { fb } from "../firebase.js";
import { session } from "../session.js";
import { RARITY, LINES, byId } from "../data/cards.js";
import { renderCard, fitCards, esc } from "../ui/card.js";
import { attempt, toast, fmtNum } from "../ui/dom.js";
import { ICON } from "../ui/icons.js";
import { oldCollections, markImported } from "./migrate.js";
import { POOL, FRAG, addCard, normalize, needsNormalize, unlockedLines, owns, craftCost } from "../progress.js";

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
// Busta: 3 Campioni, 20% di Rara per carta. I doppioni diventano Frammenti (Regole 1.1 › Progressione e premi).
// Nella 0.5.0 l'estrazione passerà sul server.
export const PACK = { cost: 1, size: 3, rare: 0.2 };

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
    <p class="lead">Completa una linea per usare quel Campione in partita. Con uno Spirito Favoloso apri una busta da ${PACK.size} Campioni; i doppioni diventano Frammenti, con cui costruisci le carte che ti mancano.</p>
    <div id="migrate"></div><div id="top"></div><div id="reveal"></div>
    <div class="row between"><h3 class="sect" id="who"></h3>
      <label class="field inline"><span>Collezione di</span><select id="pick"></select></label></div>
    <div id="lines"></div>`;

  let lastD = null;
  let normalizing = false;
  const draw = (d) => {
    lastD = d;
    const users = approvedUsers(d.users);
    const st = (d.stats || {})[uid] || { spirits: 0 };
    const mineCol = (d.collections || {})[uid] || {};
    const spent = mineCol.spent || 0;
    const avail = Math.max(0, (st.spirits || 0) - spent);
    const frags = mineCol.fragments || 0;
    const pendingOld = !mineCol.opened && oldCollections().length > 0;
    const mine = viewing === uid;
    const col = (d.collections || {})[viewing] || {};
    const count = POOL.filter((c) => owns(col, c.id)).length;
    const unlocked = unlockedLines(col);

    // Le copie in più delle versioni precedenti diventano Frammenti, una volta sola.
    if (needsNormalize(mineCol) && !normalizing) {
      normalizing = true;
      fb.tx(`collections/${uid}`, (cur) => { if (!cur || !normalize(cur)) return; return cur; })
        .catch((e) => console.error(e)).finally(() => (normalizing = false));
    }

    root.querySelector("#top").innerHTML = `
      <div class="panel spirits">
        <div class="stat-pair">
          <div><span class="big-num">${avail}</span><span class="mu">Spiriti disponibili</span></div>
          <div><span class="big-num frag">${frags}</span><span class="mu">Frammenti</span></div>
        </div>
        <button class="btn" id="open"${avail < PACK.cost || pendingOld ? " disabled" : ""}>${ICON.gift}Apri busta</button>
        <span class="mu small full">Spiriti guadagnati ${fmtNum(st.spirits)} · spesi ${spent} · buste aperte ${mineCol.opened || 0} · costruire costa ${FRAG.cost.C} Frammenti per una Comune, ${FRAG.cost.R} per una Rara</span>
      </div>${pendingOld ? `<p class="note">Prima di aprire buste, importa la vecchia collezione o scegli "Non serve".</p>` : ""}`;

    root.querySelector("#who").innerHTML = `${mine ? "La mia collezione" : `Collezione di ${esc(d.users?.[viewing]?.name || "—")}`} <span class="mu">${count}/${POOL.length}</span>`;
    const sel = root.querySelector("#pick");
    sel.innerHTML = users.map(([id, u]) => `<option value="${id}"${id === viewing ? " selected" : ""}>${esc(u.name)}${id === uid ? " (tu)" : ""}</option>`).join("");
    sel.onchange = () => { viewing = sel.value; lastPack = []; draw(lastD); };

    root.querySelector("#lines").innerHTML = Object.entries(LINES).map(([lid, L]) => {
      const done = unlocked.includes(lid);
      const got = L.cards.filter((id) => owns(col, id)).length;
      return `<section class="line-block${done ? " done" : ""}">
        <h4 class="line-head"><span>${esc(L.name)}</span>
          <span class="pill${done ? " ok" : ""}">${done ? "Giocabile" : `${got}/${L.cards.length}`}</span>
          ${col.starter === lid ? `<span class="pill">Partenza</span>` : ""}</h4>
        <div class="grid">${L.cards.map((id) => {
          const c = byId[id];
          const have = owns(col, id);
          const cost = craftCost(id);
          return `<div class="coll-cell">
            <button class="cardbtn coll${have ? "" : " missing"}" data-id="${id}" aria-label="${esc(c.name)}${have ? "" : ", non posseduta"}">${renderCard(c)}</button>
            ${mine && !have ? `<button class="btn small craft" data-craft="${id}"${frags < cost ? " disabled" : ""}>Costruisci · ${cost} Frammenti</button>` : ""}
          </div>`;
        }).join("")}</div></section>`;
    }).join("");
    root.querySelector("#lines").onclick = (e) => {
      const cr = e.target.closest("[data-craft]");
      if (cr) return craft(cr.dataset.craft);
      const b = e.target.closest("[data-id]");
      if (b) location.hash = `#/carta/${b.dataset.id}`;
    };
    drawReveal(root);
    drawMigrate(root, uid, mineCol, st, () => draw(lastD));
    fitCards(root);

    root.querySelector("#open").onclick = async () => {
      let drawn = [];
      const res = await attempt(() => fb.tx(`collections/${uid}`, (cur) => {
        cur = cur || {};
        if ((cur.spent || 0) + PACK.cost > (st.spirits || 0)) return; // annulla: niente Spiriti
        drawn = drawPack().map((id) => [id, addCard(cur, id)]);
        cur.spent = (cur.spent || 0) + PACK.cost;
        cur.opened = (cur.opened || 0) + 1;
        return cur;
      }));
      if (res && res.committed) { lastPack = drawn; viewing = uid; draw(lastD); }
      else if (res) toast("Non hai Spiriti a sufficienza.", true);
    };
  };

  async function craft(id) {
    const cost = craftCost(id);
    const res = await attempt(() => fb.tx(`collections/${uid}`, (cur) => {
      cur = cur || {};
      if (owns(cur, id) || (cur.fragments || 0) < cost) return;
      cur.fragments -= cost;
      cur.own = { ...(cur.own || {}), [id]: 1 };
      return cur;
    }));
    if (res && res.committed) {
      const c = byId[id];
      const nowLine = unlockedLines(res.val).includes(c.line);
      toast(nowLine ? `${c.name} costruita: linea completa, ora puoi usarla in partita!` : `${c.name} costruita`);
    } else if (res) toast("Frammenti insufficienti.", true);
  }

  return watchAll(["users", "stats", "collections"], draw);
}

// Propone di portare in Firebase la collezione della vecchia app trovata su questo telefono.
// Le carte già possedute (per esempio quelle del Campione di partenza) diventano Frammenti.
function drawMigrate(root, uid, mineCol, st, redraw) {
  const el = root.querySelector("#migrate");
  const found = !mineCol.opened ? oldCollections() : [];
  if (!found.length) { el.innerHTML = ""; return; }
  el.innerHTML = `<div class="panel">
    <h3>${ICON.gift} Collezione della vecchia app</h3>
    <p class="mu">Su questo telefono c'è una collezione salvata dalla versione precedente. Scegli la tua per portarla nel nuovo FAVE: le carte che hai già diventano Frammenti.</p>
    <div class="actions">${found.map((f, i) => `<button class="btn small" data-imp="${i}">Importa quella di ${esc(f.name)} (${f.cards} carte)</button>`).join("")}
    <button class="btn small ghost" id="skipimp">Non serve</button></div></div>`;
  el.querySelector("#skipimp").onclick = () => { markImported(); redraw(); };
  el.querySelectorAll("[data-imp]").forEach((b) => (b.onclick = async () => {
    const f = found[+b.dataset.imp];
    const res = await attempt(() => fb.tx(`collections/${uid}`, (cur) => {
      cur = cur || {};
      if (cur.opened) return; // ha già aperto buste nel nuovo FAVE: non mescolo
      for (const [id, n] of Object.entries(f.own)) for (let i = 0; i < n; i++) addCard(cur, id);
      cur.spent = Math.max(cur.spent || 0, Math.min(f.spent, st.spirits || 0));
      cur.opened = f.opened || 0;
      return cur;
    }));
    if (res && res.committed) { markImported(); toast("Collezione importata"); redraw(); }
    else if (res) toast("Hai già aperto buste nel nuovo FAVE: import annullato.", true);
  }));
}

function drawReveal(root) {
  const el = root.querySelector("#reveal");
  if (!lastPack.length) { el.innerHTML = ""; return; }
  el.innerHTML = `<h3 class="sect">Hai trovato</h3><div class="grid reveal">${lastPack.map(([id, got], i) => {
    const c = byId[id];
    const isNew = got === "new";
    return `<div class="rv" style="animation-delay:${i * 0.3}s">${renderCard(c)}
      <span class="rv-tag${isNew ? " new" : ""}">${isNew ? "Nuova!" : `Doppione: +${got} ${got === 1 ? "Frammento" : "Frammenti"}`} · ${RARITY[c.rarity].label}</span></div>`;
  }).join("")}</div>`;
  fitCards(el);
}
