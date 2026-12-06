// Partite: elenco delle stanze aperte, creazione e stanza d'attesa in tempo reale.
// La partita vera (il tavolo) arriva con la 0.5.0: qui ci si ritrova e si sceglie il Campione.
import { fb } from "../firebase.js";
import { session } from "../session.js";
import { CARDS, byId } from "../data/cards.js";
import { esc } from "../ui/card.js";
import { attempt, toast } from "../ui/dom.js";
import { ICON } from "../ui/icons.js";
import { unlockedLines } from "../progress.js";

const BABIES = CARDS.filter((c) => c.kind === "campione" && c.stage === 0 && !c.boss);
// Solo i Campioni di cui il giocatore possiede la linea completa (Regole 1.1 › Progressione e premi).
const myBabies = () => {
  const ok = unlockedLines(session.col);
  const list = BABIES.filter((c) => ok.includes(c.line));
  return list.length ? list : BABIES.filter((c) => c.line === session.col?.starter);
};
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newCode = () => Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join("");
const players = (l) => Object.entries(l.players || {}).sort((a, b) => a[1].joinedAt - b[1].joinedAt);
const me = () => ({ name: session.profile.name, champ: (myBabies()[0] || BABIES[0]).id, ready: false, joinedAt: fb.now() });

// Un pulsante che chiede conferma con un secondo tocco.
function confirmTap(btn, label, fn) {
  btn.onclick = () => {
    if (btn.dataset.armed) return fn();
    btn.dataset.armed = "1";
    const old = btn.textContent;
    btn.textContent = label;
    setTimeout(() => { delete btn.dataset.armed; btn.textContent = old; }, 3000);
  };
}

