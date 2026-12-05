// Album: tutte le carte del set, con ricerca, filtri e due dimensioni di griglia.
import { CARDS, KINDS } from "../data/cards.js";
import { renderCard, fitCards, esc } from "../ui/card.js";
import { ICON } from "../ui/icons.js";
import { store } from "../store.js";

const FILTERS = [["tutte", "Tutte"], ...Object.entries(KINDS).map(([k, v]) => [k, v.plural])];

const haystack = (c) =>
  [c.name, c.id, c.role, c.text, ...(c.abilities || []).flatMap((a) => [a.name, a.text])]
    .filter(Boolean).join(" ").toLowerCase();
CARDS.forEach((c) => (c._s = haystack(c)));

const state = { q: "", f: "tutte", big: store.get("album-big", false) };

export function renderAlbum(root) {
  root.innerHTML = `
    <h2 class="title">Album</h2>
    <p class="lead">Le ${CARDS.length} carte del Set Base. Tocca una carta per aprire la scheda.</p>
    <div class="bar">
      <label class="search">${ICON.search}<span class="vh">Cerca</span>
        <input id="q" type="search" placeholder="Cerca per nome, effetto o codice" value="${esc(state.q)}" autocomplete="off">
      </label>
      <button class="iconbtn" id="size" aria-label="Cambia dimensione delle carte">${state.big ? ICON.grid : ICON.big}</button>
    </div>
    <div class="chips" role="group" aria-label="Filtra per tipo">${FILTERS.map(
      ([k, l]) => `<button class="chip" data-f="${k}" aria-pressed="${k === state.f}">${l}</button>`
    ).join("")}</div>
    <div id="grid" class="grid${state.big ? " big" : ""}"></div>
    <p class="count" id="count"></p>`;

  const draw = () => {
    const q = state.q.trim().toLowerCase();
    const list = CARDS.filter((c) => (state.f === "tutte" || c.kind === state.f) && (!q || c._s.includes(q)));
    root.querySelector("#grid").innerHTML = list.length
      ? list.map((c) => `<button class="cardbtn" data-id="${c.id}" aria-label="Apri ${esc(c.name)}">${renderCard(c)}</button>`).join("")
      : `<p class="empty">Nessuna carta trovata.</p>`;
    root.querySelector("#count").textContent = `${list.length} carte`;
    fitCards(root);
  };

  root.querySelector("#q").addEventListener("input", (e) => { state.q = e.target.value; draw(); });
  root.querySelector(".chips").addEventListener("click", (e) => {
    const b = e.target.closest("[data-f]");
    if (!b) return;
    state.f = b.dataset.f;
    root.querySelectorAll(".chip").forEach((x) => x.setAttribute("aria-pressed", x === b));
    draw();
  });
  root.querySelector("#size").addEventListener("click", (e) => {
    state.big = !state.big;
    store.set("album-big", state.big);
    root.querySelector("#grid").classList.toggle("big", state.big);
    fitCards(root);
    e.currentTarget.innerHTML = state.big ? ICON.grid : ICON.big;
  });
  root.querySelector("#grid").addEventListener("click", (e) => {
    const b = e.target.closest("[data-id]");
    if (b) location.hash = `#/carta/${b.dataset.id}`;
  });
  draw();
}
