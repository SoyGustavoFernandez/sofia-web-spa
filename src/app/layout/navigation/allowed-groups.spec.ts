import { allowedGroups } from './allowed-groups';
import { NavGroup } from './nav.model';

describe('allowedGroups', () => {
  const groups: NavGroup[] = [
    {
      caption: 'home',
      items: [{ label: 'dashboard', icon: 'i', route: '/dashboard' }],
    },
    {
      caption: 'admin',
      items: [
        { label: 'sucursales', icon: 'i', route: '/sucursales' },
        { label: 'roles', icon: 'i', route: '/roles' },
      ],
    },
    { caption: 'pos', items: [{ label: 'pos', icon: 'i', route: '/pos' }] },
  ];

  it('hides forbidden screens and drops the sections left empty', () => {
    const allowed = new Set(['/dashboard', '/sucursales']);

    const result = allowedGroups(groups, route => allowed.has(route));

    expect(result.map(g => g.caption)).toEqual(['home', 'admin']);
    expect(result[1].items.map(i => i.route)).toEqual(['/sucursales']);
  });

  it('keeps everything when the user can open every screen', () => {
    expect(allowedGroups(groups, () => true)).toEqual(groups);
  });

  it('does not change the original list', () => {
    allowedGroups(groups, () => false);

    expect(groups[1].items.length).toBe(2);
  });
});
