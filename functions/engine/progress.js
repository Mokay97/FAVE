// COPIA AUTOMATICA da js/ (functions/sync-cards.mjs): non modificare qui.
// Regole della progressione (Regole 1.1 › Progressione e premi): linee, sblocchi, Frammenti.
// Funzioni pure sulla collezione { starter, own: { "SB-xxx": 1 }, fragments, spent, opened }.
import { CARDS, LINES, byId } from "./cards.js";

export const FRAG = { gain: { C: 1, R: 2 }, cost: { C: 3, R: 6 } };
export const POOL = CARDS.filter((c) => c.kind === "campione" && !c.boss);

export const lineOf = (id) => byId[id]?.line;
export const owns = (col, id) => (col?.own?.[id] || 0) > 0;

// Linee di cui si possiedono tutte le carte: solo questi Campioni si usano in partita.
export const unlockedLines = (col) =>
  Object.keys(LINES).filter((l) => LINES[l].cards.every((id) => owns(col, id)));

// Aggiunge una carta: se è nuova entra in collezione, se è un doppione diventa Frammenti.
// Restituisce "new" o il numero di Frammenti guadagnati.
export function addCard(col, id) {
  col.own = { ...(col.own || {}) };
  if (owns(col, id)) {
    const g = FRAG.gain[byId[id].rarity] || 1;
    col.fragments = (col.fragments || 0) + g;
    return g;
  }
  col.own[id] = 1;
  return "new";
}

// Le copie in più salvate dalle versioni precedenti diventano Frammenti.
export function normalize(col) {
  let changed = false;
  for (const [id, n] of Object.entries(col.own || {})) {
    if (n > 1 && byId[id]) {
      col.fragments = (col.fragments || 0) + (n - 1) * (FRAG.gain[byId[id].rarity] || 1);
      col.own[id] = 1;
      changed = true;
    }
  }
  return changed;
}

export const needsNormalize = (col) => Object.values(col?.own || {}).some((n) => n > 1);
export const craftCost = (id) => FRAG.cost[byId[id].rarity] || 3;
