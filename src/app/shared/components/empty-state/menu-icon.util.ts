import { navItems } from '@matdash/layouts/full/vertical/sidebar/sidebar-data';
import { NavItem } from '@matdash/layouts/full/vertical/sidebar/nav-item/nav-item';

// The icon the sidebar shows for a route, so a screen never draws a different one from its menu entry
export function menuIcon(route: string, items: NavItem[] = navItems): string | null {
  for (const item of items) {
    if (item.route === route) return item.iconName ?? null;
    const nested = item.children ? menuIcon(route, item.children) : null;
    if (nested) return nested;
  }
  return null;
}
