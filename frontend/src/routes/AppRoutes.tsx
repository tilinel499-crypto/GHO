import { BrowserRouter, Navigate, Routes, Route } from "react-router-dom";
import AdminUsersPage from "../pages/Usuarios/AdminUsersPage";
import DashboardPage from "../pages/Dashboard/DashboardPage";
import MainLayout from "../components/layout/MainLayout";
import SectionPage from "../pages/SectionPage";
import { DiscosPage } from "../pages/Discos/DiscosPage";
import DiskLocationsPage from "../pages/Discos/DiskLocationsPage";
import ExecutiveReportsPage from "../pages/Reports/ExecutiveReportsPage";
import OperationalReportsPage from "../pages/Reports/OperationalReportsPage";
import TechnicalAssistantPage from "../pages/Technical/TechnicalAssistantPage";
import ReviewCapturePage from "../pages/Technical/ReviewCapturePage";
import ReviewSchedulePage from "../pages/Technical/ReviewSchedulePage";
import EnterpriseOverviewPage from "../pages/Enterprise/EnterpriseOverviewPage";
import OperationalInsightsPage from "../pages/Operations/OperationalInsightsPage";
import FieldOperationsPage from "../pages/Operations/FieldOperationsPage";
import IntegrationsPage from "../pages/Integrations/IntegrationsPage";
import LoginPage from "../pages/Login/LoginPage";
import ChangePasswordPage from "../pages/Login/ChangePasswordPage";
import LoginTransition from "../components/common/LoginTransition";
import FormScrollBehavior from "../components/common/FormScrollBehavior";
import DiskReceptionPage from "../pages/Operations/DiskReceptionPage";
import TechnicalReportsPage from "../pages/Reports/TechnicalReportsPage";
import InventoryPage from "../pages/Inventory/InventoryPage";
import RefaccionesPage from "../pages/Inventory/RefaccionesPage";
import PapeleraPage from "../pages/Discos/PapeleraPage";
import WeeklyInventoryReportsPage from "../pages/Reports/WeeklyInventoryReportsPage";
import FavoritesPage from "../pages/Discos/FavoritesPage";
import SupportRequestsPage from "../pages/Operations/SupportRequestsPage";
import ProjectsPage from "../pages/Operations/ProjectsPage";
import DiskScannerPage from "../pages/Discos/DiskScannerPage";
import DiskQrCapturePage from "../pages/Discos/DiskQrCapturePage";
import DailyTechnicalOperationsPage from "../pages/Operations/DailyTechnicalOperationsPage";
import UnitsPage from "../pages/Unidades/UnitsPage";
import ProvidersPage from "../pages/Enterprise/ProvidersPage";
import TechnicalInterventionsPage from "../pages/Operations/TechnicalInterventionsPage";
import IntegrityCenterPage from "../pages/Operations/IntegrityCenterPage";
import BackupCenterPage from "../pages/Operations/BackupCenterPage";
import SlaManagementPage from "../pages/Operations/SlaManagementPage";
import MantenimientoPreventivoPage from "../pages/Operations/MantenimientoPreventivoPage";
import TraceabilityPage from "../pages/Operations/TraceabilityPage";
import AuxiliaryDashboardPage from "../pages/Operations/AuxiliaryDashboardPage";
import AuxiliaryActivityPage from "../pages/Operations/AuxiliaryActivityPage";
import AuxiliaryInspectionPage from "../pages/Operations/AuxiliaryInspectionPage";
import AuxiliaryCorrectionsPage from "../pages/Operations/AuxiliaryCorrectionsPage";
import TerminalManagementPage from "../pages/Terminales/TerminalManagementPage";
import OfflineSyncPage from "../pages/Operations/OfflineSyncPage";
import ChiefTerminalDetailPage from "../pages/Terminales/ChiefTerminalDetailPage";
import OperationalExpedientePage from "../pages/Expedientes/OperationalExpedientePage";
import AuthorizationCenterPage from "../pages/Operations/AuthorizationCenterPage";
import MyJourneyPage from "../pages/Operations/MyJourneyPage";
import OperationalCalendarPage from "../pages/Operations/OperationalCalendarPage";
import CentralAdministrationPage from "../pages/Enterprise/CentralAdministrationPage";
import QuickOperationalHubPage from "../pages/Operations/QuickOperationalHubPage";
import OperationalActivityPage from "../pages/Operations/OperationalActivityPage";

