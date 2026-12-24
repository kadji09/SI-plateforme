import type { AdminUser, JournalEntry } from './types';
import { addDays, toIsoDay } from './dates';

const now = new Date();
/** Échéances relatives à aujourd’hui, pour que la démo ressemble toujours aux maquettes. */
const iso = (days: number) => toIsoDay(addDays(now, days));

/**
 * Comptes simulés (mot de passe de démo des administrateurs : « admin »).
 * À remplacer par GET /api/admin/users et POST /api/auth/login.
 */
export const SEED_USERS: AdminUser[] = [
  // Super administrateur : après l’e-mail et le mot de passe, la connexion demande le numéro de téléphone ci-dessous
  // (modifiable ensuite depuis « Utilisateurs › Mon profil »).
  { id: 'u1', lastName: 'Kadji', firstName: 'Hurich', email: 'kadjihurich11@gmail.com', phone: '+237 6 00 00 00 00', role: 'super_admin', validUntil: null, disabled: false, password: 'Site2026' },
  { id: 'u2', lastName: 'Etoga', firstName: 'Marie', email: 'm.etoga@exemple.cm', phone: '+237 6 55 00 00 02', role: 'admin', validUntil: iso(87), disabled: false, password: 'admin' },
  { id: 'u3', lastName: 'Abena', firstName: 'Samuel', email: 's.abena@exemple.cm', phone: '+237 6 55 00 00 03', role: 'admin', validUntil: iso(12), disabled: false, password: 'admin' },
  { id: 'u4', lastName: 'Ndongo', firstName: 'Claire', email: 'c.ndongo@exemple.cm', phone: '+237 6 55 00 00 04', role: 'admin', validUntil: iso(90), disabled: false, password: 'admin' },
  { id: 'u5', lastName: 'Fouda', firstName: 'Kevin', email: 'k.fouda@exemple.cm', phone: '+237 6 55 00 00 05', role: 'admin', validUntil: iso(-8), disabled: false, password: 'admin' },
];

const ev = (
  id: string, at: string, user: string, cats: JournalEntry['cats'], tag: string, tagCls: string,
  action: string, detail: string, ip: string,
): JournalEntry => ({ id, at, user, cats, tag, tagCls, action, detail, ip });

/** Journal d’exemple (repris des maquettes). À remplacer par GET /api/admin/journal. */
export const SEED_JOURNAL: JournalEntry[] = [
  ev('j1', '2026-12-08T10:03:00', 'Hurich Kadji', ['account'], 'Compte', 'tag-test', 'Création d’admin', 'Claire Ndongo, validité 3 mois', '192.0.2.10'),
  ev('j2', '2026-12-08T09:52:00', 'Marie Etoga', ['doc'], 'Document', 'tag-pdf', 'Références modifiées', 'Actes du colloque sur l’énergie solaire : correction manuelle', '192.0.2.24'),
  ev('j3', '2026-12-08T09:47:00', 'Marie Etoga', ['doc'], 'Document', 'tag-pdf', 'Ajout', 'Actes du colloque sur l’énergie solaire', '192.0.2.24'),
  ev('j4', '2026-12-08T09:41:00', 'Marie Etoga', ['login'], 'Accès', 'tag-pptx', 'Connexion réussie', '—', '192.0.2.24'),
  ev('j5', '2026-12-08T08:58:00', 'c.ndongo@exemple.cm', ['login', 'fail'], 'Échec', 'tag-err', 'Connexion refusée', 'Mot de passe incorrect (3e tentative)', '198.51.100.7'),
  ev('j6', '2026-12-07T17:22:00', 'Hurich Kadji', ['account'], 'Compte', 'tag-test', 'Prolongation', 'Marie Etoga, +3 mois', '192.0.2.10'),
  ev('j7', '2026-12-07T16:05:00', 'Samuel Abena', ['doc'], 'Document', 'tag-pdf', 'Suppression', 'Annuaire des diplômés 2023', '192.0.2.31'),
  ev('j8', '2026-12-07T15:30:00', 'Samuel Abena', ['doc'], 'Document', 'tag-pdf', 'Modification', 'Guide de l’étudiant : lien de test ajouté', '192.0.2.31'),
  ev('j9', '2026-12-07T15:12:00', 'Samuel Abena', ['doc'], 'Document', 'tag-pdf', 'Modification', 'Guide de l’étudiant : auteurs et superviseur renseignés', '192.0.2.31'),
  ev('j10', '2026-12-07T14:12:00', 'Samuel Abena', ['login'], 'Accès', 'tag-pptx', 'Connexion réussie', '—', '192.0.2.31'),
  ev('j12', '2026-11-30T00:00:00', 'Système', ['account', 'fail'], 'Échec', 'tag-err', 'Compte expiré', 'Kevin Fouda, accès bloqué automatiquement', '—'),
];
