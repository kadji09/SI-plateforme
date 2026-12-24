import { fold } from './text';

const ABBR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const FULL = [
  'janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin',
  'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre',
];

const pad = (n: number) => String(n).padStart(2, '0');

/** « 14 mai 2026 » / « 19 janv. 2026 » → Date (ou null). */
export function parseDisplayDate(s: string): Date | null {
  const m = String(s).match(/(\d{1,2})\s+(\S+)\s+(\d{4})/);
  if (!m) return null;
  const key = fold(m[2]).replace('.', '');
  if (key.length < 3) return null;
  const mi = FULL.findIndex((f) => f.startsWith(key));
  if (mi < 0) return null;
  return new Date(Number(m[3]), mi, Number(m[1]));
}

/** « 14/05/2026 » → Date valide (ou null). */
export function parseSlashDate(s: string): Date | null {
  const m = String(s).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  if (d.getFullYear() !== Number(m[3]) || d.getMonth() !== Number(m[2]) - 1 || d.getDate() !== Number(m[1])) return null;
  return d;
}

export const toSlash = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
export const toDisplay = (d: Date) => `${pad(d.getDate())} ${ABBR[d.getMonth()]} ${d.getFullYear()}`;
export const toIsoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function displayToSlash(s: string): string {
  const d = parseDisplayDate(s);
  return d ? toSlash(d) : s;
}
export function slashToDisplay(s: string): string {
  const d = parseSlashDate(s);
  return d ? toDisplay(d) : s;
}

/** « yyyy-mm-dd » → fin de journée locale. */
export function endOfIsoDay(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d, 23, 59, 59);
}

export function isoToSlash(iso: string): string {
  return toSlash(endOfIsoDay(iso));
}

export function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

export function addMonths(d: Date, n: number): Date {
  const r = new Date(d);
  const day = r.getDate();
  r.setMonth(r.getMonth() + n);
  if (r.getDate() !== day) r.setDate(0); // 31 janv. + 1 mois → fin février
  return r;
}

/** ISO complet → « 08/12/2026 10:03 ». */
export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return `${toSlash(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Jours calendaires restants avant la date d’échéance (incluse). */
export function daysLeft(validUntilIso: string, now: Date = new Date()): number {
  const expiryDay = endOfIsoDay(validUntilIso);
  expiryDay.setHours(0, 0, 0, 0);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((expiryDay.getTime() - today.getTime()) / 86400000);
}