export function renderLobbies(root) {
  root.innerHTML = `
    <h2 class="title">Partite</h2>
    <p class="lead">Crea una stanza e condividi il codice, oppure entra in una stanza aperta.</p>
    <form class="panel stack" id="new">
      <h3>Nuova partita</h3>
      <div class="row">
        <label class="field grow"><span>Nome della partita</span>
          <input id="nm" maxlength="30" value="Partita di ${esc(session.profile.name)}"></label>
        <label class="field"><span>Giocatori</span>
          <select id="mx">${[2, 3, 4, 5, 6].map((n) => `<option${n === 4 ? " selected" : ""}>${n}</option>`).join("")}</select></label>
      </div>
      <button class="btn" type="submit">${ICON.plus}Crea stanza</button>
    </form>
    <form class="joinrow" id="join">
      <label class="field grow"><span>Hai un codice?</span>
        <input id="code" maxlength="5" placeholder="ES. K7Q2M" autocapitalize="characters" autocomplete="off"></label>
      <button class="btn ghost" type="submit">Entra</button>
    </form>
    <div id="mine"></div>
    <h3 class="sect">Stanze aperte</h3>
    <div id="list" class="list"><p class="empty">Caricamento…</p></div>`;

  root.querySelector("#new").onsubmit = async (e) => {
    e.preventDefault();
    const name = root.querySelector("#nm").value.trim() || `Partita di ${session.profile.name}`;
    const max = +root.querySelector("#mx").value;
    let code = newCode();
    for (let i = 0; i < 5 && (await attempt(() => fb.read(`lobbies/${code}`))); i++) code = newCode();
    const ok = await attempt(() => fb.write(`lobbies/${code}`, {
      host: session.user.uid, name, status: "open", max, createdAt: fb.now(),
      players: { [session.user.uid]: me() },
    }));
    if (ok) location.hash = `#/partita/${code}`;
  };
  root.querySelector("#join").onsubmit = (e) => {
    e.preventDefault();
    const c = root.querySelector("#code").value.trim().toUpperCase();
    if (!/^[A-Z0-9]{5}$/.test(c)) return toast("Il codice ha 5 caratteri.", true);
    location.hash = `#/partita/${c}`;
  };

  const offMine = fb.watch(`activeGames/${session.user.uid}`, (g) => {
    const list = Object.entries(g || {}).sort((a, b) => b[1].at - a[1].at);
    root.querySelector("#mine").innerHTML = list.length ? `<h3 class="sect">Le tue partite in corso</h3><div class="list">${list.map(([id, x]) => `
      <a class="item live" href="#/tavolo/${id}"><span class="item-main"><b>${esc(x.name || "Partita")}</b><span class="mu">Iniziata alle ${new Date(x.at).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" })}</span></span>
      <span class="pill ok">Riprendi</span>${ICON.arrow}</a>`).join("")}</div>` : "";
  });
  const offList = fb.watch("lobbies", (all) => {
    const open = Object.entries(all || {}).filter(([, l]) => l.status === "open")
      .sort((a, b) => b[1].createdAt - a[1].createdAt);
    root.querySelector("#list").innerHTML = open.length ? open.map(([id, l]) => {
      const ps = players(l);
      const host = l.players?.[l.host]?.name || "—";
      return `<a class="item" href="#/partita/${id}">
        <span class="item-main"><b>${esc(l.name)}</b><span class="mu">Ospite: ${esc(host)} · codice ${id}</span></span>
        <span class="pill">${ps.length}/${l.max}</span>${ICON.arrow}</a>`;
    }).join("") : `<p class="empty">Nessuna stanza aperta. Creane una!</p>`;
  });
  return () => { offMine(); offList(); };
}

export function renderLobby(root, code) {
  const uid = session.user.uid;
  const path = `lobbies/${code}`;
  root.innerHTML = `<p class="empty">Caricamento…</p>`;

  return fb.watch(path, (l) => {
    if (!l) {
      root.innerHTML = `<h2 class="title">Stanza ${esc(code)}</h2>
        <p class="lead">Questa stanza non esiste o è stata chiusa.</p>
        <a class="btn ghost" href="#/partite">Torna alle partite</a>`;
      return;
    }
    if (l.game) {
      if (l.players?.[uid]) { location.hash = `#/tavolo/${l.game}`; return; }
      root.innerHTML = `<h2 class="title">${esc(l.name)}</h2><p class="lead">La partita è già iniziata.</p><a class="btn ghost" href="#/partite">Torna alle partite</a>`;
      return;
    }
    const ps = players(l);
    const mine = l.players?.[uid];
    const isHost = l.host === uid;
    const full = ps.length >= l.max;
    const allReady = ps.length >= 2 && ps.every(([, p]) => p.ready);
    const link = location.href.split("#")[0] + `#/partita/${code}`;

    root.innerHTML = `
      <a class="back" href="#/partite">${ICON.arrow}Partite</a>
      <h2 class="title">${esc(l.name)}</h2>
      <div class="codebox">
        <span>Codice stanza</span><b>${esc(code)}</b>
        <button class="btn ghost" id="share">${ICON.copy}Copia link</button>
      </div>
      <h3 class="sect">Giocatori ${ps.length}/${l.max}</h3>
      <div class="seats">${ps.map(([id, p]) => {
        const c = byId[p.champ];
        return `<div class="seat${id === uid ? " me" : ""}">
          <img src="${c.img}" alt="" width="64" height="64" loading="lazy">
          <span class="seat-main"><b>${esc(p.name)}${id === l.host ? ` ${ICON.crown}` : ""}</b><span class="mu">${esc(c.name)}</span></span>
          <span class="pill ${p.ready ? "ok" : ""}">${p.ready ? "Pronto" : "In attesa"}</span>
        </div>`;
      }).join("")}${Array.from({ length: l.max - ps.length }, () => `<div class="seat empty-seat"><span class="mu">Posto libero</span></div>`).join("")}</div>
      ${mine ? `
        <h3 class="sect">Il tuo Campione</h3>
        <div class="picks">${myBabies().map((c) => `
          <button class="pick" data-c="${c.id}" aria-pressed="${mine.champ === c.id}">
            <img src="${c.img}" alt="" loading="lazy"><b>${esc(c.name)}</b>
            <span class="mu">${ICON.sword} ${c.atk} · ${ICON.heart} ${c.ps} · ${c.role}</span>
          </button>`).join("")}</div>
        ${myBabies().length < BABIES.length ? `<p class="note">Gli altri Campioni si sbloccano completando la loro linea in <a href="#/collezione">Collezione</a>.</p>` : ""}
        <div class="actions">
          <button class="btn" id="ready">${mine.ready ? "Non sono pronto" : "Sono pronto"}</button>
          ${isHost ? `<button class="btn" id="start"${allReady ? "" : " disabled"}>Inizia partita</button>` : ""}
          <button class="btn ghost" id="leave">${isHost ? "Chiudi la stanza" : "Esci dalla stanza"}</button>
        </div>
        <p class="note">${allReady ? (isHost ? "Tutti pronti: puoi iniziare!" : "Tutti pronti: aspettiamo che l'host inizi.") : "Si parte quando almeno 2 giocatori sono pronti."}</p>`
      : `<div class="actions">${full ? `<p class="note">La stanza è piena.</p>`
          : `<button class="btn" id="join">Entra nella stanza</button>`}</div>`}`;

    root.querySelector("#share").onclick = async () => {
      try { await navigator.clipboard.writeText(link); toast("Link copiato: mandalo agli amici"); }
      catch { toast(link); }
    };
    root.querySelector("#join")?.addEventListener("click", () =>
      attempt(() => fb.write(`${path}/players/${uid}`, me())));
    root.querySelectorAll(".pick").forEach((b) => (b.onclick = () =>
      attempt(() => fb.patch(`${path}/players/${uid}`, { champ: b.dataset.c, ready: false }))));
    root.querySelector("#start")?.addEventListener("click", async (e) => {
      e.currentTarget.disabled = true;
      const res = await attempt(() => fb.call("startGame", { lobby: code }));
      if (res && res.gid) location.hash = `#/tavolo/${res.gid}`;
      else e.currentTarget.disabled = false;
    });
    root.querySelector("#ready")?.addEventListener("click", () =>
      attempt(() => fb.patch(`${path}/players/${uid}`, { ready: !mine.ready })));
    const leave = root.querySelector("#leave");
    if (leave) confirmTap(leave, "Tocca ancora per confermare", () =>
      attempt(() => (isHost ? fb.del(path) : fb.del(`${path}/players/${uid}`))).then(() => (location.hash = "#/partite")));
  });
}
