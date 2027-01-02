import { NAV_GROUPS } from '@layout/navigation/nav-groups';

// The icon the side menu shows for a route, so a screen never draws a different one from its menu entry
export function menuIcon(route: string): string | null {
  return NAV_GROUPS.flatMap(group => group.items).find(item => item.route === route)?.icon ?? null;
}
