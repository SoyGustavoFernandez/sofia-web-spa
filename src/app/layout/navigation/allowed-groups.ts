import { NavGroup } from './nav.model';

// Keeps the screens the user can open and drops the sections left empty
export function allowedGroups(
  groups: readonly NavGroup[],
  canOpen: (route: string) => boolean
): NavGroup[] {
  return groups.flatMap(({ caption, items }) => {
    const open = items.filter(item => canOpen(item.route));
    return open.length ? [{ caption, items: open }] : [];
  });
}
