import * as Application from 'expo-application';
import * as Updates from 'expo-updates';

/**
 * "1.0.0 · update Dec 26, 8:52 PM": the store version plus the over-the-air update it runs,
 * so testers can tell an update arrived (the store version doesn't change with one).
 * "built-in" while it still runs the bundle shipped in the store build.
 */
export function appVersionLabel(): string {
  const version = Application.nativeApplicationVersion ?? '';
  if (!Updates.isEnabled) return version;
  if (Updates.isEmbeddedLaunch || !Updates.createdAt) return `${version} · built-in`;
  const when = Updates.createdAt.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${version} · update ${when}`;
}
