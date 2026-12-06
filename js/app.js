// Avvio dell'app: accesso, navigazione a hash (funziona su GitHub Pages senza configurazioni), tema e versioni.
import { fb } from "./firebase.js";
import { session } from "./session.js";
import { renderAlbum } from "./views/album.js";
import { renderRules, renderNews } from "./views/pages.js";
import { openDetail } from "./views/detail.js";
import { renderLogin, renderOnboard, renderWaiting, renderStarter } from "./views/gate.js";
import { renderLobbies, renderLobby } from "./views/lobby.js";
import { renderTable } from "./views/table.js";
import { renderRanking, renderCollection } from "./views/social.js";
import { renderMore, renderAdmin } from "./views/more.js";
import { ICON } from "./ui/icons.js";
import { store } from "./store.js";
import { VERSION } from "./version.js";
import { ENV } from "./config.js";

// Le sezioni della barra di navigazione.
const TABS = {
  album: { label: "Album", icon: ICON.cards },
  partite: { label: "Partite", icon: ICON.swords },
  collezione: { label: "Collezione", icon: ICON.gift },
  classifica: { label: "Classifica", icon: ICON.table },
  altro: { label: "Altro", icon: ICON.menu },
};
// Ogni pagina: quale scheda illumina e come si disegna (può restituire una funzione di pulizia).
const PAGES = {
  album: { tab: "album", title: "Album", render: renderAlbum },
  partite: { tab: "partite", title: "Partite", render: renderLobbies },
  partita: { tab: "partite", title: "Stanza", render: renderLobby },
  tavolo: { tab: "partite", title: "Tavolo", render: renderTable },
  collezione: { tab: "collezione", title: "Collezione", render: renderCollection },
  classifica: { tab: "classifica", title: "Classifica", render: renderRanking },
  altro: { tab: "altro", title: "Altro", render: renderMore },
  regole: { tab: "altro", title: "Regole", render: renderRules },
  novita: { tab: "altro", title: "Novità", render: renderNews },
  admin: { tab: "altro", title: "Amministrazione", render: renderAdmin },
};

const $ = (s) => document.querySelector(s);
const main = $("#view");
const dialog = $("#detail");
let current = null; // chiave della pagina mostrata
let cleanup = null; // smette di ascoltare i dati della pagina precedente

// ── Tema: automatico → chiaro → scuro ──
const THEMES = ["auto", "light", "dark"];
const THEME_ICON = { auto: ICON.auto, light: ICON.sun, dark: ICON.moon };
const THEME_LABEL = { auto: "Tema automatico", light: "Tema chiaro", dark: "Tema scuro" };
function applyTheme(t) {
  if (t === "auto") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.dataset.theme = t;
  const b = $("#theme");
  b.innerHTML = THEME_ICON[t];
  b.setAttribute("aria-label", `${THEME_LABEL[t]} (tocca per cambiare)`);
  b.title = THEME_LABEL[t];
}
let theme = store.get("theme", "auto");
applyTheme(theme);
$("#theme").addEventListener("click", () => {
  theme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
  store.set("theme", theme);
  applyTheme(theme);
});

$("#tabs").innerHTML = Object.entries(TABS)
  .map(([k, v]) => `<a href="#/${k}" data-v="${k}">${v.icon}<span>${v.label}</span></a>`).join("");
$("#ver").textContent = `v${VERSION.app}${VERSION.stage ? " " + VERSION.stage : ""}${ENV ? " · " + ENV : ""}`;

function mount(key, render, ...args) {
  if (current === key) return;
  if (cleanup) { cleanup(); cleanup = null; }
  current = key;
  const off = render(main, ...args);
  if (typeof off === "function") cleanup = off;
  window.scrollTo(0, 0);
}

// ── Navigazione ──
function route() {
  // Prima dell'app: accesso, scelta del nome, attesa dell'approvazione.
  const gate = session.user === undefined ? "loading"
    : !session.user ? "login"
    : session.profile === undefined || session.admin === undefined ? "loading"
    : !session.profile ? "onboard"
    : !session.approved ? "waiting"
    : (watchCol(), session.col === undefined) ? "loading"
    : !session.col?.starter ? "starter" : null;
  document.body.classList.toggle("gated", !!gate);
  if (gate) {
    if (dialog.open) dialog.close();
    const R = { loading: (r) => (r.innerHTML = `<p class="empty">Caricamento…</p>`), login: renderLogin, onboard: renderOnboard, waiting: renderWaiting, starter: renderStarter };
    current = null; // le schermate d'ingresso si ridisegnano sempre
    if (cleanup) { cleanup(); cleanup = null; }
    R[gate](main);
    document.title = "FAVE";
    return;
  }

  const [, page = "album", arg] = location.hash.split("/");
  if (page === "carta") {
    mount("album", renderAlbum);
    markTab("album");
    if (openDetail(dialog, arg, () => history.length > 1 ? history.back() : (location.hash = "#/album"))) return;
  }
  if (dialog.open) dialog.close();
  const p = PAGES[page] || PAGES.album;
  const key = PAGES[page] ? page : "album";
  mount(arg ? `${key}/${arg}` : key, p.render, arg);
  markTab(p.tab);
  document.title = `${p.title} · FAVE`;
}

function markTab(tab) {
  document.querySelectorAll("#tabs a").forEach((a) =>
    a.dataset.v === tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
}

window.addEventListener("hashchange", route);

// Service worker: rende il sito installabile e consultabile senza rete; sostituisce quello della vecchia app.
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

// ── Sessione: account Google, profilo e permessi ──
session.user = undefined;
let offProfile = null, offAdmin = null, offCol = null;
// La collezione si ascolta solo dopo l'approvazione: prima le regole non permettono di leggerla.
function watchCol() {
  if (offCol || !session.user) return;
  const uid = session.user.uid;
  offCol = fb.watch(`collections/${uid}`, (c) => {
    const first = session.col === undefined;
    const had = !!session.col?.starter;
    session.col = c || {};
    if (first || had !== !!session.col.starter) { current = null; route(); }
  }, (e) => { console.error(e); session.col = {}; offCol = () => {}; route(); });
}
fb.onAuth((u) => {
  offProfile?.(); offAdmin?.(); offCol?.();
  offCol = null;
  session.user = u;
  session.profile = undefined;
  session.admin = undefined;
  session.col = undefined;
  current = null;
  if (u) {
    offProfile = fb.watch(`users/${u.uid}`, (p) => { session.profile = p; current = null; route(); },
      () => { session.profile = null; route(); });
    offAdmin = fb.watch(`admins/${u.uid}`, (a) => { session.admin = a === true; current = null; route(); },
      () => { session.admin = false; route(); });
  }
  route();
});
route();
