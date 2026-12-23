# Figuras para 3.8 Integracion de los componentes

Los diagramas editables de las figuras 3.8.1 a 3.8.8 estan en [diagramas-integracion-3-8.puml](diagramas-integracion-3-8.puml). Cada bloque `@startuml` y `@enduml` es una figura independiente y se puede exportar a PNG o SVG con PlantUML.

## Figura 3.8.1. Arquitectura navegador-API-PostgreSQL

Resume la integracion React/TypeScript, cliente HTTP, API Spring Boot, seguridad, controladores, servicios, Spring Data JPA y PostgreSQL. Separa el directorio de archivos de evidencia de los metadatos relacionales.

**Pie sugerido:** *Arquitectura de integracion entre el navegador, la API REST y la persistencia de GHO. Elaboracion propia.*

## Figura 3.8.2. Autenticacion, sesion, CSRF y autorizacion

Muestra la obtencion de la cookie/token CSRF, envio de credenciales y perfil seleccionado, autenticacion contra el usuario persistido, cambio del identificador de sesion, guardado del `SecurityContext` y el control posterior de una ruta protegida. Distingue HTTP 401/403 de una solicitud aceptada.

**Pie sugerido:** *Flujo de autenticacion y autorizacion de solicitudes protegidas.*

## Figura 3.8.3. Perfiles UML

Incluye Administrador, Supervisor, Tecnico, Consulta, Auxiliar, Coordinador, Jefe y Gerente, conectados con capacidades representativas. Coordinador recibe autoridad tecnica derivada pero conserva restricciones adicionales en el filtro HTTP; Coordinador y Jefe pueden crear cuentas Tecnico o Auxiliar dentro de sus terminales permitidas. Jefe hereda autoridad de Supervisor y Tecnico; Gerente hereda Consulta y queda limitado a lectura salvo cierre de sesion.

La matriz no pretende ser una lista exhaustiva de permisos. La autorizacion exacta depende de `@PreAuthorize`, del filtro HTTP y de la terminal asignada.

**Pie sugerido:** *Perfiles de usuario y capacidades representativas protegidas por el backend.*

## Figura 3.8.4. Secuencia del intercambio D1/D2

Describe la captura en React, la validacion del DTO y el rol, la comprobacion del acceso por terminal y el bloqueo de unidad/discos/asignacion. En el caso aceptado, el servicio guarda la operacion, actualiza la asignacion/ubicacion y registra eventos operativos dentro de la transaccion. La UI confirma solo tras recibir HTTP 201.

**Pie sugerido:** *Secuencia de registro de una operacion diaria tecnica D1/D2.*

## Figura 3.8.5. Secuencia de una revision con idempotencia

Representa el identificador `solicitudId` y la huella calculada con los datos de solicitud y el usuario autenticado. Un reintento de igual clave y contenido devuelve la revision ya creada; reutilizar la clave con contenido diferente produce HTTP 409. Para una clave nueva, se bloquea el disco, se guardan mediciones y se actualizan sus lecturas. Una revision con hallazgos devuelve los identificadores de seguimiento. El endpoint tiene respuesta `201 Created` tambien cuando reconoce y devuelve la solicitud previa.

**Pie sugerido:** *Registro idempotente de una revision tecnica y su resultado.*

## Figura 3.8.6. Secuencia de intervencion offline

Muestra que el navegador genera una `claveSincronizacion` y conserva la solicitud en `localStorage` si falla la llamada. La pantalla procesa la cola al abrir el modulo y la reintenta cada diez segundos; la misma clave se manda en todos los intentos. Un reintento posterior a la persistencia encuentra la clave y devuelve la intervencion existente; al obtener respuesta exitosa, el frontend retira el elemento de la cola.

**Limitacion que debe mencionarse:** la cola vive en el almacenamiento local del navegador/dispositivo; no equivale a una cola central del servidor. El codigo envia a la cola cualquier error de la llamada, no exclusivamente una perdida de conectividad. El backend usa una clave unica, pero no compara una huella del contenido como hace el flujo de revisiones.

**Pie sugerido:** *Reintento de intervenciones con cola local y clave de sincronizacion estable.*

## Figura 3.8.7. Revision, incidencia y orden de trabajo

En una revision **con hallazgos**, `RevisionServiceImpl` crea una incidencia y despues una orden explicitamente asociada a esa incidencia; ambos identificadores se guardan con la revision y se devuelven al frontend. Una revision conforme no genera seguimiento automaticamente.

**Distincion importante:** guardar una intervencion no crea automaticamente una incidencia ni una orden, y la incidencia capturada desde la pantalla de intervenciones no se enlaza automaticamente con una intervencion. El usuario puede registrar una incidencia aparte. La ruta normal de creacion de incidencias genera automaticamente una orden cuando la prioridad es critica; la incidencia generada desde una revision evita esa generacion automatica para crear una sola orden explicita y vinculada.

**Pie sugerido:** *Creacion y vinculacion de incidencia y orden a partir de una revision con hallazgos.*

## Figura 3.8.8. Flujo de evidencias

Muestra la carga `multipart/form-data`, autorizacion sobre el registro objetivo, validacion de tipo y tamano, escritura del archivo con nombre interno UUID y almacenamiento de metadatos en PostgreSQL. Las imagenes pueden comprimirse en el cliente antes de enviarse.

**Limitacion importante:** el sistema de archivos y PostgreSQL no comparten una transaccion distribuida. Si `repository.save` lanza un error durante la operacion, el servicio intenta borrar el archivo escrito; eso no garantiza compensacion ante cualquier error posterior al confirmar la transaccion. Los dos almacenamientos deben considerarse por separado en respaldos y restauracion.

**Pie sugerido:** *Integracion de archivos de evidencia con sus metadatos relacionales.*

## Figura 3.8.9. Captura de respuesta integrada

Esta ilustracion debe ser una **captura real**, tomada despues de ejecutar manualmente una operacion D1/D2 en el entorno que se documenta. No se debe presentar un mockup ni el JSON ficticio como evidencia de una operacion ejecutada.

Procura que la captura muestre:

1. el mensaje visible de operacion guardada, mostrado despues de recibir la respuesta del servidor;
2. unidad, posicion D1/D2, chofer, destino y ubicacion de resguardo que aparecen en la confirmacion;
3. el inventario/asignacion actualizado, si cabe en la pantalla;
4. ausencia de mensajes de error que indiquen que no se refresco el inventario.

Antes de incluirla, oculta nombres de usuario, identificadores reales de discos, datos de terminal, cookies, tokens, URL interna y cualquier dato sensible. Anota en el pie la fecha, el entorno y el perfil usado; si la prueba aun no se ha realizado, marca la figura como pendiente y no afirmes que la respuesta fue comprobada.

**Pie sugerido:** *Confirmacion en la interfaz despues de guardar una operacion D1/D2 en [entorno], con perfil [perfil], el [fecha]. Evidencia de prueba manual.*
