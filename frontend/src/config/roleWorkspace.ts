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
    showWorkQueue: false,
    shortcuts: [
      { label: "Terminales", to: "/terminales", icon: "⌖", description: "Consulta y administra los sitios de operación." },
      { label: "Usuarios", to: "/usuarios", icon: "♙", description: "Gestiona cuentas y perfiles de acceso." },
      { label: "Integridad", to: "/integridad", icon: "✓", description: "Detecta y revisa inconsistencias de datos." },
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
      { label: "Operación diaria", to: "/operacion-diaria", icon: "⇄", description: "Registra el intercambio de discos D1/D2." },
      { label: "Nueva revisión", to: "/revisiones/nueva", icon: "✓", description: "Captura lecturas y resultado de la revisión." },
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
    ],
  },
  Jefe: {
    eyebrow: "Jefe · Gestión de terminales",
    title: "Conecta a tu equipo con la operación.",
    description: "Administra tus terminales y trabajadores, y da seguimiento a lo que ocurre en cada una.",
    dashboardTitle: "Tu terminal y tu equipo",
    dashboardDescription: "Accede a las terminales, al personal y al seguimiento operativo desde un solo lugar.",
    metrics: [
      { key: "disks", label: "Discos activos", detail: "Activos visibles en tu alcance", tone: "blue" },
      { key: "incidents", label: "Incidencias abiertas", detail: "Requieren seguimiento", tone: "red" },
      { key: "orders", label: "Órdenes activas", detail: "Trabajo sin cerrar", tone: "violet" },
    ],
    showWorkQueue: false,
    shortcuts: [
      { label: "Mis terminales", to: "/terminales", icon: "⌖", description: "Consulta los sitios vinculados a tu equipo." },
      { label: "Mi equipo", to: "/usuarios", icon: "♙", description: "Administra las cuentas de trabajadores a tu cargo." },
      { label: "Trabajo pendiente", to: "/campo", icon: "⌕", description: "Consulta pendientes e intervenciones operativas." },
    ],
  },
  Gerente: {
    eyebrow: "Gerencia · Visión nacional",
    title: "Decisiones con la operación a la vista.",
    description: "Consulta resultados, tendencias e indicadores para anticipar necesidades de la red.",
    dashboardTitle: "Visión de la operación",
    dashboardDescription: "Revisa indicadores y tendencias para priorizar decisiones en la red.",
    metrics: [
      { key: "disks", label: "Discos activos", detail: "Activos en la red", tone: "blue" },
      { key: "incidents", label: "Incidencias abiertas", detail: "Requieren seguimiento", tone: "red" },
      { key: "orders", label: "Órdenes activas", detail: "Trabajo en curso", tone: "violet" },
    ],
    showWorkQueue: false,
    shortcuts: [
      { label: "Resumen ejecutivo", to: "/reportes/ejecutivos", icon: "▥", description: "Consulta los indicadores de la operación." },
      { label: "Control corporativo", to: "/control-corporativo", icon: "◫", description: "Compara actividad y estado por terminal." },
      { label: "Inteligencia", to: "/inteligencia-operativa", icon: "✳", description: "Explora tendencias y señales de riesgo." },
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
      { label: "Escanear equipo", to: "/captura-rapida", icon: "⌗", description: "Encuentra un disco por QR o etiqueta." },
      { label: "Trazabilidad", to: "/trazabilidad", icon: "⇄", description: "Consulta movimientos y ubicación histórica." },
    ],
  },
};

export const defaultRoleWorkspace = roleWorkspaces.Tecnico;
