import { allowedGroups } from '@layout/navigation/allowed-groups';
import { NAV_GROUPS } from '@layout/navigation/nav-groups';
import { NavGroup } from '@layout/navigation/nav.model';
import { ROUTE_PERMISSIONS, grantsPermission, isPlatformRoute, routeModule } from '@core/auth/route-permissions';
import { appRoutes } from '../../../app.routes';
import { buildMenuPreview } from './menu-preview';

// Screens every signed-in user may open, so they need no permission mapping
const OPEN_ROUTES = ['/dashboard'];

// Same rule as the sidebar for a company user, who is never the platform operator
function canOpenWith(permisos: { modulo: string; accion: string }[]): (route: string) => boolean {
  return route => {
    if (isPlatformRoute(route)) return false;
    const modulo = routeModule(route);
    return !modulo || grantsPermission(['Cajero'], permisos, modulo);
  };
}

describe('buildMenuPreview', () => {
  const groups: NavGroup[] = [
    { caption: 'cap.home', items: [{ label: 'nav.dashboard', icon: 'i', route: '/dashboard' }] },
    {
      caption: 'cap.pos',
      items: [
        { label: 'nav.sesionesCaja', icon: 'i', route: '/sesiones-caja' },
        { label: 'nav.ventas', icon: 'i', route: '/pos' },
      ],
    },
  ];

  it('keeps every screen of every group and flags the ones the role cannot open', () => {
    const preview = buildMenuPreview(groups, route => route !== '/pos');

    expect(preview).toEqual([
      { label: 'cap.home', items: [{ label: 'nav.dashboard', route: '/dashboard', visible: true }] },
      {
        label: 'cap.pos',
        items: [
          { label: 'nav.sesionesCaja', route: '/sesiones-caja', visible: true },
          { label: 'nav.ventas', route: '/pos', visible: false },
        ],
      },
    ]);
  });

  it('leaves out the screens still to come', () => {
    const soon: NavGroup[] = [{ caption: 'cap', items: [{ label: 'nav.x', icon: 'i', route: '/x', soon: true }] }];

    expect(buildMenuPreview(soon, () => true)).toEqual([{ label: 'cap', items: [] }]);
  });
});

describe('menu preview over the real sidebar', () => {
  const previewRoutes = buildMenuPreview(NAV_GROUPS, () => true).flatMap(g => g.items.map(i => i.route));

  it('lists only routes that exist in the app, so the preview never shows a screen the user cannot reach', () => {
    const shell = appRoutes.find(r => r.canActivateChild?.length);
    const appPaths = (shell?.children ?? []).map(r => `/${r.path ?? ''}`);

    expect(previewRoutes.length).toBeGreaterThan(0);
    expect(previewRoutes.filter(route => !appPaths.includes(route))).toEqual([]);
  });

  it('maps every listed route except the open ones to a permission module', () => {
    const unmapped = previewRoutes.filter(route => !OPEN_ROUTES.includes(route) && !ROUTE_PERMISSIONS[route.slice(1)]);

    expect(unmapped).toEqual([]);
  });

  it('leaves out platform screens, which the sidebar lists but no company role can grant', () => {
    const sidebarRoutes = NAV_GROUPS.flatMap(g => g.items.map(i => i.route));

    expect(sidebarRoutes).toContain('/configuracion-pago');
    expect(previewRoutes).not.toContain('/configuracion-pago');
  });

  it('gives every group and screen the translation key the sidebar renders', () => {
    const preview = buildMenuPreview(NAV_GROUPS, () => true);

    expect(preview.every(g => g.label.startsWith('breadcrumbs.'))).toBeTrue();
    expect(preview.flatMap(g => g.items).every(i => i.label.startsWith('nav.'))).toBeTrue();
  });

  it('flags as visible exactly the screens the sidebar lists for the same permissions', () => {
    const canOpen = canOpenWith([
      { modulo: 'Ventas', accion: 'Leer' },
      { modulo: 'POS', accion: 'AperturarCaja' },
      { modulo: 'pacientes', accion: 'leer' },
      { modulo: 'Inventarios', accion: 'Crear' },
    ]);

    const visibleInPreview = buildMenuPreview(NAV_GROUPS, canOpen).flatMap(g => g.items.filter(i => i.visible).map(i => i.route));
    const listedInSidebar = allowedGroups(NAV_GROUPS, canOpen).flatMap(g => g.items.map(i => i.route));

    expect(visibleInPreview).toEqual(['/dashboard', '/pos', '/pacientes']);
    expect(visibleInPreview).toEqual(listedInSidebar);
  });
});
