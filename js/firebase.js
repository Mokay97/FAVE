// Unico punto di contatto con Firebase. Le viste usano solo l'oggetto `fb`,
// così il resto dell'app non dipende dall'SDK (e nei test lo si può simulare).
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut }
  from "https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js";
import { getDatabase, ref, onValue, get, set, update, remove, runTransaction, serverTimestamp }
  from "https://www.gstatic.com/firebasejs/13.2.0/firebase-database.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/13.2.0/firebase-functions.js";
import { firebaseConfig, FUNCTIONS_REGION } from "./config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);
const functions = getFunctions(app, FUNCTIONS_REGION);
const r = (path) => (path ? ref(db, path) : ref(db));

// Nell'app installata su iPhone la finestra di accesso non riesce a comunicare con l'app:
// lì si usa il reindirizzamento. Altrove la finestra, con il reindirizzamento come riserva.
const iosInstalled = window.navigator.standalone === true;
let redirectError = null;
getRedirectResult(auth).catch((e) => { redirectError = e; console.error(e); });

export const fb = {
  onAuth: (cb) => onAuthStateChanged(auth, (u) => cb(u ? { uid: u.uid, name: u.displayName || "", email: u.email || "" } : null)),
  signIn: async () => {
    const p = new GoogleAuthProvider();
    if (iosInstalled) return signInWithRedirect(auth, p);
    try { return await signInWithPopup(auth, p); }
    catch (e) {
      if (String(e.code).includes("popup-blocked")) return signInWithRedirect(auth, p);
      throw e;
    }
  },
  lastSignInError: () => redirectError,
  signOut: () => signOut(auth),
  // Ascolta un percorso in tempo reale; restituisce la funzione per smettere di ascoltare.
  watch: (path, cb, onError) => onValue(r(path), (s) => cb(s.val()), (e) => (onError || console.error)(e)),
  read: async (path) => (await get(r(path))).val(),
  write: (path, val) => set(r(path), val),
  patch: (path, obj) => update(r(path), obj), // path "" = aggiornamento su più percorsi dalla radice
  del: (path) => remove(r(path)),
  tx: async (path, fn) => {
    const res = await runTransaction(r(path), fn);
    return { committed: res.committed, val: res.snapshot.val() };
  },
  now: () => serverTimestamp(),
  // Chiama l'arbitro (Cloud Functions): partite, buste, collezione.
  call: async (name, data = {}) => (await httpsCallable(functions, name)(data)).data,
};
