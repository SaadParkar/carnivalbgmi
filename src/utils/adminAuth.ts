export const DEFAULT_ADMIN_ID = 'carnivaladmin';
export const ADMIN_AUTH_EMAIL_DOMAIN = 'coreegin.com';
export const DESK_ADMIN_EMAIL = `${DEFAULT_ADMIN_ID}@${ADMIN_AUTH_EMAIL_DOMAIN}`;

/**
 * Resolves a manual admin username (e.g. "carnivaladmin") or full email
 * into the Firebase Auth email identifier without hardcoding any secrets.
 */
export function resolveAdminLoginEmail(rawIdentifier: string): string {
  const cleaned = rawIdentifier.trim().toLowerCase();
  if (!cleaned) return '';
  if (cleaned.includes('@')) return cleaned;
  return `${cleaned}@${ADMIN_AUTH_EMAIL_DOMAIN}`;
}

export function formatAdminDisplayId(email: string | null | undefined): string {
  if (!email) return '';
  const suffix = `@${ADMIN_AUTH_EMAIL_DOMAIN}`;
  return email.toLowerCase().endsWith(suffix)
    ? email.slice(0, email.length - suffix.length)
    : email;
}
