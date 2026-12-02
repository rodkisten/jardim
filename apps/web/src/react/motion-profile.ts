/** Path-based presentation only: no persisted or duplicated router state. */
export function routeMotionProfile(pathname: string) {
  const segment = pathname.split('/')[1];
  switch (segment) {
    case 'astro':
      return 'celestial';
    case 'faith':
      return 'contemplative';
    case 'diary':
    case 'memories':
      return 'organic';
    case 'herbarium':
      return 'delicate';
    case 'insights':
      return 'rhythmic';
    default:
      return 'default';
  }
}
