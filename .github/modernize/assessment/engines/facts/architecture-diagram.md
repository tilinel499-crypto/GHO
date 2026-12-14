# Architecture Diagram

Este diagrama resume la arquitectura de la plataforma HDO y el recorrido general de las solicitudes desde el navegador hasta los datos persistidos.

## Application Architecture

<!-- mermaid-checked: no \n, no em-dash/en-dash, no {} in labels, subgraphs are id["label"], arrows are -->|"label"|, all subgraphs closed by end, ids unique -->
```mermaid
flowchart TD
    Operator(("User"))
    subgraph Presentation["Presentation Layer"]
        Browser["Web browser"]
        ReactApp["React and TypeScript"]
        Router["React Router"]
        Vite["Vite build and development tooling"]
    end
    subgraph Communication["Communication Layer"]
        ApiClient["Frontend API client"]
        RestApi["REST API with JSON"]
    end
    subgraph Backend["Business Logic and Security"]
        Security["Spring Security"]
        Controllers["Spring Boot REST controllers"]
        Services["Business services"]
        Repositories["Spring Data JPA repositories"]
    end
    subgraph Persistence["Persistence Layer"]
        Postgres[("PostgreSQL")]
        EvidenceFiles[("Evidence files on local storage")]
    end

    Operator -->|"uses"| Browser
    Browser -->|"loads"| ReactApp
    ReactApp -->|"navigates with"| Router
    Vite -.->|"builds and serves during development"| ReactApp
    ReactApp -->|"calls"| ApiClient
    ApiClient -->|"sends requests"| RestApi
    RestApi -->|"reaches"| Security
    Security -->|"authorizes"| Controllers
    Controllers -->|"delegates business work"| Services
    Services -->|"reads and writes"| Repositories
    Repositories -->|"persists relational data"| Postgres
    Services -->|"stores and retrieves attachments"| EvidenceFiles
```

### Technology Stack Summary

| Layer | Technology | Version | Purpose |
|---|---|---:|---|
| Presentation | React | 19.2.8 | User interface components |
| Presentation | TypeScript | 6.0.x | Typed frontend development |
| Presentation | React Router | 7.18.3 | Client-side navigation |
| Presentation | Vite | 8.x | Frontend development server and build |
| Communication | REST API and JSON | Not applicable | Client-server data exchange |
| Business logic and security | Java | 25 | Backend programming language |
| Business logic and security | Spring Boot | 3.5.16 | Backend application and API |
| Business logic and security | Spring Security | Managed by Spring Boot | Authentication, authorization, session and CSRF controls |
| Persistence | Spring Data JPA | Managed by Spring Boot | Object-relational persistence |
| Persistence | PostgreSQL | Server version not confirmed | Relational application data |
| Testing | Vitest | 5.0.5 | Frontend automated tests |

### Data Storage & External Services

PostgreSQL stores the system's relational data, including disks, reviews, operational records and their history. Spring Data JPA provides the persistence layer. Evidence attachments are stored as files in a configurable local directory, while their metadata is stored in PostgreSQL. No external API or cloud storage service is represented as currently integrated in this diagram.

### Key Architectural Decisions

- The frontend and backend are separate applications connected through a REST API that exchanges JSON.
- Spring Security protects backend API routes using authenticated sessions and CSRF protection; authorization is enforced by the backend.
- The codebase has controller, service and repository layers. Some controllers also use repositories directly, so not every operation follows a strict controller-to-service-to-repository path.

## Component Relationships

