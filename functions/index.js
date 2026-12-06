// Cloud Functions di FAVE: l'arbitro. Collega la logica di handlers.js a Firebase.
// Protezioni sui costi: nessuna istanza accesa a riposo (minInstances 0, predefinito),
// al massimo 3 istanze contemporanee, poca memoria, 30 secondi al massimo per richiesta.
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { setGlobalOptions } from "firebase-functions/v2";
import { initializeApp } from "firebase-admin/app";
import { getDatabase } from "firebase-admin/database";
import { randomInt } from "node:crypto";
import * as H from "./handlers.js";
import { DATABASE_URL, REGION } from "./config.js";

setGlobalOptions({ region: REGION, maxInstances: 3, memory: "256MiB", timeoutSeconds: 30 });
initializeApp({ databaseURL: DATABASE_URL });
const rdb = getDatabase();

const db = {
  get: async (p) => (await rdb.ref(p).get()).val(),
  set: (p, v) => rdb.ref(p).set(v),
  update: (o) => rdb.ref().update(o),
  tx: async (p, fn) => {
    const r = await rdb.ref(p).transaction(fn, undefined, false);
    return { committed: r.committed, val: r.snapshot.val() };
  },
  now: () => Date.now(),
};
// Casualità crittografica per dadi, mazzi e buste.
const rng = () => randomInt(0, 2 ** 32) / 2 ** 32;

const wrap = (handler) => onCall(async (req) => {
  if (!req.auth) throw new HttpsError("unauthenticated", "Accedi per giocare.");
  try {
    return await handler(db, { uid: req.auth.uid }, req.data || {}, rng);
  } catch (e) {
    if (e instanceof H.Refusal) throw new HttpsError(e.code, e.message);
    console.error(e);
    throw new HttpsError("internal", "Errore dell'arbitro: riprova tra poco.");
  }
});

export const chooseStarter = wrap(H.chooseStarter);
export const importOld = wrap(H.importOld);
export const openPack = wrap(H.openPack);
export const craft = wrap(H.craft);
export const startGame = wrap(H.startGame);
export const act = wrap(H.act);
