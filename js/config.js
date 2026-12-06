// Configurazione Firebase. Non è un segreto: la sicurezza la fanno le regole del database
// (database.rules.json). Per passare al progetto di produzione "fave" basta sostituire questo blocco.
export const firebaseConfig = {
  apiKey: "AIzaSyDhc8hkONgjjxeM2uaClPq6jm1PjcZCWpg",
  authDomain: "fave-test-c0e68.firebaseapp.com",
  // Indirizzo del Realtime Database: controlla che coincida con quello in cima alla scheda "Dati" della console.
  databaseURL: "https://fave-test-c0e68-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "fave-test-c0e68",
  storageBucket: "fave-test-c0e68.firebasestorage.app",
  messagingSenderId: "79195071633",
  appId: "1:79195071633:web:2a394dab8ec7fa577e0b30",
};

export const FUNCTIONS_REGION = "europe-west1";
export const ENV = "test"; // "test" su fave-test, "" in produzione
