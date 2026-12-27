import { t } from './i18n';
import type { Strings } from './strings';

/** Text found in a raw error, and the message to show for it. */
const KNOWN: Record<string, keyof Strings['errors']> = {
  NO_CAR: 'noCar', NOT_REAL: 'notReal', UNCLEAR: 'unclear', SCAN_LIMIT: 'scanLimit',
  DUPLICATE_CAR: 'duplicate', SCAN_NOT_FOUND: 'scanUsed', BAD_PHOTO: 'badPhoto', SERVER_ERROR: 'server',
  SIGNED_OUT: 'signedOut', USER_NOT_FOUND: 'userNotFound', THATS_YOU: 'thatsYou', BAD_CODE: 'badCode',
  NOT_ALLOWED: 'notAllowed', profiles_username_key: 'usernameTaken', profiles_username_check: 'usernameRules',
  'Invalid login credentials': 'badLogin', 'Email not confirmed': 'unconfirmed', 'User already registered': 'emailTaken',
  REGISTRY_DOWN: 'registry', 'Token has expired or is invalid': 'badResetCode',
  'New password should be different': 'samePassword', 'Network request failed': 'offline', 'Failed to fetch': 'offline', 'Failed to send a request': 'offline',
};

export function explain(error: unknown): string {
  const raw = (error as { message?: string } | null)?.message ?? String(error);
  const known = Object.keys(KNOWN).find((k) => raw.includes(k));
  if (known) return t.errors[KNOWN[known]];
  console.warn(raw);
  return t.errors.unknown;
}
