import { NavGroup } from './nav.model';

// Screens of the side menu, in the order they are shown; captions and labels are translation keys
export const NAV_GROUPS: readonly NavGroup[] = [
  {
    caption: 'breadcrumbs.home',
    items: [
      {
        label: 'nav.dashboard',
        icon: 'solar:widget-add-line-duotone',
        route: '/dashboard',
      },
    ],
  },
  {
    caption: 'breadcrumbs.administracion',
    items: [
      {
        label: 'nav.empresa',
        icon: 'solar:buildings-line-duotone',
        route: '/empresas',
      },
      {
        label: 'nav.sucursales',
        icon: 'solar:shop-2-line-duotone',
        route: '/sucursales',
      },
      {
        label: 'nav.empleados',
        icon: 'solar:users-group-rounded-line-duotone',
        route: '/empleados',
      },
      {
        label: 'nav.rolesPermisos',
        icon: 'solar:lock-keyhole-line-duotone',
        route: '/roles',
      },
      {
        label: 'nav.cuentasUsuario',
        icon: 'solar:user-id-line-duotone',
        route: '/cuentas',
      },
      {
        label: 'nav.configuracionPago',
        icon: 'solar:qr-code-line-duotone',
        route: '/configuracion-pago',
      },
    ],
  },
  {
    caption: 'breadcrumbs.catalogos',
    items: [
      {
        label: 'nav.unidadesMedida',
        icon: 'solar:ruler-line-duotone',
        route: '/unidades-medida',
      },
      {
        label: 'nav.jerarquiasUom',
        icon: 'solar:sort-vertical-line-duotone',
        route: '/jerarquias',
      },
      {
        label: 'nav.laboratorios',
        icon: 'solar:test-tube-line-duotone',
        route: '/laboratorios',
      },
      {
        label: 'nav.ingredientesActivos',
        icon: 'solar:atom-line-duotone',
        route: '/ingredientes-activos',
      },
      {
        label: 'nav.medicamentos',
        icon: 'solar:pill-line-duotone',
        route: '/medicamentos',
      },
      {
        label: 'nav.presentacionesVenta',
        icon: 'solar:tag-price-line-duotone',
        route: '/presentaciones-venta',
      },
      {
        label: 'nav.formulacionesClinicas',
        icon: 'solar:test-tube-minimalistic-line-duotone',
        route: '/formulaciones-clinicas',
      },
      {
        label: 'nav.proveedores',
        icon: 'solar:shop-line-duotone',
        route: '/proveedores',
      },
      {
        label: 'nav.aseguradoras',
        icon: 'solar:shield-user-line-duotone',
        route: '/aseguradoras',
      },
      {
        label: 'nav.catalogoServicios',
        icon: 'solar:calendar-mark-line-duotone',
        route: '/catalogo-servicios',
      },
    ],
  },
  {
    caption: 'breadcrumbs.inventario',
    items: [
      {
        label: 'nav.compras',
        icon: 'solar:cart-large-2-line-duotone',
        route: '/compras',
      },
      {
        label: 'nav.cuentasPorPagar',
        icon: 'solar:wallet-money-line-duotone',
        route: '/cuentas-por-pagar',
      },
      { label: 'nav.lotes', icon: 'solar:box-line-duotone', route: '/lotes' },
      {
        label: 'nav.stockPorSucursal',
        icon: 'solar:checklist-minimalistic-line-duotone',
        route: '/stock-por-sucursal',
      },
      {
        label: 'nav.transferencias',
        icon: 'solar:transfer-horizontal-line-duotone',
        route: '/transferencias',
      },
    ],
  },
  {
    caption: 'breadcrumbs.puntoVenta',
    items: [
      {
        label: 'nav.sesionesCaja',
        icon: 'solar:cash-out-line-duotone',
        route: '/sesiones-caja',
      },
      {
        label: 'nav.ventas',
        icon: 'solar:bill-list-line-duotone',
        route: '/pos',
      },
      {
        label: 'nav.devoluciones',
        icon: 'solar:undo-left-round-line-duotone',
        route: '/devoluciones',
      },
    ],
  },
  {
    caption: 'breadcrumbs.pacientesAtencion',
    items: [
      {
        label: 'nav.pacientes',
        icon: 'solar:user-line-duotone',
        route: '/pacientes',
      },
      {
        label: 'nav.profesionalesSalud',
        icon: 'solar:stethoscope-line-duotone',
        route: '/profesionales-salud',
      },
      {
        label: 'nav.recetasMedicas',
        icon: 'solar:document-text-line-duotone',
        route: '/recetas-medicas',
      },
      // Remove "soon" when LECTURA_RECETAS_IA is turned on
      {
        label: 'nav.escanearReceta',
        icon: 'solar:lock-keyhole-line-duotone',
        route: '/recetas-medicas/escanear',
        soon: true,
      },
      {
        label: 'nav.citas',
        icon: 'solar:calendar-line-duotone',
        route: '/citas',
      },
    ],
  },
  {
    caption: 'breadcrumbs.digemid',
    items: [
      {
        label: 'nav.catalogoDigemid',
        icon: 'solar:shield-check-line-duotone',
        route: '/digemid-catalogo',
      },
      {
        label: 'nav.cuarentena',
        icon: 'solar:shield-warning-line-duotone',
        route: '/cuarentena',
      },
    ],
  },
  {
    caption: 'breadcrumbs.sunat',
    items: [
      {
        label: 'nav.seriesFiscales',
        icon: 'solar:bill-check-line-duotone',
        route: '/series-fiscales',
      },
    ],
  },
  {
    caption: 'breadcrumbs.sistema',
    items: [
      {
        label: 'nav.auditoria',
        icon: 'solar:document-text-line-duotone',
        route: '/auditoria',
      },
    ],
  },
];
