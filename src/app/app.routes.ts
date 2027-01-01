import { Route } from '@angular/router';
import { FullComponent } from '@matdash/layouts/full/full.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { authGuard } from '@core/auth/auth.guard';
import { permissionGuard } from '@core/auth/permission.guard';
import { passwordChangeGuard } from '@core/auth/password-change.guard';
import { platformAdminGuard } from '@core/auth/platform-admin.guard';

export const appRoutes: Route[] = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'auth/login',
    loadComponent: () =>
      import('./pages/auth/login/login.component').then(m => m.LoginComponent),
  },
  {
    path: 'auth/register',
    loadComponent: () =>
      import('./pages/empresa/empresa-register/empresa-register.component').then(
        m => m.EmpresaRegisterComponent
      ),
  },
  {
    path: 'auth/forgot-password',
    loadComponent: () =>
      import('./pages/auth/forgot-password/forgot-password.component').then(m => m.ForgotPasswordComponent),
  },
  {
    path: 'auth/reset-password',
    loadComponent: () =>
      import('./pages/auth/reset-password/reset-password.component').then(m => m.ResetPasswordComponent),
  },
  {
    path: 'legal/terminos',
    data: { documento: 'terminos' },
    loadComponent: () => import('./pages/legal/legal-page.component').then(m => m.LegalPageComponent),
  },
  {
    path: 'legal/privacidad',
    data: { documento: 'privacidad' },
    loadComponent: () => import('./pages/legal/legal-page.component').then(m => m.LegalPageComponent),
  },
  {
    path: '',
    component: FullComponent,
    canActivate: [authGuard],
    // Each child is checked against ROUTE_PERMISSIONS (core/auth/route-permissions.ts)
    canActivateChild: [passwordChangeGuard, permissionGuard],
    children: [
      {
        path: 'dashboard',
        component: DashboardComponent,
      },
      {
        path: 'cambiar-clave',
        loadComponent: () =>
          import('./pages/cambiar-clave/cambiar-clave.component').then(m => m.CambiarClaveComponent),
      },
      // Administración
      {
        path: 'sucursales',
        loadChildren: () =>
          import('./pages/sucursales/sucursales.routes').then(m => m.SUCURSALES_ROUTES),
      },
      {
        path: 'empresas',
        loadChildren: () =>
          import('./pages/empresa/empresa.routes').then(m => m.EMPRESA_ROUTES),
      },
      {
        path: 'empleados',
        loadChildren: () =>
          import('./pages/empleados/empleados.routes').then(m => m.EMPLEADOS_ROUTES),
      },
      {
        path: 'roles',
        loadChildren: () =>
          import('./pages/roles/roles.routes').then(m => m.ROLES_ROUTES),
      },
      {
        path: 'cuentas',
        loadChildren: () =>
          import('./pages/seguridad/cuentas.routes').then(m => m.CUENTAS_ROUTES),
      },
      {
        path: 'configuracion-pago',
        canActivate: [platformAdminGuard],
        loadComponent: () =>
          import('./pages/plataforma/configuracion-pago/configuracion-pago.component').then(
            m => m.ConfiguracionPagoComponent,
          ),
      },
      // Catálogos
      {
        path: 'unidades-medida',
        loadChildren: () =>
          import('./pages/unidades-medida/unidades-medida.routes').then(m => m.UNIDADES_MEDIDA_ROUTES),
      },
      {
        path: 'jerarquias',
        loadChildren: () =>
          import('./pages/jerarquias/jerarquias.routes').then(m => m.JERARQUIAS_ROUTES),
      },
      {
        path: 'citas',
        loadChildren: () => import('./pages/citas/citas.routes').then(m => m.CITAS_ROUTES),
      },
      {
        path: 'catalogo-servicios',
        loadChildren: () =>
          import('./pages/catalogo-servicios/catalogo-servicios.routes').then(m => m.CATALOGO_SERVICIOS_ROUTES),
      },
      {
        path: 'laboratorios',
        loadChildren: () =>
          import('./pages/laboratorios/laboratorios.routes').then(m => m.LABORATORIOS_ROUTES),
      },
      {
        path: 'ingredientes-activos',
        loadChildren: () =>
          import('./pages/ingredientes-activos/ingredientes-activos.routes').then(m => m.INGREDIENTES_ACTIVOS_ROUTES),
      },
      {
        path: 'medicamentos',
        loadChildren: () =>
          import('./pages/medicamentos/medicamentos.routes').then(m => m.MEDICAMENTOS_ROUTES),
      },
      {
        path: 'presentaciones-venta',
        loadChildren: () =>
          import('./pages/presentaciones-venta/presentaciones-venta.routes').then(
            m => m.PRESENTACIONES_VENTA_ROUTES,
          ),
      },
      {
        path: 'formulaciones-clinicas',
        loadChildren: () =>
          import('./pages/formulaciones-clinicas/formulaciones-clinicas.routes').then(
            m => m.FORMULACIONES_CLINICAS_ROUTES,
          ),
      },
      {
        path: 'proveedores',
        loadChildren: () =>
          import('./pages/proveedores/proveedores.routes').then(m => m.PROVEEDORES_ROUTES),
      },
      {
        path: 'aseguradoras',
        loadChildren: () =>
          import('./pages/aseguradoras/aseguradoras.routes').then(m => m.ASEGURADORAS_ROUTES),
      },
      // Inventario
      {
        path: 'cuentas-por-pagar',
        loadChildren: () => import('./pages/cuentas-por-pagar/cuentas-por-pagar.routes').then(m => m.CUENTAS_POR_PAGAR_ROUTES),
      },
      {
        path: 'compras',
        loadChildren: () => import('./pages/compras/compras.routes').then(m => m.COMPRAS_ROUTES),
      },
      {
        path: 'transferencias',
        loadChildren: () => import('./pages/transferencias/transferencias.routes').then(m => m.TRANSFERENCIAS_ROUTES),
      },
      {
        path: 'lotes',
        loadChildren: () => import('./pages/lotes/lotes.routes').then(m => m.LOTES_ROUTES),
      },
      {
        path: 'stock-por-sucursal',
        loadChildren: () =>
          import('./pages/stock-por-sucursal/stock-por-sucursal.routes').then(
            m => m.STOCK_POR_SUCURSAL_ROUTES,
          ),
      },
      // Punto de Venta
      {
        path: 'sesiones-caja',
        loadChildren: () =>
          import('./pages/sesiones-caja/sesiones-caja.routes').then(m => m.SESIONES_CAJA_ROUTES),
      },
      {
        path: 'pos',
        loadChildren: () =>
          import('./pages/pos/pos.routes').then(m => m.POS_ROUTES),
      },
      {
        path: 'devoluciones',
        loadChildren: () =>
          import('./pages/devoluciones/devoluciones.routes').then(m => m.DEVOLUCIONES_ROUTES),
      },
      // Pacientes & Atención
      {
        path: 'pacientes',
        loadChildren: () =>
          import('./pages/pacientes/pacientes.routes').then(m => m.PACIENTES_ROUTES),
      },
      {
        path: 'profesionales-salud',
        loadChildren: () =>
          import('./pages/profesionales-salud/profesionales-salud.routes').then(m => m.PROFESIONALES_SALUD_ROUTES),
      },
      {
        path: 'recetas-medicas',
        loadChildren: () =>
          import('./pages/recetas-medicas/recetas-medicas.routes').then(m => m.RECETAS_MEDICAS_ROUTES),
      },
      // DIGEMID
      {
        path: 'digemid-catalogo',
        loadChildren: () =>
          import('./pages/digemid-catalogo/digemid-catalogo.routes').then(m => m.DIGEMID_CATALOGO_ROUTES),
      },
      {
        path: 'cuarentena',
        loadChildren: () =>
          import('./pages/cuarentena/cuarentena.routes').then(m => m.CUARENTENA_ROUTES),
      },
      // SUNAT
      {
        path: 'series-fiscales',
        loadChildren: () =>
          import('./pages/series-fiscales/series-fiscales.routes').then(m => m.SERIES_FISCALES_ROUTES),
      },
      // Sistema
      {
        path: 'auditoria',
        loadChildren: () =>
          import('./pages/auditoria/auditoria.routes').then(m => m.AUDITORIA_ROUTES),
      },
    ],
  },
  {
    path: '**',
    redirectTo: 'dashboard',
  },
];
