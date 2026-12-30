const technicalRoutes = [
  "/dashboard",
  "/actividad-operativa",
  "/mi-jornada",
  "/calendario",
  "/operacion-rapida",
  "/sincronizacion",
  "/roles",
  "/campo",
  "/intervenciones",
  "/recepciones",
  "/operacion-diaria",
  "/solicitudes",
  "/proyectos",
  "/proveedores",
  "/unidades",
  "/discos",
  "/ubicaciones-discos",
  "/captura-rapida",
  "/inventario",
  "/revisiones",
  "/revisiones/nueva",
  "/alertas",
  "/trazabilidad",
  "/incidencias",
  "/reemplazos",
  "/grabadores",
  "/refacciones",
  "/ordenes",
  "/movimientos",
  "/riesgos",
  "/activos",
  "/reportes/operativos",
  "/reportes/tecnicos",
  "/asistente-tecnico",
];

const managerRoutes = [
  "/dashboard",
  "/actividad-operativa",
  "/reportes/ejecutivos",
  "/reportes/tecnicos",
  "/reportes/semanales",
  "/reportes/exportaciones",
];

export const roleRoutes: Record<string, ReadonlySet<string>> = {
  Tecnico: new Set(technicalRoutes),
  Auxiliar: new Set([
    "/auxiliar",
    "/mi-jornada",
    "/calendario",
    "/operacion-rapida",
    "/sincronizacion",
    "/auxiliar/inspecciones",
    "/auxiliar/actividad",
    "/auxiliar/correcciones",
    "/operacion-diaria",
    "/actividad-operativa",
    "/captura-rapida",
    "/ubicaciones-discos",
  ]),
  Coordinador: new Set([
    ...technicalRoutes,
    "/autorizaciones",
    "/auditoria",
    "/usuarios",
    "/solicitudes-correccion",
    "/inteligencia-operativa",
    "/reportes/ejecutivos",
    "/reportes/exportaciones",
  ]),
  Jefe: new Set([
    ...technicalRoutes,
    "/autorizaciones",
    "/auditoria",
    "/usuarios",
    "/inteligencia-operativa",
    "/integridad",
    "/terminales",
    "/reportes/ejecutivos",
    "/reportes/exportaciones",
  ]),
  Gerente: new Set(managerRoutes),
  Supervisor: new Set([
    ...technicalRoutes,
    "/autorizaciones",
    "/control-corporativo",
    "/inteligencia-operativa",
    "/integridad",
    "/terminales",
    "/reportes/ejecutivos",
    "/reportes/exportaciones",
  ]),
  Consulta: new Set([
    "/dashboard",
    "/actividad-operativa",
    "/sincronizacion",
    "/roles",
    "/inventario",
    "/ubicaciones-discos",
    "/terminales",
    "/trazabilidad",
  ]),
};

export const roleHomePaths: Record<string, string> = {
  Auxiliar: "/auxiliar",
};

export function isRouteAllowedForRole(role: string, pathname: string) {
  const allowedRoutes = roleRoutes[role];
  if (role === "Administrador") return true;
  if (allowedRoutes?.has(pathname) === true) return true;
  if (pathname.startsWith("/terminales/") && allowedRoutes?.has("/terminales") === true) return true;
  if (pathname.startsWith("/expedientes/disco/") && allowedRoutes?.has("/discos") === true) return true;
  if (pathname.startsWith("/expedientes/unidad/") && allowedRoutes?.has("/unidades") === true) return true;
  if (pathname === "/autorizaciones" && allowedRoutes?.has("/autorizaciones") === true) return true;
  return false;
}

export function canSearchAssetsForRole(role: string) {
  return isRouteAllowedForRole(role, "/discos");
}

export function canUseWorkspaceSearchForRole(role: string) {
  return role === "Administrador" || Object.prototype.hasOwnProperty.call(roleRoutes, role);
}
