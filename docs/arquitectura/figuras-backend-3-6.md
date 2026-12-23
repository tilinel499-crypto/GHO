# Figuras del backend para el apartado 3.6

Este material contiene las figuras 3.6.1 a 3.6.6. Las figuras 3.6.1 a 3.6.5 están en PlantUML: [figuras-backend-3-6.puml](figuras-backend-3-6.puml). Cada bloque `@startuml` y `@enduml` es una figura independiente y puede exportarse a PNG o SVG con PlantUML.

## Figura 3.6.1. Arquitectura interna del backend

Muestra el recorrido general del backend: API REST, filtros de Spring Security, controladores, DTO, servicios, repositorios Spring Data JPA, entidades y PostgreSQL. También distingue el almacenamiento de evidencias del almacenamiento relacional. La respuesta del servidor recorre el camino inverso hacia el cliente.

**Pie sugerido:** *Arquitectura interna del backend de GHO. Elaboración propia con base en la estructura del proyecto.*

## Figura 3.6.2. Diagrama de paquetes Java

Identifica los paquetes `controller`, `service`, `serviceImpl`, `repository`, `entity`, `dto.request`, `dto.response` y `config`. Se incluyen clases representativas de la operación diaria y autenticación para que las dependencias no queden como carpetas aisladas. La aplicación inicia desde `com.gho.trazabilidad` y escanea también `mx.gho.trazabilidad`.

**Pie sugerido:** *Organización de paquetes Java del backend y dependencias principales.*

## Figura 3.6.3. Modelo solicitud-respuesta de un endpoint

Ejemplifica `POST /api/operaciones-diarias`. El cliente envía un DTO JSON con sesión y CSRF; Spring aplica la validación del cuerpo y el control de rol del método antes de delegar. El servicio comprueba unidad, discos, bandeja y asignación dentro de una transacción. Si se acepta, responde `201 Created` con el DTO de respuesta; ante errores, se devuelve el estado correspondiente y no se debe presentar una confirmación de guardado.

**Pie sugerido:** *Intercambio solicitud-respuesta para registrar una operación técnica D1/D2.*

## Figura 3.6.4. UML de controladores, servicios, repositorios y entidades

Detalla las dependencias reales del caso D1/D2. `OperacionDiariaTecnicaServiceImpl` implementa la interfaz de servicio y usa los repositorios para bloquear, consultar y modificar datos, además de validar el alcance de terminal. Las relaciones de `OperacionDiariaTecnica` con unidad, discos y bandeja son asociaciones JPA; los eventos operativos se registran como auditoría mediante el tipo e identificador de entidad, no como una asociación JPA directa.

**Pie sugerido:** *Relación de componentes y entidades implicados en una operación diaria técnica.*

## Figura 3.6.5. Flujo de seguridad

Resume la obtención del token CSRF, el inicio de sesión, la creación/rotación de la sesión HTTP, el almacenamiento del `SecurityContext` y el control de una petición protegida. La solicitud de escritura requiere cookie de sesión y token CSRF; después se aplican los permisos de ruta y de método. Se distinguen los rechazos de autenticación y autorización de una operación aceptada.

**Pie sugerido:** *Autenticación basada en sesión y controles CSRF/autorización del backend.*

## Figura 3.6.6. Ejemplo de respuesta de API

El siguiente ejemplo es **ficticio**. Conserva los nombres de campos de `OperacionDiariaTecnicaResponse`; los identificadores, claves, unidad, persona y fecha son datos ilustrativos. La respuesta es un objeto JSON directo, no un sobre con propiedades `data` o `success`.

```http
HTTP/1.1 201 Created
Content-Type: application/json
```

```json
{
  "id": 842,
  "unidadId": 27,
  "unidadClave": "BUS-027",
  "unidadNombre": "Unidad de ejemplo 27",
  "bandejaId": 310,
  "bandejaCodigoQr": "BANDEJA-EJEMPLO-310",
  "bandejaPosicion": "D1",
  "discoBajaId": 901,
  "discoBajaClave": "DISCO-BAJA-901",
  "estadoDiscoBaja": "Operativo",
  "discoSubeId": 902,
  "discoSubeClave": "DISCO-SUBE-902",
  "estadoDiscoSube": "Disponible",
  "posicionDisco": "D1",
  "chofer": "Conductor de ejemplo",
  "destino": "Ruta de ejemplo",
  "ubicacionResguardo": "Almacen tecnico",
  "observacion": "REEMPLAZO_POR_FALLA",
  "detalleObservacion": null,
  "responsable": "tecnico.ejemplo",
  "fecha": "2026-12-22T09:30:00"
}
```

**Pie sugerido:** *Ejemplo ilustrativo de respuesta JSON al registrar una operación D1/D2; no corresponde a datos productivos.*

## Nota para interpretar las figuras

Las figuras son representaciones de la implementación inspeccionada y muestran un flujo D1/D2 como caso concreto. Los permisos exactos dependen del endpoint y del perfil; el diagrama no sustituye la configuración de seguridad ni garantiza que se haya validado contra una instancia real de PostgreSQL.
