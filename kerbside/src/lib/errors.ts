const MESSAGES: Record<string, string> = {
  NO_CAR: "There's no car in this picture. Try one with the whole car in frame.",
  NOT_REAL: 'That looks like a toy, drawing or game. Only real cars count.',
  UNCLEAR: "Can't make out the model. Get closer, or try a front or rear three-quarter angle.",
  SCAN_LIMIT: "You've used all your scans for today. They free up again over the next 24 hours.",
  DUPLICATE_CAR: 'This car is already in your garage.',
  SCAN_NOT_FOUND: 'This scan has already been used. Scan the car again.',
  BAD_PHOTO: "The photo didn't upload properly. Try again.",
  SERVER_ERROR: 'The car scanner had a problem. Wait a moment and try again.',
  SIGNED_OUT: 'Your session ended. Sign in again.',
  USER_NOT_FOUND: 'No one has that username. Check the spelling.',
  THATS_YOU: "That's your own username.",
  BAD_CODE: 'No group uses that code. Check it with whoever sent it.',
  NOT_ALLOWED: "You can't do that in this group.",
  profiles_username_key: 'That username is taken. Pick another.',
  profiles_username_check: 'Usernames are 3–20 characters: a–z, 0–9 and _.',
  'Invalid login credentials': "That email and password don't match an account.",
  'Email not confirmed': 'Open the link we emailed you, then sign in.',
  'Network request failed': "Can't connect. Check your internet and try again.",
  'Failed to fetch': "Can't connect. Check your internet and try again.",
  'Failed to send a request': "Can't connect. Check your internet and try again.",
};

export function explain(error: unknown): string {
  const raw = (error as { message?: string } | null)?.message ?? String(error);
  const known = Object.keys(MESSAGES).find((k) => raw.includes(k));
  return known ? MESSAGES[known] : raw || 'Something went wrong. Try again.';
}
