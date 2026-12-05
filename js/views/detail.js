// Scheda di dettaglio di una carta, in una finestra sopra l'Album.
import { byId, LINES, KINDS, RARITY, STAGES, SET } from "../data/cards.js";
import { renderCard, fitCards, esc } from "../ui/card.js";
import { ICON } from "../ui/icons.js";
import { fb } from "../firebase.js";
import { session } from "../session.js";
import { attempt } from "../ui/dom.js";

function facts(c) {
  const rows = [["Codice", `${c.id} · ${SET.name} ${SET.version}`]];
  if (c.kind === "campione") {
    rows.push(["Tipo", c.boss ? "Boss della Fase 1" : `Campione ${c.role}`]);
    if (!c.boss) rows.push(["Stadio", STAGES[c.stage]]);
    rows.push(["Attacco", c.atk], ["Punti Salute", c.ps]);
    if (!c.boss) rows.push(["Rarità", RARITY[c.rarity].label]);
  } else if (c.price) {
    rows.push(["Tipo", KINDS[c.kind].label + (c.reaction ? " · Reazione" : "")],
      ["Prezzo", `${c.price} ${c.price === 1 ? "Fava" : "Fave"}`],
      ["Rarità", RARITY[c.rarity].label], ["Copie nel mazzo Shop", RARITY[c.rarity].copies]);
  } else {
    rows.push(["Tipo", `${KINDS[c.kind].label} ${c.tier.toLowerCase()}`],
      ["Mazzo", `${KINDS[c.kind].plural}, mescolato con Minori e Maggiori`]);
  }
  return `<dl class="facts">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>`;
}

function lineup(c) {
  if (!c.line) return "";
  const L = LINES[c.line];
  const steps = L.cards.map((id) => {
    const x = byId[id];
    return `<button data-go="${id}"${id === c.id ? ' aria-current="true"' : ""}>${esc(x.name)}</button>`;
  }).join(ICON.arrow);
  return `<p class="sub" style="margin:0">${L.name}</p><div class="lineup">${steps}</div>`;
}

const notes = {
  campione: "Le condizioni evolutive sono segrete: si scoprono giocando.",
  equip: "Si compra nello Shop. Massimo 2 Equipaggiamenti equipaggiati.",
  magia: "Si compra nello Shop; giocarla dalla mano è gratis. Dopo l'uso si scarta.",
  benedizione: "Non si compra: si pesca dal mazzo Benedizioni e occupa uno slot dell'Area Magica.",
  maledizione: "Non si compra: si pesca dal mazzo Maledizioni e occupa uno slot dell'Area Magica.",
};

// Descrizione (visibile a tutti) e criteri evolutivi (segreti, solo amministratori), da Firebase.
async function loadBacks(el, c) {
  const desc = (await fb.read(`backs/${c.id}`).catch(() => null)) || "";
  if (!el.isConnected) return;
  if (!session.admin) {
    el.innerHTML = desc ? `<h4 class="minihead">Descrizione</h4><p class="desc">${esc(desc)}</p>` : "";
    return;
  }
  const evo = c.kind === "campione" && !c.boss;
  const secret = evo ? (await fb.read(`secrets/${c.id}`).catch(() => null)) || "" : "";
  if (!el.isConnected) return;
  el.innerHTML = `
    <form class="stack backs-edit">
      <label class="field"><span>Descrizione (la vedono tutti)</span>
        <textarea id="bd" rows="3" maxlength="1000">${esc(desc)}</textarea></label>
      ${evo ? `<label class="field"><span>Criteri evolutivi (segreti: solo amministratori)</span>
        <textarea id="bs" rows="3" maxlength="1000">${esc(secret)}</textarea></label>` : ""}
      <button class="btn small" type="submit">Salva testi</button>
    </form>`;
  el.querySelector("form").onsubmit = (e) => {
    e.preventDefault();
    const upd = { [`backs/${c.id}`]: el.querySelector("#bd").value.trim() || null };
    if (evo) upd[`secrets/${c.id}`] = el.querySelector("#bs").value.trim() || null;
    attempt(() => fb.patch("", upd), "Testi salvati");
  };
}

export function openDetail(dialog, id, onClose) {
  const c = byId[id];
  if (!c) return false;
  dialog.innerHTML = `
    <div class="detail-in">
      <button class="iconbtn close" aria-label="Chiudi">${ICON.close}</button>
      <div class="fcwrap">${renderCard(c)}</div>
      <div class="info">
        <h3>${esc(c.name)}</h3>
        <p class="sub">${c.kind === "campione" ? (c.boss ? "Boss" : "Campione") : KINDS[c.kind].label}</p>
        ${facts(c)}
        ${lineup(c)}
        <div id="backs"></div>
        <p class="note">${c.boss ? "Favus è controllato dal gioco: non si sceglie come Campione." : notes[c.kind]}</p>
      </div>
    </div>`;
  loadBacks(dialog.querySelector("#backs"), c);
  dialog.querySelector(".close").onclick = () => onClose();
  dialog.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => (location.hash = `#/carta/${b.dataset.go}`)));
  dialog.onclick = (e) => { if (e.target === dialog) onClose(); };
  dialog.oncancel = (e) => { e.preventDefault(); onClose(); };
  if (!dialog.open) dialog.showModal();
  fitCards(dialog);
  dialog.querySelector(".close").focus();
  return true;
}
