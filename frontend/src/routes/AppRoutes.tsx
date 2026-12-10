import { BrowserRouter, Routes, Route } from "react-router-dom";

import DashboardPage from "../pages/Dashboard/DashboardPage";
import MainLayout from "../components/layout/MainLayout";
import SectionPage from "../pages/SectionPage";
import WelcomePage from "../pages/Welcome/WelcomePage";
import { DiscosPage } from "../pages/Discos/DiscosPage";
import ExecutiveReportsPage from "../pages/Reports/ExecutiveReportsPage";
import TechnicalAssistantPage from "../pages/Technical/TechnicalAssistantPage";
import ReviewCapturePage from "../pages/Technical/ReviewCapturePage";
import ReviewSchedulePage from "../pages/Technical/ReviewSchedulePage";
import EnterpriseOverviewPage from "../pages/Enterprise/EnterpriseOverviewPage";
import OperationalInsightsPage from "../pages/Operations/OperationalInsightsPage";
import FieldOperationsPage from "../pages/Operations/FieldOperationsPage";
import IntegrationsPage from "../pages/Integrations/IntegrationsPage";
import LoginPage from "../pages/Login/LoginPage";
import LoginTransition from "../components/common/LoginTransition";
import DiskReceptionPage from "../pages/Operations/DiskReceptionPage";
import TechnicalReportsPage from "../pages/Reports/TechnicalReportsPage";
import InventoryPage from "../pages/Inventory/InventoryPage";

function AppRoutes() {
  return (
    <BrowserRouter>
      <LoginTransition />
      <Routes>
        <Route path="/" element={<WelcomePage />} />
        <Route path="/bienvenida" element={<WelcomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route element={<MainLayout><DashboardPage /></MainLayout>} path="/dashboard" />
        <Route element={<MainLayout><EnterpriseOverviewPage /></MainLayout>} path="/control-corporativo" />
        <Route element={<MainLayout><OperationalInsightsPage /></MainLayout>} path="/inteligencia-operativa" />
        <Route element={<MainLayout><FieldOperationsPage /></MainLayout>} path="/campo" />
        <Route element={<MainLayout><DiskReceptionPage /></MainLayout>} path="/recepciones" />
        <Route element={<MainLayout><IntegrationsPage /></MainLayout>} path="/integraciones" />
        <Route element={<MainLayout><SectionPage title="Proveedores" subtitle="Contactos, servicios y soporte de activos" type="proveedores" /></MainLayout>} path="/proveedores" />
        <Route element={<MainLayout><SectionPage title="Unidades" subtitle="Inventario y asignación de unidades operativas" type="unidades" /></MainLayout>} path="/unidades" />
        <Route element={<MainLayout><DiscosPage /></MainLayout>} path="/discos" />
        <Route element={<MainLayout><InventoryPage /></MainLayout>} path="/inventario" />
        <Route element={<MainLayout><SectionPage title="Historial de Revisiones" subtitle="Registro de todas las revisiones realizadas" type="revisiones" /></MainLayout>} path="/revisiones" />
        <Route element={<MainLayout><SectionPage title="Centro de Alertas" subtitle="Discos que requieren atención inmediata" type="alertas" /></MainLayout>} path="/alertas" />
        <Route element={<MainLayout><SectionPage title="Generación de Reportes" subtitle="Exporta información de la plataforma" type="reportes" /></MainLayout>} path="/reportes" />
        <Route element={<MainLayout><SectionPage title="Trazabilidad de Discos" subtitle="Historial completo de cada disco" type="trazabilidad" /></MainLayout>} path="/trazabilidad" />
        <Route element={<MainLayout><SectionPage title="Incidencias" subtitle="Registro y seguimiento de incidentes operativos" type="incidencias" /></MainLayout>} path="/incidencias" />
        <Route element={<MainLayout><SectionPage title="Reemplazos" subtitle="Flujo de solicitud, aprobacion y cambio de discos" type="reemplazos" /></MainLayout>} path="/reemplazos" />
        <Route element={<MainLayout><SectionPage title="Grabadores DVR y NVR" subtitle="Inventario de equipos y discos instalados" type="grabadores" /></MainLayout>} path="/grabadores" />
        <Route element={<MainLayout><SectionPage title="Usuarios y permisos" subtitle="Roles disponibles y acceso operativo" type="usuarios" /></MainLayout>} path="/usuarios" />
        <Route element={<MainLayout><SectionPage title="Terminales" subtitle="Estado operativo y disponibilidad por sitio" type="terminales" /></MainLayout>} path="/terminales" />
        <Route element={<MainLayout><SectionPage title="Camaras" subtitle="Inventario, grabadores asociados y estado de conexion" type="camaras" /></MainLayout>} path="/camaras" />
        <Route element={<MainLayout><SectionPage title="Refacciones" subtitle="Existencias, niveles minimos y disponibilidad por terminal" type="refacciones" /></MainLayout>} path="/refacciones" />
        <Route element={<MainLayout><ReviewSchedulePage /></MainLayout>} path="/mantenimiento" />
        <Route element={<MainLayout><SectionPage title="Ordenes de trabajo" subtitle="Asignacion, prioridad y seguimiento de trabajos" type="ordenes" /></MainLayout>} path="/ordenes" />
        <Route element={<MainLayout><SectionPage title="Movimientos de inventario" subtitle="Cambios de ubicacion con responsable y fecha" type="movimientos" /></MainLayout>} path="/movimientos" />
        <Route element={<MainLayout><SectionPage title="Bitacora de auditoria" subtitle="Registro de cambios y responsables" type="auditoria" /></MainLayout>} path="/auditoria" />
        <Route element={<MainLayout><SectionPage title="Riesgo y reemplazo preventivo" subtitle="Indicadores heurisiticos basados en edad, uso y salud SMART" type="riesgos" /></MainLayout>} path="/riesgos" />
        <Route element={<MainLayout><SectionPage title="Roles" subtitle="Permisos de referencia para cada perfil" type="roles" /></MainLayout>} path="/roles" />
        <Route element={<MainLayout><SectionPage title="Configuracion y catalogos" subtitle="Catalogos de estados, prioridades y politicas operativas" type="configuracion" /></MainLayout>} path="/configuracion" />
        <Route element={<MainLayout><SectionPage title="Mapa de activos" subtitle="Jerarquia fisica y logica de terminales, racks, grabadores, discos y camaras" type="activos" /></MainLayout>} path="/activos" />
        <Route element={<MainLayout><SectionPage title="Reportes operativos" subtitle="Inventario, mantenimiento e incidencias de la operacion" type="reportesOperativos" /></MainLayout>} path="/reportes/operativos" />
        <Route element={<MainLayout><ExecutiveReportsPage /></MainLayout>} path="/reportes/ejecutivos" />
        <Route element={<MainLayout><TechnicalReportsPage /></MainLayout>} path="/reportes/tecnicos" />
        <Route element={<MainLayout><SectionPage title="Exportaciones" subtitle="Descargas de inventario e incidencias" type="exportaciones" /></MainLayout>} path="/reportes/exportaciones" />
        <Route element={<MainLayout><TechnicalAssistantPage /></MainLayout>} path="/asistente-tecnico" />
        <Route element={<MainLayout><ReviewCapturePage /></MainLayout>} path="/revisiones/nueva" />
      </Routes>
    </BrowserRouter>
  );
}

export default AppRoutes;
