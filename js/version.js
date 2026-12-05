// Versioni mostrate nell'app. Aggiornale a ogni rilascio (vedi Regole 1.0 › Versioni).
import { SET } from "./data/cards.js";
import { RULES_VERSION } from "./data/rules.js";

export const VERSION = {
  app: "0.4.0",
  stage: "anteprima", // "" quando la versione è rilasciata
  rules: RULES_VERSION,
  set: `${SET.code} ${SET.version}`,
};

export const versionLabel = () =>
  `App ${VERSION.app}${VERSION.stage ? " " + VERSION.stage : ""} · Regole ${VERSION.rules} · ${VERSION.set}`;
