# Plataforma de trazabilidad GHO

Este proyecto está organizado como un único repositorio general con frontend, backend, base de datos y documentación en la misma raíz.

## Estructura general

- frontend/: aplicación React + TypeScript + Vite
- backend/: servicio Java + Spring Boot
- database/: scripts SQL y diagramas
- docs/: requisitos, historias de usuario y documentación

## Documentación funcional

- [Guía para explicar el proyecto GHO](docs/arquitectura/guia-explicacion-proyecto.md): alcance actual, módulos frontend, estructura de carpetas, flujo de datos y estado del backend.

## Requisitos locales

- Node.js LTS
- Java 25 LTS
- Maven 3.9+
- PostgreSQL
- Git

## Ejecutar frontend

```bash
cd frontend
npm install
npm run dev
```

## Ejecutar backend

```bash
cd backend
mvn clean test
mvn spring-boot:run
```

## Evidencias operativas

Las evidencias nuevas se adjuntan a discos, revisiones, incidencias u órdenes como archivos JPG, PNG, WEBP o PDF de hasta 10 MB. Los metadatos se guardan en PostgreSQL y el archivo se guarda en el directorio configurado por `GHO_EVIDENCE_DIRECTORY`; por defecto se usa `gho-evidence` dentro del directorio personal del usuario que ejecuta Spring Boot. Incluye ese directorio en los respaldos junto con la base de datos. El acceso a los archivos requiere iniciar sesión.

## Importación, reemplazos y auditoría

- El centro de inventario calcula existencias desde discos serializados y su etapa de ciclo de vida; los discos sin terminal se agrupan como Almacén central. Permite fijar mínimo, máximo y punto de reorden por ubicación, consultar alertas y reservar discos disponibles. Las reservas bloquean asignaciones, transferencias y cambios de estado o etapa desde las rutas de movimientos y fichas hasta liberarse; una fecha vencida se señala, pero no libera el disco automáticamente.
- La pantalla de discos ofrece una plantilla CSV y una previsualización de archivos CSV o Excel `.xlsx` que marca claves, series o columnas duplicadas/desconocidas, estados inválidos y errores de formato antes de confirmar. Se aceptan hasta 250 filas y 5 MB; los libros con fórmulas se rechazan. La importación solo crea discos nuevos en una transacción atómica: las filas duplicadas no actualizan fichas ni movimientos.
- Las solicitudes de reemplazo se guardan en PostgreSQL con causa, responsable, etapas, costos y relación entre disco retirado y disco nuevo. El vínculo del disco nuevo se requiere al registrar la etapa Cambio; el flujo no cambia automáticamente el estado operativo de los discos.
- La bitácora consulta eventos operativos del backend con filtros de tipo, usuario y periodo. Conserva el valor anterior y nuevo cuando se registra un cambio de campo; no sustituye los historiales de actividad ni de movimientos.
- Las preferencias del centro de notificaciones se guardan en el navegador actual, no se sincronizan entre dispositivos o cuentas. Los avisos se calculan con datos disponibles en la aplicación; no envían correo ni SMS.
- Los QR de discos abren la ficha de la aplicación en el navegador del teléfono. Se requiere conectividad a la dirección publicada y autenticación para consultar datos protegidos.
- Los SLA de incidencias son opcionales y no se asigna un valor predeterminado. Configura objetivos solo cuando GHO los haya aprobado; no hay una política global de SLA por tipo de servicio. Los hallazgos de revisión tampoco crean SLA ni vencimientos automáticos para sus órdenes.
- El análisis de incidencias registra por separado síntomas observados, causa sugerida o confirmada y acción correctiva. La causa la documenta el usuario; no es un diagnóstico automático.
- El ciclo de vida separa la etapa operativa del estado técnico del disco. Las transiciones y retiros se registran en la auditoría; las alertas por permanencia esperan umbrales aprobados por GHO.
- La agenda de revisiones usa las fechas capturadas y no inventa intervalos. Un intervalo solo se propone cuando está explícitamente registrado.

## Proyecto unificado

El repositorio principal queda en:

```text
plataforma-trazabilidad-gho/
├── frontend/
├── backend/
├── database/
├── docs/
├── README.md
└── .gitignore
```

## Siguiente paso

- Definir modelo de datos
- Crear entidades JPA
- Configurar PostgreSQL
- Implementar login y roles
- Desarrollar módulos por sprint
