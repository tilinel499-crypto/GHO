# Guía para explicar el proyecto GHO

## 1. Resumen

La **Plataforma de Gestión y Trazabilidad de Infraestructura de Videovigilancia GHO** es un prototipo web para organizar activos tecnológicos instalados en terminales: discos, racks, grabadores DVR/NVR y cámaras. También modela tareas de operación como revisiones, incidencias, órdenes de trabajo, reemplazos, movimientos, evidencias y auditoría.

La idea central es poder responder preguntas operativas como:

- ¿Qué activos existen y dónde están instalados?
- ¿Qué discos o equipos requieren atención?
- ¿Qué técnico realizó una revisión o cambio?
- ¿Qué eventos, incidencias y movimientos ha tenido un activo?
- ¿Qué mantenimiento o reemplazo conviene planificar?

El sistema actual combina un **frontend funcional de demostración** con una **base de backend Spring Boot en desarrollo**. La mayor parte de la información que se ve en las pantallas frontend es de prueba y se guarda localmente en el navegador; todavía no se obtiene de PostgreSQL a través de una API completa.

## 2. Alcance actual y precisión

Conviene explicar el estado del proyecto sin presentar como terminado lo que aún es prototipo:

- Las pantallas, formularios, rutas, reglas de diagnóstico, búsqueda y reportes del frontend ya se pueden recorrer.
- Los registros operativos de demostración se comparten mediante un contexto React y se persisten en `localStorage`.
- Las fotografías de activos se guardan en IndexedDB del navegador, no en un servidor central.
- Los QRs contienen enlaces internos a las fichas del prototipo.
- La disponibilidad, la madurez tecnológica, la salud agregada y las recomendaciones son cálculos heurísticos sobre datos disponibles; no son telemetría en vivo ni predicciones estadísticas.
- El backend ya cuenta con el modelo y acceso a datos de discos y con algunos contratos/servicios, pero muchas clases añadidas para los módulos nuevos todavía tienen solo la estructura de clase vacía.
- Por lo tanto, el flujo completo frontend → API → PostgreSQL y los permisos reales todavía requieren integración y pruebas.

Una manera honesta de presentarlo es: **“El frontend ya demuestra los flujos y la arquitectura propuesta; el siguiente paso es consolidar las entidades, servicios y endpoints del backend para convertir la demostración en un sistema conectado.”**

## 3. Módulos del frontend

| Área | Funcionalidad visible | Ruta principal |
|---|---|---|
| General | Resumen operativo y acceso a módulos | `/dashboard` |
| Terminales | Estado, disponibilidad de referencia e incidencias por sitio | `/terminales` |
| Inventario de discos | Búsqueda, filtros, ubicación física, ciclo de vida, SMART, garantías, detalle y QR | `/discos` |
| Activos | Vista jerárquica Terminal → Rack → DVR/NVR → Disco → Cámara, QR y galerías | `/activos` |
| DVR/NVR | Equipos, IP, cámaras y discos relacionados | `/grabadores` |
| Cámaras | Estado, ubicación, última conexión, relación con grabador, QR y fotos | `/camaras` |
| Refacciones | Existencias, mínimos y ajustes de inventario | `/refacciones` |
| Revisiones y mantenimiento | Calendario y captura de revisión con lecturas antes/después y evidencia | `/revisiones`, `/revisiones/nueva`, `/mantenimiento` |
| Incidencias | Alta y seguimiento de estado | `/incidencias` |
| Órdenes de trabajo | Asignación, prioridad, fecha límite y estado | `/ordenes` |
| Reemplazos | Etapas de solicitud, aprobación, asignación, cambio y cierre | `/reemplazos` |
| Trazabilidad | Línea de tiempo por disco | `/trazabilidad` |
| Movimientos | Ubicación anterior/nueva, responsable y fecha | `/movimientos` |
| Auditoría | Registro demostrativo de cambios y responsable | `/auditoria` |
| Alertas y riesgos | Reglas por horas, garantía, revisión, SMART, sectores y temperatura | `/alertas`, `/riesgos` |
| Reportes | Informes operativos, resumen ejecutivo y exportaciones CSV/impresión | `/reportes/operativos`, `/reportes/ejecutivos`, `/reportes/exportaciones` |
| Diagnóstico técnico | Reglas transparentes, hallazgos, prioridad, acciones y base de conocimiento | `/asistente-tecnico` |
| Usuarios y administración | Vista de roles propuestos y catálogos de referencia | `/usuarios`, `/roles`, `/configuracion` |

