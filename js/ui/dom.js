// Piccoli aiuti per l'interfaccia: avvisi a comparsa e messaggi d'errore leggibili.
let timer;
export function toast(msg, bad = false) {
  let t = document.querySelector("#toast");
  if (!t) {
    t = document.createElement("div");
    t.id = "toast";
    t.setAttribute("role", "status");
    document.body.append(t);
  }
  t.textContent = msg;
  t.className = "toast show" + (bad ? " bad" : "");
  clearTimeout(timer);
  timer = setTimeout(() => (t.className = "toast"), 3200);
}

export function errMsg(e) {
  const c = String(e?.code || e?.message || e);
  // Rifiuti dell'arbitro: il messaggio è già scritto per il giocatore.
  if (c.startsWith("functions/") && !/internal|unavailable|deadline/.test(c) && e.message) return e.message;
  if (c.includes("functions/unavailable") || c.includes("functions/deadline")) return "L'arbitro non risponde: riprova tra poco.";
  if (c.includes("functions/internal")) return e.message || "Errore dell'arbitro: riprova tra poco.";
  if (c.includes("PERMISSION_DENIED") || c.includes("permission")) return "Operazione non permessa.";
  if (c.includes("popup-closed") || c.includes("cancelled-popup")) return "Accesso annullato.";
  if (c.includes("popup-blocked")) return "Il browser ha bloccato la finestra di accesso: consenti i popup e riprova.";
  if (c.includes("unauthorized-domain")) return "Questo indirizzo non è autorizzato in Firebase (Authentication › Impostazioni › Domini autorizzati).";
  if (c.includes("network")) return "Connessione assente: riprova.";
  return "Qualcosa è andato storto: " + c;
}

// Esegue un'operazione mostrando un avviso in caso di errore.
// Restituisce il risultato (true se l'operazione non ne ha uno), oppure false se è fallita.
export async function attempt(fn, ok) {
  try { const r = await fn(); if (ok) toast(ok); return r === undefined ? true : r; }
  catch (e) { console.error(e); toast(errMsg(e), true); return false; }
}

export const fmtNum = (n) => (Number.isFinite(n) ? n : 0);