<!-- mermaid-checked: no \n, no em-dash/en-dash, no {} in labels, subgraphs are id["label"], arrows are -->|"label"|, all subgraphs closed by end, ids unique -->
```mermaid
flowchart LR
    subgraph cPresentation["Presentation"]
        cPages["React pages and components"]
        cRouter["React Router"]
        cApiClient["Frontend API client"]
    end
    subgraph cBusiness["Backend API and business logic"]
        cSecurity["Spring Security filter chain"]
        cControllers["REST controllers"]
        cServices["Application services"]
    end
    subgraph cDataAccess["Data access"]
        cRepositories["Spring Data JPA repositories"]
        cEntities["JPA entities"]
    end
    subgraph cInfrastructure["Infrastructure"]
        cDatabase[("PostgreSQL")]
        cEvidence[("Evidence file directory")]
    end

    cPages -->|"navigates through"| cRouter
    cPages -->|"requests application data"| cApiClient
    cApiClient -->|"REST and JSON"| cSecurity
    cSecurity -->|"authenticates and authorizes"| cControllers
    cControllers -->|"delegates business operations"| cServices
    cControllers -->|"some direct data access"| cRepositories
    cServices -->|"queries and updates"| cRepositories
    cRepositories -->|"maps data with"| cEntities
    cEntities -->|"persisted in"| cDatabase
    cServices -->|"writes and reads attachments"| cEvidence
```

### Component Inventory

| Component | Layer | Type | Responsibility |
|---|---|---|---|
| React pages and components | Presentation | UI | Render screens and collect user input |
| React Router | Presentation | Client-side router | Selects the page for the current route |
| Frontend API client | Communication | TypeScript service | Sends API requests, includes session credentials and CSRF token |
| Spring Security filter chain | Backend security | Security configuration | Enforces authentication, authorization, session and CSRF policies |
| REST controllers | Backend API | Spring MVC controllers | Expose HTTP endpoints and map requests and responses |
| Application services | Business logic | Spring services | Apply operational rules and coordinate persistence |
| Spring Data JPA repositories | Data access | Repository interfaces | Query and persist entities |
| JPA entities | Persistence model | Domain entities | Map application records to relational data |
| PostgreSQL | Data storage | Relational database | Stores operational and historical records |
| Evidence file directory | File storage | Local file system | Stores uploaded evidence files separately from database metadata |

## Perfiles y permisos

El backend reconoce los perfiles `Administrador`, `Supervisor`, `Tecnico` y `Consulta`. Los permisos se aplican por endpoint y algunas operaciones agregan restricciones de alcance por terminal. Esta matriz resume capacidades representativas; la regla exacta es la que declara cada controlador y servicio.

| Capacidad representativa | Administrador | Supervisor | Tecnico | Consulta |
|---|---:|---:|---:|---:|
| Consultar discos y trazabilidad | Global | Global | Segun terminal | Global en endpoints autorizados |
| Crear y actualizar discos | Si | Si | Si, con restricciones de terminal | No |
| Importar discos y administrar identificadores | Si | Si | No | No |
| Capturar operaciones diarias | Si | Si | Si, con alcance por terminal | Lectura, no captura |
| Crear unidades desde captura | Si | Si | Si, ligada a su terminal | No |
| Aprobar solicitudes de soporte | Si | Si | No | No |
| Consultar politicas y escalamientos SLA | Si | Si | No | No |
| Modificar politicas SLA o preventivas | Si | No | No | No |
| Administrar usuarios | Si | No | No | No |
| Consultar y verificar respaldos | Si | Si | No | No |
| Crear respaldos y registrar pruebas de restauracion | Si | No | No | No |

La API exige autenticacion para `/api/**`, excepto las rutas publicas de autenticacion y las solicitudes `OPTIONS`. Algunas lecturas solo estan disponibles para perfiles concretos. `Consulta` tiene lectura global en operaciones y unidades, y acceso de lectura a discos de acuerdo con las reglas del endpoint. `Tecnico` puede estar limitado a su terminal. La visibilidad de una opcion en el menu no reemplaza la autorizacion del backend.

Los diagramas UML PlantUML de arquitectura y perfiles estan en [diagrama-arquitectura-perfiles.puml](../../../../../docs/arquitectura/diagrama-arquitectura-perfiles.puml).