function AppRoutes() {
  return (
    <BrowserRouter>
      <LoginTransition />
      <FormScrollBehavior />
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/bienvenida" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/cambiar-contrasena" element={<ChangePasswordPage />} />
        <Route element={<MainLayout><DashboardPage /></MainLayout>} path="/dashboard" />
        <Route element={<MainLayout><EnterpriseOverviewPage /></MainLayout>} path="/control-corporativo" />
        <Route element={<MainLayout><OperationalInsightsPage /></MainLayout>} path="/inteligencia-operativa" />
        <Route element={<MainLayout><IntegrityCenterPage /></MainLayout>} path="/integridad" />
        <Route element={<MainLayout><BackupCenterPage /></MainLayout>} path="/respaldos" />
        <Route element={<MainLayout><SlaManagementPage /></MainLayout>} path="/sla" />
        <Route element={<MainLayout><TechnicalInterventionsPage /></MainLayout>} path="/intervenciones" />
        <Route element={<MainLayout><FieldOperationsPage /></MainLayout>} path="/campo" />
        <Route element={<MainLayout><OfflineSyncPage /></MainLayout>} path="/sincronizacion" />
        <Route element={<MainLayout><DiskReceptionPage /></MainLayout>} path="/recepciones" />
        <Route element={<MainLayout><DailyTechnicalOperationsPage /></MainLayout>} path="/operacion-diaria" />
        <Route element={<MainLayout><AuxiliaryDashboardPage /></MainLayout>} path="/auxiliar" />
        <Route element={<MainLayout><AuxiliaryInspectionPage /></MainLayout>} path="/auxiliar/inspecciones" />
        <Route element={<MainLayout><AuxiliaryActivityPage /></MainLayout>} path="/auxiliar/actividad" />
        <Route element={<MainLayout><AuxiliaryCorrectionsPage /></MainLayout>} path="/auxiliar/correcciones" />
        <Route element={<MainLayout><AuxiliaryCorrectionsPage approvals /></MainLayout>} path="/solicitudes-correccion" />
        <Route element={<MainLayout><SupportRequestsPage /></MainLayout>} path="/solicitudes" />
        <Route element={<MainLayout><ProjectsPage /></MainLayout>} path="/proyectos" />
        <Route element={<MainLayout><IntegrationsPage /></MainLayout>} path="/integraciones" />
        <Route element={<MainLayout><ProvidersPage /></MainLayout>} path="/proveedores" />
        <Route element={<MainLayout><UnitsPage /></MainLayout>} path="/unidades" />
        <Route element={<MainLayout><DiscosPage /></MainLayout>} path="/discos" />
          <Route element={<MainLayout><DiskLocationsPage /></MainLayout>} path="/ubicaciones-discos" />
        <Route element={<MainLayout><DiskScannerPage /></MainLayout>} path="/captura-rapida" />
        <Route element={<MainLayout><DiskQrCapturePage /></MainLayout>} path="/captura-operacion" />
        <Route element={<MainLayout><PapeleraPage /></MainLayout>} path="/discos/papelera" />
        <Route element={<MainLayout><FavoritesPage /></MainLayout>} path="/favoritos" />
        <Route element={<MainLayout><InventoryPage /></MainLayout>} path="/inventario" />
        <Route element={<MainLayout><SectionPage title="Historial de Revisiones" subtitle="Revisa mediciones y resultados por disco." type="revisiones" /></MainLayout>} path="/revisiones" />
        <Route element={<MainLayout><SectionPage title="Centro de Alertas" subtitle="Prioriza discos que requieren revisión." type="alertas" /></MainLayout>} path="/alertas" />
        <Route element={<MainLayout><SectionPage title="Generación de Reportes" subtitle="Filtra resultados y descarga reportes." type="reportes" /></MainLayout>} path="/reportes" />
        <Route element={<MainLayout><TraceabilityPage /></MainLayout>} path="/trazabilidad" />
        <Route element={<MainLayout><SectionPage title="Incidencias" subtitle="Registra problemas y actualiza su seguimiento." type="incidencias" /></MainLayout>} path="/incidencias" />
        <Route element={<MainLayout><SectionPage title="Reemplazos" subtitle="Solicita o confirma el reemplazo de discos." type="reemplazos" /></MainLayout>} path="/reemplazos" />
        <Route element={<MainLayout><SectionPage title="Grabadores DVR y NVR" subtitle="Administra grabadores y discos instalados por unidad." type="grabadores" /></MainLayout>} path="/grabadores" />
        <Route element={<MainLayout><AdminUsersPage /></MainLayout>} path="/usuarios" />
        <Route element={<MainLayout><TerminalManagementPage /></MainLayout>} path="/terminales" />
        <Route element={<MainLayout><ChiefTerminalDetailPage /></MainLayout>} path="/terminales/:terminalId" />
        <Route element={<MainLayout><OperationalExpedientePage /></MainLayout>} path="/expedientes/:type/:id" />
        <Route element={<MainLayout><AuthorizationCenterPage /></MainLayout>} path="/autorizaciones" />
        <Route element={<MainLayout><MyJourneyPage /></MainLayout>} path="/mi-jornada" />
        <Route element={<MainLayout><OperationalCalendarPage /></MainLayout>} path="/calendario" />
        <Route element={<MainLayout><CentralAdministrationPage /></MainLayout>} path="/administracion-central" />
        <Route element={<MainLayout><QuickOperationalHubPage /></MainLayout>} path="/operacion-rapida" />
        <Route element={<MainLayout><OperationalActivityPage /></MainLayout>} path="/actividad-operativa" />
        <Route element={<MainLayout><SectionPage title="Camaras" subtitle="Consulta cámaras, grabadores asociados y conexión." type="camaras" /></MainLayout>} path="/camaras" />
        <Route element={<MainLayout><RefaccionesPage /></MainLayout>} path="/refacciones" />
        <Route element={<MainLayout><ReviewSchedulePage /></MainLayout>} path="/mantenimiento" />
        <Route element={<MainLayout><SectionPage title="Ordenes de trabajo" subtitle="Asigna responsables y fechas; actualiza los avances." type="ordenes" /></MainLayout>} path="/ordenes" />
        <Route element={<MainLayout><SectionPage title="Movimientos de inventario" subtitle="Consulta traslados, asignaciones y bajas por disco." type="movimientos" /></MainLayout>} path="/movimientos" />
        <Route element={<MainLayout><SectionPage title="Bitacora de auditoria" subtitle="Filtra cambios por registro, usuario y fecha." type="auditoria" /></MainLayout>} path="/auditoria" />
        <Route element={<MainLayout><MantenimientoPreventivoPage /></MainLayout>} path="/riesgos" />
        <Route element={<MainLayout><SectionPage title="Roles" subtitle="Consulta permisos y alcance de cada perfil." type="roles" /></MainLayout>} path="/roles" />
        <Route element={<MainLayout><SectionPage title="Configuracion y catalogos" subtitle="Administra catálogos y políticas operativas." type="configuracion" /></MainLayout>} path="/configuracion" />
        <Route element={<MainLayout><SectionPage title="Mapa de activos" subtitle="Ubica terminales, unidades, grabadores y discos." type="activos" /></MainLayout>} path="/activos" />
        <Route element={<MainLayout><OperationalReportsPage /></MainLayout>} path="/reportes/operativos" />
        <Route element={<MainLayout><ExecutiveReportsPage /></MainLayout>} path="/reportes/ejecutivos" />
        <Route element={<MainLayout><WeeklyInventoryReportsPage /></MainLayout>} path="/reportes/semanales" />
        <Route element={<MainLayout><TechnicalReportsPage /></MainLayout>} path="/reportes/tecnicos" />
        <Route element={<MainLayout><SectionPage title="Exportaciones" subtitle="Exporta inventario e incidencias en CSV o PDF." type="exportaciones" /></MainLayout>} path="/reportes/exportaciones" />
        <Route element={<MainLayout><TechnicalAssistantPage /></MainLayout>} path="/asistente-tecnico" />
        <Route element={<MainLayout><ReviewCapturePage /></MainLayout>} path="/revisiones/nueva" />
      </Routes>
    </BrowserRouter>
  );
}

export default AppRoutes;
