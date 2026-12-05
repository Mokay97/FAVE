// Recupero delle collezioni della vecchia app (0.1–0.3), salvate nel telefono con la chiave "fave_col2".
// Formato vecchio: { name, d: { [nomeGiocatore]: { own: { [nomeCarta]: n }, op, spent } } }
import { CARDS } from "../data/cards.js";
import { store } from "../store.js";

const ALIAS = { gretolipm: "gretolimp" }; // la vecchia app usava il refuso
const byName = Object.fromEntries(
  CARDS.filter((c) => c.kind === "campione" && !c.boss).map((c) => [c.name.toLowerCase(), c.id]));

export function oldCollections() {
  if (store.get("imported", false)) return [];
  let raw;
  try { raw = JSON.parse(localStorage.getItem("fave_col2") || "null"); } catch { return []; }
  if (!raw || typeof raw.d !== "object" || !raw.d) return [];
  return Object.entries(raw.d).map(([name, v]) => {
    const own = {};
    for (const [card, n] of Object.entries(v?.own || {})) {
      const k = card.toLowerCase();
      const id = byName[ALIAS[k] || k];
      if (id && Number.isFinite(+n) && +n > 0) own[id] = (own[id] || 0) + Math.floor(+n);
    }
    const cards = Object.values(own).reduce((a, b) => a + b, 0);
    return { name: String(name).slice(0, 20), own, cards, spent: Math.max(0, +v?.spent || 0), opened: Math.max(0, +v?.op || 0) };
  }).filter((x) => x.cards > 0);
}

export const markImported = () => store.set("imported", true);
