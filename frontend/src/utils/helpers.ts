import type { AdminUser, ArchiveDoc, CoverClass, UserStatus } from './types';
import { daysLeft, parseDisplayDate } from './dates';
import { fold } from './text';

export { fold };

/** Nombre d’entrées « [n] » dans le champ refs. */
export function countRefs(text: string): number {
  const m = String(text || '').match(/^\s*\[\d+\]/gm);
  return m ? m.length : 0;
}

/** « Pr X, Dr Y +1 » quand il y a plus de `max` auteurs. */
export function authorsLine(authors: string[], max = 2): string {
  if (authors.length <= max) return authors.join(', ');
  return authors.slice(0, max).join(', ') + ' +' + (authors.length - max);
}

export function docTime(d: ArchiveDoc): number {
  return parseDisplayDate(d.date)?.getTime() ?? 0;
}

export function sortByDateDesc(docs: ArchiveDoc[]): ArchiveDoc[] {
  return [...docs].sort((a, b) => docTime(b) - docTime(a));
}

/** Années distinctes, de la plus récente à la plus ancienne. */
export function yearsOf(docs: ArchiveDoc[]): number[] {
  return Array.from(new Set(docs.map((d) => d.year))).sort((a, b) => b - a);
}

export function groupByYear(docs: ArchiveDoc[]): { year: number; docs: ArchiveDoc[] }[] {
  return yearsOf(docs).map((year) => ({ year, docs: sortByDateDesc(docs.filter((d) => d.year === year)) }));
}

/** Recherche multi-termes (titre, auteurs, superviseurs, description). */
export function matchesQuery(d: ArchiveDoc, q: string): boolean {
  const terms = fold(q).split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const hay = fold([d.title, d.authors.join(' '), d.supervisors.join(' '), d.desc].join(' '));
  return terms.every((t) => hay.includes(t));
}

export const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

const SMALL = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'un', 'une', 'et', 'en', 'sur', 'au', 'aux', 'a']);

/** Initiales (2 lettres) à partir du titre. */
export function computeInitials(title: string): string {
  const words = title
    .replace(/[’']/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter((w) => w && !SMALL.has(fold(w)) && !/^[dl]$/i.test(w));
  if (!words.length) return '??';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export function pickCover(index: number): CoverClass {
  return (['c1', 'c2', 'c3'] as const)[index % 3];
}

export function makeDocId(title: string, existing: ArchiveDoc[]): string {
  const base =
    fold(title)
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'document';
  let id = base;
  let i = 2;
  while (existing.some((d) => d.id === id)) id = `${base}-${i++}`;
  return id;
}

export function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1).replace('.', ',') + ' Mo';
  return Math.max(1, Math.round(bytes / 1024)) + ' Ko';
}

/** Statut d’un compte (calculé : l’accès est bloqué automatiquement à l’échéance). */
export const EXPIRING_THRESHOLD_DAYS = 30;

export function userStatus(u: AdminUser, now: Date = new Date()): UserStatus {
  if (u.disabled) return 'disabled';
  if (!u.validUntil) return 'active';
  const left = daysLeft(u.validUntil, now);
  if (left < 0) return 'expired';
  if (left <= EXPIRING_THRESHOLD_DAYS) return 'expiring';
  return 'active';
}
