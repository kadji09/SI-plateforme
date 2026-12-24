export type DocFile = { name: string; size: string; url?: string };

export type CoverClass = 'c1' | 'c2' | 'c3';

export type ArchiveDoc = {
  id: string;
  title: string;
  desc: string;
  date: string; // affichage : « 14 mai 2026 » (à stocker en ISO côté serveur)
  year: number; // dérivé de la date
  initials: string; // 2 lettres
  cover: CoverClass;
  authors: string[]; // titre écrit dans le nom : « Pr X », « Dr Y », « Étudiant Z »
  supervisors: string[]; // facultatif
  pdf: DocFile; // obligatoire
  pptx: DocFile | null;
  test: { url: string } | null;
  refs: string; // texte brut, une référence par ligne : « [1] … »
  profileImageUrl?: string;
};

export type AdminRole = 'super_admin' | 'admin';

export type AdminUser = {
  id: string;
  lastName: string;
  firstName: string;
  email: string;
  phone: string;
  role: AdminRole;
  validUntil: string | null; // « yyyy-mm-dd » ; null = compte permanent
  disabled: boolean;
  /** SIMULATION UNIQUEMENT : à supprimer quand l’API d’authentification est branchée. */
  password: string;
};

export type UserStatus = 'active' | 'expiring' | 'expired' | 'disabled';

export type JournalCat = 'login' | 'doc' | 'account' | 'fail';

export type JournalEntry = {
  id: string;
  at: string; // ISO
  user: string;
  cats: JournalCat[];
  tag: string; // « Compte », « Document », « Accès », « Échec »
  tagCls: string; // classe CSS de l’étiquette
  action: string;
  detail: string;
  ip: string;
};
