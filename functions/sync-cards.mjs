// Copia catalogo carte e regole di progressione dall'app alle Functions, così esiste una sola fonte.
// Lo lancia da solo "firebase deploy" (vedi firebase.json › predeploy); funziona anche su Windows.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const banner = "// COPIA AUTOMATICA da js/ (functions/sync-cards.mjs): non modificare qui.\n";

writeFileSync(join(here, "engine/cards.js"), banner + readFileSync(join(root, "js/data/cards.js"), "utf8"));
writeFileSync(join(here, "engine/progress.js"),
  banner + readFileSync(join(root, "js/progress.js"), "utf8").replace('from "./data/cards.js"', 'from "./cards.js"'));
console.log("Catalogo carte copiato nelle Functions.");
