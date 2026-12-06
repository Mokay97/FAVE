// Schermate prima dell'app: accesso, scelta del nome, attesa dell'approvazione.
import { fb } from "../firebase.js";
import { session } from "../session.js";
import { esc } from "../ui/card.js";
import { attempt, toast, errMsg } from "../ui/dom.js";
import { ICON } from "../ui/icons.js";
import { LINES, byId } from "../data/cards.js";

const FRIENDS = ["Ivan", "Ferdy", "Fe", "Greta", "Giada", "Fabio", "Gabri", "Mari"];

const GOOGLE = `<svg class="ic" viewBox="0 0 48 48" aria-hidden="true" style="stroke:none"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>`;

const shell = (inner) => `<section class="gate"><div class="gate-card">
  <p class="gate-logo">FAVE</p>${inner}</div></section>`;

export function renderLogin(root) {
  root.innerHTML = shell(`
    <h2>Benvenuto al tavolo</h2>
    <p>Accedi con il tuo account Google per entrare nel gioco. La prima volta sceglierai il tuo nome e un amministratore ti farà entrare.</p>
    <button class="btn big google" id="login">${GOOGLE}Accedi con Google</button>
    <p class="mu small" id="lerr" style="margin:14px 0 0"></p>`);
  root.querySelector("#login").onclick = () => attempt(() => fb.signIn());
  const err = fb.lastSignInError?.();
  if (err) root.querySelector("#lerr").textContent = errMsg(err);
}

export function renderOnboard(root) {
  const first = (session.user.name || "").split(" ")[0].slice(0, 20);
  root.innerHTML = shell(`
    <h2>Come ti chiami al tavolo?</h2>
    <p>È il nome che vedranno gli altri in partita e in classifica.</p>
    <form id="f" class="stack">
      <label class="field"><span>Nome</span>
        <input id="name" required minlength="2" maxlength="20" value="${esc(first)}" autocomplete="nickname"></label>
      <div class="chips wrap" aria-label="Nomi già usati nel gruppo">${FRIENDS.map((n) => `<button type="button" class="chip" data-n="${n}">${n}</button>`).join("")}</div>
      <button class="btn big" type="submit">Continua</button>
    </form>
    <button class="linkbtn" id="out">Esci</button>`);
  root.querySelectorAll("[data-n]").forEach((b) => (b.onclick = () => (root.querySelector("#name").value = b.dataset.n)));
  root.querySelector("#f").onsubmit = (e) => {
    e.preventDefault();
    const name = root.querySelector("#name").value.trim();
    if (name.length < 2) return toast("Il nome deve avere almeno 2 lettere.", true);
    attempt(() => fb.write(`users/${session.user.uid}`, { name, status: "pending", createdAt: fb.now() }));
  };
  root.querySelector("#out").onclick = () => fb.signOut();
}

// Scelta del Campione di partenza: si riceve la linea completa (Regole 1.1 › Progressione e premi).
export function renderStarter(root) {
  const lines = Object.entries(LINES);
  root.innerHTML = `<section class="gate"><div class="gate-card wide">
    <p class="gate-logo">FAVE</p>
    <h2>Scegli il tuo Campione</h2>
    <p>Ricevi la sua linea completa e puoi usarlo subito in partita. Le altre linee le sblocchi con gli Spiriti Favolosi.</p>
    <div class="starters">${lines.map(([id, L]) => {
      const cs = L.cards.map((c) => byId[c]);
      const baby = cs[0];
      return `<button class="starter" data-line="${id}">
        <span class="starter-imgs">${cs.map((c) => `<img src="${c.img}" alt="" loading="lazy">`).join("")}</span>
        <b>${esc(baby.name)}</b>
        <span class="mu small">${cs.map((c) => esc(c.name)).join(" → ")}</span>
        <span class="mu small">${esc(baby.role)} · ${ICON.sword} ${baby.atk} · ${ICON.heart} ${baby.ps}</span>
      </button>`;
    }).join("")}</div>
    <p class="mu small" id="pickmsg">La scelta è definitiva.</p>
  </div></section>`;
  root.querySelectorAll(".starter").forEach((b) => (b.onclick = () => {
    if (b.dataset.armed) return choose(b.dataset.line);
    root.querySelectorAll(".starter").forEach((x) => { delete x.dataset.armed; x.setAttribute("aria-pressed", "false"); });
    b.dataset.armed = "1";
    b.setAttribute("aria-pressed", "true");
    root.querySelector("#pickmsg").textContent = `Tocca ancora ${byId[LINES[b.dataset.line].cards[0]].name} per confermare. La scelta è definitiva.`;
  }));
  const choose = (line) => attempt(() => fb.tx(`collections/${session.user.uid}`, (cur) => {
    cur = cur || {};
    if (cur.starter) return; // già scelto
    cur.starter = line;
    cur.own = { ...(cur.own || {}) };
    LINES[line].cards.forEach((id) => { if (!cur.own[id]) cur.own[id] = 1; });
    return cur;
  }));
}

export function renderWaiting(root) {
  root.innerHTML = shell(`
    <h2>Ciao ${esc(session.profile.name)}!</h2>
    <p>La tua richiesta è arrivata. Appena un amministratore ti approva, questa pagina si apre da sola.</p>
    <details class="uid"><summary>Sei l'amministratore?</summary>
      <p>Copia il tuo codice utente e aggiungilo nella console Firebase come spiegato nella guida.</p>
      <div class="copyrow"><code id="uid">${esc(session.user.uid)}</code>
      <button class="iconbtn" id="copy" aria-label="Copia il codice">${ICON.copy}</button></div>
    </details>
    <button class="linkbtn" id="out">Esci</button>`);
  root.querySelector("#copy").onclick = async () => {
    try { await navigator.clipboard.writeText(session.user.uid); toast("Codice copiato"); }
    catch { toast("Copia non riuscita: selezionalo a mano.", true); }
  };
  root.querySelector("#out").onclick = () => fb.signOut();
}
