import { NavItem } from './nav-item/nav-item';

export const navItems: NavItem[] = [
  {
    id: 1,
    name: 'Principal',
    children: [
      { navCap: 'breadcrumbs.home' },
      {
        displayName: 'nav.dashboard',
        iconName: 'solar:widget-add-line-duotone',
        route: '/dashboard',
      },
    ],
  },
  {
    id: 2,
    name: 'Administración',
    children: [
      { navCap: 'breadcrumbs.administracion' },
      {
        displayName: 'nav.empresa',
        iconName: 'solar:buildings-line-duotone',
        route: '/empresas',
      },
      {
        displayName: 'nav.sucursales',
        iconName: 'solar:shop-2-line-duotone',
        route: '/sucursales',
      },
      {
        displayName: 'nav.empleados',
        iconName: 'solar:users-group-rounded-line-duotone',
        route: '/empleados',
      },
      {
        displayName: 'nav.rolesPermisos',
        iconName: 'solar:lock-keyhole-line-duotone',
        route: '/roles',
      },
      {
        displayName: 'nav.cuentasUsuario',
        iconName: 'solar:user-id-line-duotone',
        route: '/cuentas',
      },
      {
        displayName: 'nav.configuracionPago',
        iconName: 'solar:qr-code-line-duotone',
        route: '/configuracion-pago',
      },
    ],
  },
  {
    id: 3,
    name: 'Catálogos',
    children: [
      { navCap: 'breadcrumbs.catalogos' },
      {
        displayName: 'nav.unidadesMedida',
        iconName: 'solar:ruler-line-duotone',
        route: '/unidades-medida',
      },
      {
        displayName: 'nav.jerarquiasUom',
        iconName: 'solar:sort-vertical-line-duotone',
        route: '/jerarquias',
      },
      {
        displayName: 'nav.laboratorios',
        iconName: 'solar:test-tube-line-duotone',
        route: '/laboratorios',
      },
      {
        displayName: 'nav.ingredientesActivos',
        iconName: 'solar:atom-line-duotone',
        route: '/ingredientes-activos',
      },
      {
        displayName: 'nav.medicamentos',
        iconName: 'solar:pill-line-duotone',
        route: '/medicamentos',
      },
      {
        displayName: 'nav.presentacionesVenta',
        iconName: 'solar:tag-price-line-duotone',
        route: '/presentaciones-venta',
      },
      {
        displayName: 'nav.formulacionesClinicas',
        iconName: 'solar:test-tube-minimalistic-line-duotone',
        route: '/formulaciones-clinicas',
      },
      {
        displayName: 'nav.proveedores',
        iconName: 'solar:shop-line-duotone',
        route: '/proveedores',
      },
      {
        displayName: 'nav.aseguradoras',
        iconName: 'solar:shield-user-line-duotone',
        route: '/aseguradoras',
      },
      {
        displayName: 'nav.catalogoServicios',
        iconName: 'solar:calendar-mark-line-duotone',
        route: '/catalogo-servicios',
      },
    ],
  },
  {
    id: 4,
    name: 'Inventario',
    children: [
      { navCap: 'breadcrumbs.inventario' },
      {
        displayName: 'nav.compras',
        iconName: 'solar:cart-large-2-line-duotone',
        route: '/compras',
      },
      {
        displayName: 'nav.cuentasPorPagar',
        iconName: 'solar:wallet-money-line-duotone',
        route: '/cuentas-por-pagar',
      },
      {
        displayName: 'nav.lotes',
        iconName: 'solar:box-line-duotone',
        route: '/lotes',
      },
      {
        displayName: 'nav.stockPorSucursal',
        iconName: 'solar:checklist-minimalistic-line-duotone',
        route: '/stock-por-sucursal',
      },
      {
        displayName: 'nav.transferencias',
        iconName: 'solar:transfer-horizontal-line-duotone',
        route: '/transferencias',
      },
    ],
  },
  {
    id: 5,
    name: 'Punto de Venta',
    children: [
      { navCap: 'breadcrumbs.puntoVenta' },
      {
        displayName: 'nav.sesionesCaja',
        iconName: 'solar:cash-out-line-duotone',
        route: '/sesiones-caja',
      },
      {
        displayName: 'nav.ventas',
        iconName: 'solar:bill-list-line-duotone',
        route: '/pos',
      },
      {
        displayName: 'nav.devoluciones',
        iconName: 'solar:undo-left-round-line-duotone',
        route: '/devoluciones',
      },
    ],
  },
  {
    id: 7,
    name: 'Pacientes & Atención',
    children: [
      { navCap: 'breadcrumbs.pacientesAtencion' },
      {
        displayName: 'nav.pacientes',
        iconName: 'solar:user-line-duotone',
        route: '/pacientes',
      },
      {
        displayName: 'nav.profesionalesSalud',
        iconName: 'solar:stethoscope-line-duotone',
        route: '/profesionales-salud',
      },
      {
        displayName: 'nav.recetasMedicas',
        iconName: 'solar:document-text-line-duotone',
        route: '/recetas-medicas',
      },
      {
        displayName: 'nav.citas',
        iconName: 'solar:calendar-line-duotone',
        route: '/citas',
      },
    ],
  },
  {
    id: 8,
    name: 'DIGEMID',
    children: [
      { navCap: 'breadcrumbs.digemid' },
      {
        displayName: 'nav.catalogoDigemid',
        iconName: 'solar:shield-check-line-duotone',
        route: '/digemid-catalogo',
      },
      {
        displayName: 'nav.cuarentena',
        iconName: 'solar:shield-warning-line-duotone',
        route: '/cuarentena',
      },
    ],
  },
  {
    id: 9,
    name: 'SUNAT',
    children: [
      { navCap: 'breadcrumbs.sunat' },
      {
        displayName: 'nav.seriesFiscales',
        iconName: 'solar:bill-check-line-duotone',
        route: '/series-fiscales',
      },
    ],
  },
  {
    id: 10,
    name: 'Sistema',
    children: [
      { navCap: 'breadcrumbs.sistema' },
      {
        displayName: 'nav.auditoria',
        iconName: 'solar:document-text-line-duotone',
        route: '/auditoria',
      },
    ],
  },
];
