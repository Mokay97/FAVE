// Stato della sessione: chi è collegato e con quali permessi.
export const session = {
  user: null,      // { uid, name, email } dall'account Google
  profile: null,   // users/{uid}: { name, status, createdAt }
  admin: false,    // admins/{uid} === true
  col: undefined,  // collections/{uid}: { starter, own, fragments, spent, opened } (dopo l'approvazione)
  get approved() { return this.admin || this.profile?.status === "ok"; },
};
