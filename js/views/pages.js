// Pagine Regole e Novità.
import { RULES, RULES_VERSION } from "../data/rules.js";
import { PATCH } from "../data/patch.js";
import { ICON } from "../ui/icons.js";
import { esc } from "../ui/card.js";

export function renderRules(root) {
  root.innerHTML = `
    <h2 class="title">Regole ${RULES_VERSION}</h2>
    <p class="lead">Il regolamento della versione digitale. Sostituisce il Regolamento Beta dove i due divergono.</p>
    <div class="acc">${RULES.map((r, i) => `
      <details${i === 0 ? " open" : ""} id="r-${r.id}">
        <summary>${ICON.arrow}${esc(r.title)}</summary>
        <div class="content">${r.html}</div>
      </details>`).join("")}
    </div>`;
}

const fmtDate = (d) =>
  d ? new Date(d + "T12:00:00").toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" }) : "In sviluppo";

export function renderNews(root) {
  root.innerHTML = `
    <h2 class="title">Novità</h2>
    <p class="lead">Il registro delle versioni dell'app.</p>
    ${PATCH.map((p) => `
      <section class="release">
        <h3>v${esc(p.v)}${p.t ? " – " + esc(p.t) : ""}</h3>
        <p class="date">${fmtDate(p.d)}</p>
        <ul>${p.c.map(([k, t]) => `<li><span class="kind">${esc(k)}</span>${esc(t)}</li>`).join("")}</ul>
      </section>`).join("")}`;
}
