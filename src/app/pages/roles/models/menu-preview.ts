import { isPlatformRoute } from '@core/auth/route-permissions';
import { NavGroup } from '@layout/navigation/nav.model';

export interface MenuPreviewItem {
  label: string;
  route: string;
  visible: boolean;
}

export interface MenuPreviewGroup {
  label: string;
  items: MenuPreviewItem[];
}

// Built from the side menu definition so the preview cannot drift from the real menu; hidden screens stay listed as off.
export function buildMenuPreview(groups: readonly NavGroup[], canOpen: (route: string) => boolean): MenuPreviewGroup[] {
  return groups.map(({ caption, items }) => ({
    label: caption,
    // Platform screens and the ones still to come are left out: no role can grant them
    items: items
      .filter(({ route, soon }) => !soon && !isPlatformRoute(route))
      .map(({ label, route }) => ({ label, route, visible: canOpen(route) })),
  }));
}