## 4. Cómo está organizado el frontend

Ruta base: `frontend/src/`.

| Carpeta o archivo | Responsabilidad |
|---|---|
| `main.tsx` | Punto de entrada: monta React y carga estilos globales. |
| `App.tsx` | Envuelve la aplicación en `OperationsProvider` para compartir los datos de operación. |
| `routes/AppRoutes.tsx` | Declara las rutas y qué página se muestra para cada URL. |
| `components/layout/` | Estructura común: menú lateral, barra superior, buscador global y navegación móvil. |
| `components/ui/` | Controles visuales reutilizables como botones, tarjetas, etiquetas y métricas. |
| `components/common/` | Elementos compartidos entre módulos, como galerías de evidencia y buscador global. |
| `pages/` | Pantallas funcionales: dashboard, discos, reportes ejecutivos, captura técnica y secciones operativas. |
| `context/OperationsContext.tsx` | Tipos de datos, registros demo, estado compartido, persistencia local y cálculo de riesgo del disco. |
| `utils/diskExpertSystem.ts` | Reglas determinísticas para diagnóstico y base de conocimiento técnica del prototipo. |
| `utils/assetPhotoStore.ts` | Acceso al almacenamiento IndexedDB de fotografías. |
| `services/` | Espacio previsto para llamadas HTTP; los archivos actuales están vacíos y todavía no conectan la interfaz al backend. |
| `types/` | Espacio previsto para tipos compartidos adicionales. |
| `hooks/` | Espacio previsto para hooks reutilizables. |
| `assets/` | Imágenes e iconos del frontend. |
| `index.css` | Tailwind y estilos globales, incluidos enlaces y bordes/encabezados de tablas. |

### Flujo de datos actual en frontend

1. `App.tsx` monta el proveedor de operaciones.
2. `OperationsContext.tsx` carga datos demo desde `localStorage` o usa los valores iniciales.
3. Las páginas leen y actualizan ese contexto con `useOperations()`.
4. El proveedor vuelve a guardar los cambios en `localStorage`.
5. `AssetPhotoGallery` conserva las imágenes en IndexedDB, separadas por identificador del activo.

Este flujo mantiene las pantallas sincronizadas en un mismo navegador, pero no sincroniza usuarios o equipos distintos.

### Código de diagnóstico

`diskExpertSystem.ts` aplica umbrales explícitos para temperatura, sectores dañados, horas de uso, SMART, edad e incidencias previas. Devuelve severidad, hallazgos, acciones recomendadas y un horizonte de evaluación. Es un **sistema de reglas**: no es inteligencia artificial entrenada y no calcula una probabilidad estadística de falla.

### Centro de actividad

El dashboard compone una lista a partir de eventos de historial, auditoría, órdenes e incidencias. En el prototipo refleja los datos locales de demostración; aún no recibe eventos en vivo del servidor.

## 5. Organización del backend

Ruta base: `backend/src/main/java/`.

| Carpeta | Propósito esperado |
|---|---|
| `com/gho/trazabilidad/` | Clase principal de Spring Boot y controlador de salud. |
| `mx/gho/trazabilidad/entity/` | Entidades persistentes JPA: discos, unidades, terminales, revisiones, incidencias, usuarios, roles y nuevos tipos de activo. |
| `repository/` | Interfaces de acceso a datos con Spring Data JPA. |
| `service/` | Contratos de operaciones de negocio. |
| `serviceImpl/` | Implementaciones de los servicios que coordinan repositorios y reglas. |
| `controller/` | Futura API REST consumida por el frontend. |
| `dto/request/` y `dto/response/` | Modelos de entrada/salida de la API, separados de las entidades. |
| `exception/` | Manejo centralizado de errores de API. |
| `config/` y `config/storage/` | Configuración de Spring y almacenamiento de evidencia. |
| `security/` | Autenticación, autorización y permisos. |
| `knowledge/` | Reglas y conocimiento técnico del diagnóstico. |
| `job/` | Tareas programadas para alertas y recordatorios. |
| `util/` | Utilidades como generación de identificadores de activos y validación de archivos. |

### Qué está implementado y qué falta en backend

