export type DashboardMetricKey = "disks" | "incidents" | "overdueReviews" | "orders" | "recentReviews";
export type DashboardMetricTone = "blue" | "red" | "amber" | "violet";

export interface RoleShortcut {
  label: string;
  to: string;
  icon: string;
  description: string;
}

export interface RoleDashboardMetric {
  key: DashboardMetricKey;
  label: string;
  detail: string;
  tone: DashboardMetricTone;
}

export interface RoleWorkspace {
  eyebrow: string;
  title: string;
  description: string;
  dashboardTitle: string;
  dashboardDescription: string;
  metrics: RoleDashboardMetric[];
  showWorkQueue: boolean;
  shortcuts: RoleShortcut[];
}

export const roleWorkspaces: Record<string, RoleWorkspace> = {
  Administrador: {
    eyebrow: "Administración · Control nacional",
    title: "La operación, bajo control.",
    description: "Atiende primero las terminales, cuentas y alertas que requieren intervención administrativa.",
    dashboardTitle: "Comienza por aquí",
    dashboardDescription: "Gestiona el acceso, revisa la información y atiende las alertas de la red.",
    metrics: [
      { key: "disks", label: "Discos activos", detail: "Activos en tu alcance", tone: "blue" },
      { key: "incidents", label: "Incidencias abiertas", detail: "Pendientes de seguimiento", tone: "red" },
      { key: "orders", label: "Órdenes activas", detail: "Trabajos sin cerrar", tone: "violet" },
    ],
    showWorkQueue: true,
    shortcuts: [
      { label: "Terminales", to: "/terminales", icon: "⌖", description: "Consulta y administra los sitios de operación." },
      { label: "Usuarios", to: "/usuarios", icon: "♙", description: "Gestiona cuentas y perfiles de acceso." },
      { label: "Integridad", to: "/integridad", icon: "✓", description: "Detecta y revisa inconsistencias de datos." },
      { label: "Auditoría", to: "/auditoria", icon: "≡", description: "Rastrea cambios administrativos y operativos." },
      { label: "Sincronización", to: "/sincronizacion", icon: "↻", description: "Consulta colas locales del dispositivo actual." },
    ],
  },
  Coordinador: {
    eyebrow: "Coordinación · Seguimiento diario",
    title: "Coordina el trabajo pendiente.",
    description: "Revisa las operaciones del día y resuelve solicitudes que mantienen el trabajo en movimiento.",
    dashboardTitle: "Tu flujo de coordinación",
    dashboardDescription: "Da seguimiento a las operaciones, correcciones y ubicaciones que requieren atención.",
    metrics: [
      { key: "orders", label: "Órdenes activas", detail: "Trabajo pendiente", tone: "violet" },
      { key: "overdueReviews", label: "Revisiones vencidas", detail: "Requieren programación", tone: "amber" },
      { key: "incidents", label: "Incidencias abiertas", detail: "Pendientes de seguimiento", tone: "red" },
    ],
    showWorkQueue: true,
    shortcuts: [
      { label: "Operación diaria", to: "/operacion-diaria", icon: "⇄", description: "Revisa cambios de disco y movimientos D1/D2." },
      { label: "Correcciones", to: "/solicitudes-correccion", icon: "☷", description: "Resuelve solicitudes de corrección pendientes." },
      { label: "Ubicaciones", to: "/ubicaciones-discos", icon: "⌖", description: "Localiza discos y consulta su resguardo." },
      { label: "Asignar trabajo", to: "/campo", icon: "⌕", description: "Programa órdenes para personal activo de tu terminal." },
      { label: "Sincronización", to: "/sincronizacion", icon: "↻", description: "Revisa borradores locales antes de cerrar el turno." },
    ],
  },
  Tecnico: {
    eyebrow: "Técnico · Trabajo de campo",
    title: "Empieza por tu siguiente tarea.",
    description: "Escanea un equipo, registra el cambio realizado y deja cada intervención trazable.",
    dashboardTitle: "Tu siguiente paso",
    dashboardDescription: "Abre una tarea, registra una revisión o consulta un equipo. Cada acción queda vinculada a tu cuenta.",
    metrics: [
      { key: "orders", label: "Órdenes activas", detail: "Trabajo por completar", tone: "violet" },
      { key: "overdueReviews", label: "Revisiones vencidas", detail: "Equipos que requieren revisión", tone: "amber" },
      { key: "incidents", label: "Incidencias abiertas", detail: "Pendientes de atención", tone: "red" },
    ],
    showWorkQueue: true,
    shortcuts: [
      { label: "Escanear equipo", to: "/captura-rapida", icon: "⌗", description: "Busca un equipo por QR, etiqueta o serie." },
      { label: "Discos", to: "/discos", icon: "▤", description: "Consulta fichas, expedientes y trazabilidad." },
      { label: "Operación diaria", to: "/operacion-diaria", icon: "⇄", description: "Registra el intercambio de discos D1/D2." },
      { label: "Nueva revisión", to: "/revisiones/nueva", icon: "✓", description: "Captura lecturas y resultado de la revisión." },
      { label: "Intervenciones", to: "/intervenciones", icon: "◎", description: "Consulta y actualiza trabajos técnicos." },
      { label: "Sincronización", to: "/sincronizacion", icon: "↻", description: "Revisa el estado de capturas y borradores locales." },
    ],
  },
  Auxiliar: {
    eyebrow: "Auxiliar · Operación en terminal",
    title: "Tus herramientas para el turno.",
    description: "Consulta equipos, completa inspecciones y registra las actividades de tu terminal.",
    dashboardTitle: "Tus herramientas de turno",
    dashboardDescription: "Consulta equipos, completa inspecciones y deja tus actividades registradas.",
    metrics: [
      { key: "orders", label: "Trabajo pendiente", detail: "Actividad de tu terminal", tone: "violet" },
      { key: "overdueReviews", label: "Revisiones vencidas", detail: "Equipos que requieren atención", tone: "amber" },
      { key: "incidents", label: "Incidencias abiertas", detail: "En seguimiento", tone: "red" },
    ],
    showWorkQueue: false,
    shortcuts: [
      { label: "Operación diaria", to: "/operacion-diaria", icon: "⇄", description: "Registra los cambios de discos de tu turno." },
      { label: "Inspección", to: "/auxiliar/inspecciones", icon: "✓", description: "Completa la revisión física del equipo." },
      { label: "Escanear equipo", to: "/captura-rapida", icon: "⌗", description: "Consulta un disco sin modificar el inventario." },
      { label: "Sincronización", to: "/sincronizacion", icon: "↻", description: "Verifica los registros guardados en este dispositivo." },
    ],
  },
  Jefe: {
    eyebrow: "Jefe · Centro de mando departamental",
    title: "Ve la operación y decide dónde intervenir.",
    description: "Supervisa terminales, personal, activos y excepciones dentro de tu alcance departamental.",
    dashboardTitle: "Tu departamento en una sola vista",
    dashboardDescription: "Compara terminales, consulta actividad registrada y abre las alertas que requieren seguimiento.",
    metrics: [
      { key: "disks", label: "Discos activos", detail: "Activos visibles en tu alcance", tone: "blue" },
      { key: "incidents", label: "Incidencias abiertas", detail: "Requieren seguimiento", tone: "red" },
      { key: "orders", label: "Órdenes activas", detail: "Trabajo sin cerrar", tone: "violet" },
    ],
    showWorkQueue: true,
    shortcuts: [
      { label: "Situación de terminales", to: "/terminales", icon: "⌖", description: "Compara terminales y entra a su supervisión." },
      { label: "Personal y actividad", to: "/usuarios", icon: "♙", description: "Consulta el equipo y su actividad registrada." },
      { label: "Control de discos", to: "/discos", icon: "▤", description: "Revisa inventario, trayectoria y trazabilidad." },
      { label: "Incidencias", to: "/incidencias", icon: "!", description: "Atiende problemas, responsables y vencimientos." },
      { label: "Intervenciones", to: "/intervenciones", icon: "◎", description: "Supervisa trabajos técnicos y pendientes." },
    ],
  },
  Gerente: {
    eyebrow: "Gerencia · Resumen ejecutivo",
    title: "Actividad de las terminales de tu personal.",
    description: "Consulta únicamente un resumen ejecutivo de actividad dentro de las terminales a las que pertenece el personal supervisado.",
    dashboardTitle: "Resumen de actividad",
    dashboardDescription: "Indicadores y actividad registrados; sin operaciones técnicas ni acciones de captura.",
    metrics: [
      { key: "disks", label: "Discos activos", detail: "Activos en la red", tone: "blue" },
      { key: "incidents", label: "Incidencias abiertas", detail: "Requieren seguimiento", tone: "red" },
      { key: "orders", label: "Órdenes activas", detail: "Trabajo en curso", tone: "violet" },
    ],
    showWorkQueue: false,
    shortcuts: [
      { label: "Resumen ejecutivo", to: "/reportes/ejecutivos", icon: "▥", description: "Consulta indicadores autorizados." },
      { label: "Reportes técnicos", to: "/reportes/tecnicos", icon: "▧", description: "Consulta reportes técnicos autorizados." },
      { label: "Reportes semanales", to: "/reportes/semanales", icon: "▤", description: "Consulta cortes semanales." },
      { label: "Exportaciones", to: "/reportes/exportaciones", icon: "↓", description: "Consulta exportaciones autorizadas." },
    ],
  },
  Supervisor: {
    eyebrow: "Supervisión · Prioridades del turno",
    title: "Resuelve lo que necesita atención.",
    description: "Prioriza tareas vencidas, coordina intervenciones y da seguimiento a las solicitudes de tu equipo.",
    dashboardTitle: "Prioridades del turno",
    dashboardDescription: "Empieza por los casos urgentes y continúa con las tareas de tu equipo.",
    metrics: [
      { key: "incidents", label: "Incidencias abiertas", detail: "Casos por atender", tone: "red" },
      { key: "orders", label: "Órdenes activas", detail: "Tareas en seguimiento", tone: "violet" },
      { key: "overdueReviews", label: "Revisiones vencidas", detail: "Necesitan programación", tone: "amber" },
    ],
    showWorkQueue: true,
    shortcuts: [
      { label: "Pendientes", to: "/campo", icon: "⌕", description: "Revisa los trabajos que requieren atención." },
      { label: "Intervenciones", to: "/intervenciones", icon: "◎", description: "Consulta y coordina intervenciones técnicas." },
      { label: "Solicitudes", to: "/solicitudes", icon: "☷", description: "Da seguimiento a las solicitudes del equipo." },
      { label: "Historial", to: "/trazabilidad", icon: "↻", description: "Consulta el historial de movimientos de los activos." },
      { label: "Integridad", to: "/integridad", icon: "✓", description: "Prioriza inconsistencias que requieren revisión." },
    ],
  },
  Consulta: {
    eyebrow: "Consulta · Información de activos",
    title: "Encuentra el historial que necesitas.",
    description: "Consulta inventario, ubicación y trazabilidad de los equipos dentro de tu alcance.",
    dashboardTitle: "Consulta de activos",
    dashboardDescription: "Busca un equipo, confirma su ubicación o revisa el historial de movimientos.",
    metrics: [
      { key: "disks", label: "Discos activos", detail: "Activos en tu alcance", tone: "blue" },
      { key: "overdueReviews", label: "Revisiones vencidas", detail: "Para consultar seguimiento", tone: "amber" },
      { key: "recentReviews", label: "Revisiones del mes", detail: "Actividad reciente", tone: "violet" },
    ],
    showWorkQueue: false,
    shortcuts: [
      { label: "Inventario", to: "/inventario", icon: "▤", description: "Busca equipos y existencias." },
      { label: "Ubicación de discos", to: "/ubicaciones-discos", icon: "⌖", description: "Confirma ubicación física e historial de resguardo." },
      { label: "Trazabilidad", to: "/trazabilidad", icon: "⇄", description: "Consulta movimientos y ubicación histórica." },
      { label: "Sincronización", to: "/sincronizacion", icon: "↻", description: "Consulta el estado de las colas locales de esta sesión." },
    ],
  },
};

export const defaultRoleWorkspace = roleWorkspaces.Tecnico;
