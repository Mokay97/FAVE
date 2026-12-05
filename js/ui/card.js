// Componente carta: un'unica funzione che disegna qualsiasi carta del catalogo.
// La carta si adatta alla larghezza del contenitore (unità --u = 1/300 della larghezza).
import { ICON } from "./icons.js";
import { KINDS, RARITY, STAGES, SET } from "../data/cards.js";

export const esc = (s) =>
  String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const cost = (c) =>
  [...(c || "")].map((x) => (x === "S" ? ICON.superfava : ICON.fava)).join("");

const gem = (r) =>
  r ? `<span class="fc-gem fc-gem-${r}" title="${RARITY[r].label}">${r}</span>` : `<span class="fc-gem fc-gem-none"></span>`;

const pips = (stage) =>
  `<span class="fc-pips" title="Stadio ${stage + 1} di 3">${[0, 1, 2]
    .map((i) => `<span class="fc-pip${i <= stage ? " on" : ""}"></span>`).join("")}</span>`;

const ability = (a) => `
  <div class="fc-ab">
    <div class="fc-abh"><span class="fc-abn">${esc(a.name)}</span>${
      a.passive ? `<span class="fc-tag">${ICON.passive}Passiva</span>` : ""
    }<span class="fc-cost">${cost(a.cost)}</span></div>
    <p>${esc(a.text)}</p>
  </div>`;

function header(c) {
  const chip = c.kind === "campione" ? (c.boss ? "Boss" : c.role) : KINDS[c.kind].short || KINDS[c.kind].label;
  const r = (c.kind === "campione" && !c.boss) || c.price ? c.rarity : null;
  return `<header class="fc-top"><span class="fc-chip">${esc(chip)}</span><h3>${esc(c.name)}</h3>${gem(r)}</header>`;
}

function art(c) {
  const style = [
    c.focus ? `object-position:${c.focus}` : "",
    c.fit ? `object-fit:${c.fit}` : "",
    c.bg ? `background:${c.bg}` : "",
  ].filter(Boolean).join(";");
  return `<img class="fc-art" src="${c.img}" alt="" loading="lazy" decoding="async" width="286" height="168"${
    style ? ` style="${style}"` : ""}>`;
}

function strip(c) {
  if (c.kind === "campione")
    return c.boss
      ? `<div class="fc-line"><span>Boss · Fase 1</span></div>`
      : `<div class="fc-line"><span>Campione · ${STAGES[c.stage]}</span>${pips(c.stage)}</div>`;
  const label = c.tier ? `${KINDS[c.kind].label} ${c.tier.toLowerCase()}` : KINDS[c.kind].label;
  return `<div class="fc-line"><span>${label}</span></div>`;
}

function body(c) {
  if (c.kind === "campione") return c.abilities.map(ability).join("");
  const tag = c.reaction ? `<div class="fc-abh"><span class="fc-tag">${ICON.reaction}Reazione</span></div>` : "";
  return `<div class="fc-ab">${tag}<p>${esc(c.text)}</p></div>`;
}

function footer(c) {
  const code = `<span class="fc-code">${c.id} · ${SET.code} ${SET.version}</span>`;
  if (c.kind === "campione")
    return `<footer class="fc-foot"><span class="fc-stat" title="Attacco">${ICON.sword}<b>${c.atk}</b></span>${code}<span class="fc-stat" title="Punti Salute">${ICON.heart}<b>${c.ps}</b></span></footer>`;
  const price = c.price
    ? `<span class="fc-stat" title="Prezzo nello Shop">${ICON.fava}<b>${c.price}</b></span>`
    : `<span class="fc-stat ghost"></span>`;
  return `<footer class="fc-foot">${price}${code}<span class="fc-stat ghost"></span></footer>`;
}

// Stima delle righe di testo: oltre una certa soglia il corpo usa un carattere più piccolo.
function density(c) {
  const blocks = c.kind === "campione" ? c.abilities : [{ text: c.text, name: c.reaction ? "x" : "" }];
  const lines = blocks.reduce((n, a) => n + (a.name ? 1 : 0) + Math.ceil(a.text.length / 44), 0);
  return lines > 11 ? " denser" : lines > 9 ? " dense" : "";
}

// Dopo il disegno: se il testo esce comunque dal riquadro, scala al carattere più piccolo.
// Va richiamata quando le carte sono visibili (e di nuovo quando i caratteri web sono caricati).
export function fitCards(root) {
  const fit = () => root.querySelectorAll(".fc-body").forEach((b) => {
    const over = () => b.scrollHeight > b.clientHeight + 1;
    if (!b.clientHeight || !over()) return;
    if (!b.classList.contains("dense") && !b.classList.contains("denser")) b.classList.add("dense");
    if (over()) { b.classList.remove("dense"); b.classList.add("denser"); }
  });
  requestAnimationFrame(fit);
  document.fonts?.ready.then(fit);
}

export function renderCard(c) {
  return `<article class="fc" style="--c:${c.color}" aria-label="${esc(c.name)}">
  <div class="fc-in">${header(c)}${art(c)}${strip(c)}<div class="fc-body${density(c)}">${body(c)}</div>${footer(c)}</div>
</article>`;
}
