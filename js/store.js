// Preferenze locali del dispositivo (tema, dimensione griglia). Chiavi con prefisso "fave:".
// I dati di gioco veri (collezione, classifica) andranno su Firebase nella seconda parte.
export const store = {
  get(k, d) {
    try { const v = localStorage.getItem("fave:" + k); return v === null ? d : JSON.parse(v); } catch { return d; }
  },
  set(k, v) {
    try { localStorage.setItem("fave:" + k, JSON.stringify(v)); } catch { /* memoria non disponibile */ }
  },
};
