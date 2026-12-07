import { culturalLink } from '../../../utils/cultural-link';
import type { ActivityRecord } from './types';

export function githubRepository(url: string): string | undefined {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.replace(/^www\./, '') !== 'github.com') return undefined;
    const [owner, repo] = parsed.pathname.split('/').filter(Boolean);
    if (!owner || !repo) return undefined;
    if (
      [
        'settings',
        'orgs',
        'topics',
        'marketplace',
        'users',
        'search',
        'login',
        'notifications',
        'explore',
      ].includes(owner.toLowerCase())
    )
      return undefined;
    return (owner + '/' + repo).toLowerCase();
  } catch {
    return undefined;
  }
}

export function activityStackKey(item: ActivityRecord): string | undefined {
  if (!item.url) return undefined;
  const repository = githubRepository(item.url);
  if (item.product.toLowerCase() === 'youtube') {
    const video = culturalLink(item.url);
    return video?.provider === 'YouTube' ? video.href : undefined;
  }
  return repository
    ? 'github:' + repository
    : JSON.stringify([item.source, item.product, item.url]);
}