- La entidad `Disco` representa el modelo JPA del disco y sus datos de ubicación, estado y relaciones.
- `DiscoRepository` define operaciones de persistencia y consultas derivadas de Spring Data.
- `DiscoService` declara el contrato y `DiscoServiceImpl` contiene operaciones CRUD/búsqueda apoyadas en ese repositorio.
- `TrazabilidadApplication` inicia Spring y escanea los paquetes `com.gho.trazabilidad` y `mx.gho.trazabilidad`.
- `HealthController` expone un endpoint básico `GET /api/health` que responde `OK`.
- Los archivos para racks, DVR/NVR, cámaras, evidencia, órdenes, diagnóstico, reportes y otros módulos ya están organizados, pero varios continúan siendo shells con solo declaración de paquete y clase vacía. La presencia del archivo no significa que el endpoint o la lógica ya estén disponibles.
- Los DTOs y servicios de varios módulos también deben completarse y después probarse.
- Las propiedades de conexión apuntan a PostgreSQL local; el modo `ddl-auto=update` está configurado para desarrollo. Hay credenciales de ejemplo en el archivo de propiedades, que se deben sacar a variables de entorno antes de desplegar.

El ensamblado del proyecto se describe como Spring Boot + Java 25 en `backend/pom.xml`; hay que tener instalado/configurado ese JDK para validar el backend con Maven.

## 6. Flujo que tendrá un sistema conectado

```text
Navegador React
    -> services/ (cliente HTTP por completar)
    -> controllers REST
    -> DTOs de request/response
    -> services y serviceImpl
    -> repositories JPA
    -> PostgreSQL
```

Para fotografías, el flujo futuro debe sustituir o complementar IndexedDB con carga multipart, almacenamiento central (disco/objeto) y metadatos en base de datos. Para auditoría, el servidor debe registrar actor, fecha, activo y valores anterior/nuevo; no se debe confiar en un nombre de usuario enviado por el navegador.

## 7. Ejemplos para explicar funcionalidades

### Registrar un disco

El técnico captura clave, serie, marca/modelo, capacidad, asignación y ubicación física. La ficha también contempla compra, garantía, proveedor, costo, fecha de instalación/retiro y lecturas SMART. La vista de prototipo actualiza el estado compartido local; la versión conectada deberá enviar un DTO al API y persistirlo en PostgreSQL.

### Revisar un disco

La captura técnica toma las mediciones guardadas como “antes”, permite registrar las lecturas “después”, observaciones, responsable y próxima fecha, además de fotos. Al guardar, actualiza el disco y agrega una entrada de historial/auditoría local.

### Diagnosticar

El técnico puede escanear el QR/abrir la ficha y precargar el disco en el asistente. Las reglas evalúan los datos y muestran razones/acciones. La revisión del personal sigue siendo necesaria antes de cambiar o retirar un equipo.

### Registrar un movimiento

El flujo registra origen, destino y responsable, actualiza la ubicación del disco y agrega eventos de historial/auditoría en los datos demo. El backend tendrá que hacer esa operación transaccional para evitar estados inconsistentes.

## 8. Cómo ejecutar el proyecto

Desde la raíz del repositorio:

```powershell
cd frontend
npm install
npm run dev
```

El frontend usa Vite y normalmente queda en `http://localhost:5173`.

Para validar la compilación del frontend:

```powershell
cd frontend
npm run build
```

Para ejecutar pruebas del backend, desde `backend/` y con la versión de Java indicada en el `pom.xml`:

```powershell
mvn test
```

La API de salud, cuando el backend está ejecutándose en su puerto configurado, se consulta en `http://localhost:8080/api/health`.

## 9. Resumen para presentar

> “El proyecto propone una plataforma web para inventariar y dar trazabilidad a la infraestructura de videovigilancia de las terminales. El frontend ya presenta flujos de inventario, mantenimiento, incidencias, órdenes, reemplazos, diagnóstico, evidencia fotográfica, reportes y salud de activos. En esta etapa los registros son de demostración local; el backend Spring Boot contiene el modelo y la persistencia inicial de discos, además de la estructura para ampliar los módulos. El trabajo siguiente es completar la API, conectar el frontend a PostgreSQL, aplicar permisos y probar los flujos de extremo a extremo.”

## 10. Siguientes pasos recomendados

1. Confirmar con el área usuaria los datos reales, estados, umbrales SMART, SLA y reglas de garantía.
2. Terminar entidades y relaciones de Rack, Grabador, Cámara, Orden de trabajo, Movimiento y Evidencia.
3. Completar servicios y controladores REST con DTOs/validación y manejo de errores.
4. Definir almacenamiento central de fotos y política de retención.
5. Implementar autenticación/roles del lado servidor y auditoría confiable.
6. Crear pruebas de integración para flujos de disco, revisión, incidencia, movimiento y reemplazo.
7. Sustituir los datos demo del contexto frontend por los servicios HTTP y documentar contratos de API.
