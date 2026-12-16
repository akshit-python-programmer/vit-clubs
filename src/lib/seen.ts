// When the user last opened each club's announcements, for "new" counts on Home.
const key = (uid: string, clubId: string) => `quad.seen.${uid}.${clubId}`;

export const lastSeen = (uid: string, clubId: string) => {
  const v = localStorage.getItem(key(uid, clubId));
  return v ? Number(v) : null;
};

export const markSeen = (uid: string, clubId: string) => localStorage.setItem(key(uid, clubId), String(Date.now()));
