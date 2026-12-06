// "Altro": profilo, regole, novità e pannello dell'amministratore.
import { fb } from "../firebase.js";
import { session } from "../session.js";
import { esc } from "../ui/card.js";
import { attempt, toast } from "../ui/dom.js";
import { ICON } from "../ui/icons.js";
import { versionLabel } from "../version.js";

export function renderMore(root) {
  root.innerHTML = `
    <h2 class="title">Altro</h2>
    <form class="panel stack" id="prof">
      <h3>${ICON.user} Il tuo profilo</h3>
      <label class="field"><span>Nome al tavolo</span>
        <input id="name" minlength="2" maxlength="20" required value="${esc(session.profile?.name || "")}"></label>
      <p class="mu small">Account Google: ${esc(session.user.email)}</p>
      <div class="actions"><button class="btn" type="submit">Salva nome</button>
      <button class="btn ghost" type="button" id="out">Esci</button></div>
    </form>
    <nav class="list">
      <a class="item" href="#/regole">${ICON.book}<span class="item-main"><b>Regole</b><span class="mu">Il regolamento 1.0</span></span>${ICON.arrow}</a>
      <a class="item" href="#/novita">${ICON.spark}<span class="item-main"><b>Novità</b><span class="mu">Il registro delle versioni</span></span>${ICON.arrow}</a>
      ${session.admin ? `<a class="item" href="#/admin">${ICON.shield}<span class="item-main"><b>Amministrazione</b><span class="mu">Approvazioni, classifica, Spiriti</span></span>${ICON.arrow}</a>` : ""}
    </nav>
    <p class="versions">${esc(versionLabel())}</p>`;
  root.querySelector("#prof").onsubmit = (e) => {
    e.preventDefault();
    const name = root.querySelector("#name").value.trim();
    if (name.length < 2) return toast("Il nome deve avere almeno 2 lettere.", true);
    attempt(() => fb.write(`users/${session.user.uid}/name`, name), "Nome salvato");
  };
  root.querySelector("#out").onclick = () => fb.signOut();
}

export function renderAdmin(root) {
  if (!session.admin) {
    root.innerHTML = `<p class="empty">Questa sezione è riservata agli amministratori.</p>`;
    return;
  }
  root.innerHTML = `
    <a class="back" href="#/altro">${ICON.arrow}Altro</a>
    <h2 class="title">Amministrazione</h2>
    <h3 class="sect">In attesa di approvazione</h3>
    <div id="pending" class="list"></div>
    <h3 class="sect">Giocatori</h3>
    <p class="mu small">Fino al tavolo della 0.5.0, vittorie, partite e Spiriti si registrano qui a mano. Ogni vittoria vale uno Spirito.</p>
    <div class="tbl panel flush"><table><thead><tr><th>Giocatore</th><th class="num">Vittorie</th><th class="num">Partite</th><th class="num">Spiriti</th><th></th></tr></thead>
    <tbody id="users"></tbody></table></div>
    <p class="note">Per nominare un altro amministratore: console Firebase › Realtime Database › Dati, nodo <code>admins</code>, aggiungi il suo codice utente con valore <code>true</code>.</p>`;

  const data = {};
  const draw = () => {
    if (!("users" in data && "stats" in data)) return;
    const all = Object.entries(data.users || {});
    const pend = all.filter(([, u]) => u.status !== "ok");
    root.querySelector("#pending").innerHTML = pend.length ? pend.map(([id, u]) => `
      <div class="item"><span class="item-main"><b>${esc(u.name)}</b><span class="mu">${u.createdAt ? "Richiesta del " + new Date(u.createdAt).toLocaleDateString("it-IT") : "Data di richiesta sconosciuta"}</span></span>
      <button class="btn small" data-ok="${id}">Approva</button><button class="btn small ghost" data-no="${id}">Rifiuta</button></div>`).join("")
      : `<p class="empty">Nessuna richiesta.</p>`;
    root.querySelector("#users").innerHTML = all.filter(([, u]) => u.status === "ok")
      .sort((a, b) => a[1].name.localeCompare(b[1].name)).map(([id, u]) => {
        const s = { wins: 0, games: 0, spirits: 0, ...(data.stats || {})[id] };
        const n = (f) => `<td class="num"><input type="number" min="0" inputmode="numeric" data-f="${f}" value="${s[f]}" aria-label="${f} di ${esc(u.name)}"></td>`;
        return `<tr data-u="${id}"><td>${esc(u.name)}</td>${n("wins")}${n("games")}${n("spirits")}
          <td><button class="btn small" data-save="${id}">Salva</button></td></tr>`;
      }).join("");
  };

  root.addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.ok) {
      const id = t.dataset.ok;
      const upd = { [`users/${id}/status`]: "ok" };
      if (!(data.stats || {})[id]) upd[`stats/${id}`] = { wins: 0, games: 0, spirits: 1 }; // Spirito di benvenuto
      attempt(() => fb.patch("", upd), "Giocatore approvato");
    }
    if (t.dataset.no) attempt(() => fb.del(`users/${t.dataset.no}`), "Richiesta rifiutata");
    if (t.dataset.save) {
      const row = root.querySelector(`tr[data-u="${t.dataset.save}"]`);
      const v = (f) => Math.max(0, Math.floor(+row.querySelector(`[data-f="${f}"]`).value || 0));
      attempt(() => fb.write(`stats/${t.dataset.save}`, { wins: v("wins"), games: v("games"), spirits: v("spirits") }), "Salvato");
    }
  });

  const offs = ["users", "stats"].map((p) => fb.watch(p, (v) => { data[p] = v; draw(); }));
  return () => offs.forEach((f) => f());
}
