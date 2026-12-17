/**
 * Rewrites links the OS hands to the app before Expo Router matches them.
 *
 * Invite links from the website (Android App Links) look like
 * `https://doseberry.mdali.dev/invite#<token>`: the token is in the fragment so it never reaches
 * a server log. Expo Router doesn't route on fragments, so send those to `/invite/<token>`.
 * Anything else, including `doseberry://invite/<token>`, passes through unchanged.
 *
 * Matches `…/invite#<token>` and `…/invite/#<token>`, with or without scheme and host.
 */
const WEB_INVITE = /^(?:https?:\/\/[^/]+)?\/invite\/?#([A-Za-z0-9_-]{43})$/;

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  // Plain string matching: React Native's URL class doesn't implement every getter.
  const match = WEB_INVITE.exec(path.trim());
  return match ? `/invite/${match[1]}` : path;
}
