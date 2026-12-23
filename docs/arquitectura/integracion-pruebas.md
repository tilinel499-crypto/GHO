# 3.8 Integracion de los componentes

## 3.8.1 Arquitectura de integracion

La plataforma GHO utiliza una arquitectura cliente-servidor. El navegador ejecuta el frontend desarrollado con React y TypeScript; este consulta y envia datos mediante solicitudes HTTP a una API REST implementada con Spring Boot. El backend aplica validaciones y permisos, coordina las reglas operativas y utiliza Spring Data JPA para persistir la informacion en PostgreSQL.

El recorrido general es:

```text
Usuario
  -> navegacion React
  -> servicios HTTP del frontend
  -> controladores REST
  -> validaciones y seguridad
  -> servicios de aplicacion
  -> repositorios JPA
  -> PostgreSQL
  -> respuesta JSON
  -> actualizacion de la interfaz
```

La interfaz no sustituye la autorizacion del servidor. El frontend organiza la experiencia y evita capturas invalidas, pero el backend vuelve a comprobar datos, permisos y alcance por terminal.

## 3.8.2 Inicio de sesion y autorizacion

Al cargar la aplicacion, el frontend consulta la sesion mediante `/api/auth/me`. Si la sesion no es valida, la pantalla protegida dirige al usuario al inicio de sesion.

Los perfiles definidos en el sistema son:

- Administrador;
- Supervisor;
- Tecnico;
- Consulta;
- Auxiliar;
- Coordinador;
- Jefe;
- Gerente.

El sistema incorpora autoridades derivadas:

- Coordinador obtiene tambien las capacidades tecnicas necesarias para operar dentro de su alcance;
- Jefe obtiene las autoridades de Supervisor y Tecnico;
- Gerente obtiene la autoridad de Consulta.

El backend protege las rutas con sesion HTTP, token CSRF en las modificaciones y reglas `@PreAuthorize` o filtros de seguridad. La interfaz oculta opciones no autorizadas, pero la API es la autoridad final.

## 3.8.3 Recorrido operativo D1/D2

El intercambio diario de discos integra los siguientes componentes:

1. El usuario abre Operacion diaria tecnica.
2. El frontend carga unidades, bandejas y discos disponibles.
3. El usuario selecciona unidad, posicion D1/D2, disco que baja, disco que sube, chofer, destino y resguardo.
4. El frontend verifica campos faltantes, disponibilidad, asignacion y coincidencia de posicion.
5. El cliente envia la solicitud a `/api/operaciones-diarias`.
6. El backend vuelve a validar el perfil, el acceso por terminal y los datos recibidos.
7. El servicio bloquea unidad, discos y asignacion antes de modificar el estado.
8. Se guarda la OperacionDiariaTecnica.
9. Se actualiza la asignacion actual y las ubicaciones tecnicas de los discos.
10. Se registra la operacion y los eventos de auditoria.
11. PostgreSQL confirma la transaccion.
12. El frontend refresca el inventario, las bandejas y el historial.
13. La pantalla muestra confirmacion o el mensaje de error devuelto.

Los resultados de las pruebas de API de operaciones diarias se encuentran en el reporte Surefire correspondiente.

## 3.8.4 Integracion de revisiones y seguimiento

La pantalla de revision consulta el disco y la politica preventiva. El usuario captura las mediciones actuales y el sistema compara temperatura, sectores, horas y SMART con las lecturas anteriores.

La solicitud incluye un identificador unico para evitar que un reintento cree una revision duplicada. El backend:

- bloquea el disco;
- valida fechas y hallazgos;
- guarda la revision;
- actualiza las lecturas del disco;
- crea una incidencia y una orden cuando existen hallazgos;
- registra el evento operativo;
- devuelve el identificador de revision y el seguimiento generado.

El resultado de revision se muestra en el frontend y el expediente puede consultar las mediciones anteriores y nuevas.

## 3.8.5 Intervenciones y sincronizacion offline

El modulo de intervenciones envia unidad, actividad, motivo, estado, fechas y referencias opcionales de bandeja o discos. El backend valida la unidad y el terminal, persiste la intervencion y registra su evento.

Si el backend no responde, el frontend puede guardar la solicitud en una cola local y reintentarla con la misma clave de sincronizacion. Esta cola evita duplicar la intervencion desde el navegador.

Registrar una intervencion no reemplaza ni modifica automaticamente la asignacion actual D1/D2. El movimiento de asignacion corresponde al flujo de operacion diaria.

## 3.8.6 Evidencias y almacenamiento

Las evidencias se cargan mediante solicitudes multipart. Las imagenes se comprimen en el navegador antes de enviarlas. El backend acepta los tipos configurados, guarda los metadatos en PostgreSQL y almacena los archivos en el directorio configurado del servidor.

El directorio de evidencias y la base de datos deben incluirse en el plan de respaldos. Los archivos no deben respaldarse solamente en el navegador porque pueden perderse al cambiar de equipo o limpiar almacenamiento local.

## 3.8.7 Diagramas recomendados

El detalle, los pies de figura y las fuentes de las ilustraciones 3.8.1 a 3.8.9 estan en [diagramas-integracion-3-8.md](./diagramas-integracion-3-8.md); los diagramas PlantUML editables estan en [diagramas-integracion-3-8.puml](./diagramas-integracion-3-8.puml). La Figura 3.8.9 requiere una captura real posterior a una prueba manual; no debe sustituirse con una imagen ilustrativa.

En particular, no se debe describir una intervencion como generadora automatica de una incidencia u orden. Las revisiones con hallazgos generan una incidencia y una orden vinculada; el flujo de intervenciones es independiente, y una incidencia critica creada por la ruta normal puede generar su propia orden.

# 3.9 Pruebas y resultados

## 3.9.1 Estrategia de pruebas

Las pruebas se organizaron en los siguientes niveles:

- pruebas unitarias de servicios y reglas;
- pruebas de API e integracion con Spring Boot;
- pruebas frontend de utilidades y servicios;
- compilacion y analisis estatico del frontend;
- verificaciones manuales de navegacion y permisos;
- pruebas pendientes navegador-API-PostgreSQL con usuarios reales.

Los resultados deben distinguir entre pruebas ejecutadas, pruebas manuales pendientes y limitaciones del entorno.

## 3.9.2 Resultados del backend

El backend se ejecutó en una sesión con Java 25 explícitamente configurado y Maven 3.9.9.

Comando utilizado:

```powershell
cd C:\Residencia\plataforma-trazabilidad-hdo\backend
$env:JAVA_HOME="C:\Program Files\Eclipse Adoptium\jdk-25.0.4.101-hotspot"
$env:Path="$env:JAVA_HOME\bin;$env:Path"
mvn clean test
```

Resultado obtenido:

| Elemento | Resultado |
|---|---:|
| Pruebas ejecutadas | 142 |
| Fallas | 0 |
| Errores | 0 |
| Pruebas omitidas | 0 |
| Resultado Maven | BUILD SUCCESS |

Los reportes individuales fueron generados por Surefire en `backend/target/surefire-reports`.

Los casos cubren principalmente autenticacion, operaciones D1/D2, discos, bandejas, revisiones, intervenciones, incidencias, recepciones, entregas de turno, respaldos, evidencias, usuarios, roles y mantenimiento preventivo.

Una ejecución anterior con Maven apuntando a Java 17 produjo incompatibilidad con clases compiladas para Java 25. Esa ejecución no se considera prueba aprobada y se corrigió configurando Java 25 antes de ejecutar `mvn clean test`.

## 3.9.3 Resultados del frontend

Se ejecutaron las tres comprobaciones disponibles:

```powershell
cd C:\Residencia\plataforma-trazabilidad-hdo\frontend
npm run test
npm run build
npm run lint
```

| Comando | Resultado |
|---|---|
| `npm run test` | 18 archivos aprobados y 63 pruebas aprobadas |
| `npm run build` | Compilacion exitosa; 556 modulos transformados |
| `npm run lint` | Exitosa, con advertencias existentes de React; no produjo errores de lint |

Las pruebas Vitest incluyen validacion D1/D2, resolucion QR, CSRF, importacion CSV, capturas offline, OCR, reportes y alertas de revision.

La compilacion produjo una advertencia de tamaños de archivos JavaScript mayores a 500 KB. Esto no impide la compilacion, pero puede requerir optimizacion de carga.

## 3.9.4 Pruebas manuales requeridas

Las pruebas manuales siguientes deben registrarse como parte de la verificacion de aceptación:

| ID | Prueba manual | Resultado esperado |
|---|---|---|
| PM-01 | Iniciar sesion y consultar una ruta protegida | Sesion valida e interfaz permitida por perfil |
| PM-02 | Operacion D1/D2 con bandejas | Cambio persistente de asignacion y confirmacion |
| PM-03 | Operacion D1/D2 sin bandejas | Flujo unitario heredado |
| PM-04 | Intentar guardar datos inconsistentes | Mensaje claro y rechazo en frontend o backend |
| PM-05 | Registrar una revision conforme | Actualizacion de lecturas y nueva revision |
| PM-06 | Registrar una revision con hallazgos | Incidencia y orden creadas segun las reglas |
| PM-07 | Reintentar una intervencion offline | Una sola sincronizacion mediante clave unica |
| PM-08 | Cambiar perfil y repetir una accion | Permiso aceptado o rechazado segun rol y terminal |

Estas pruebas no se consideran ejecutadas solamente por existir un caso automatizado. Deben conservarse capturas, usuario utilizado, fecha, resultado y observaciones.

## 3.9.5 Matriz resumida de resultados

| Tipo | Resultado |
|---|---|
| Backend automatizado | APROBADO: 142 pruebas |
| Frontend automatizado | APROBADO: 63 pruebas |
| Compilacion frontend | APROBADA |
| Analisis Oxlint | APROBADO CON ADVERTENCIAS |
| Operacion manual navegador-API | PENDIENTE |
| Matriz real por perfiles y terminal | PENDIENTE |
| PostgreSQL con datos reales | PENDIENTE DE VALIDACION EN EL ENTORNO |
| Pruebas E2E de navegador | PENDIENTE |

## 3.9.6 Limitaciones conocidas

- Las pruebas backend usan H2 en varias pruebas de integracion; no sustituye una validacion completa con PostgreSQL real.
- El esquema, permisos y alcance por terminal deben verificarse con cuentas reales.
- No se ejecutó un recorrido E2E completo de navegador.
- No se confirmó una restauracion real de PostgreSQL.
- No se confirmó una restauracion real del directorio de evidencias.
- No se confirmó compatibilidad completa en todos los navegadores y dispositivos movil.
- SMART, temperatura y horas se capturan a partir de registros o del usuario; no existe telemetria automatica certificada.
- Las advertencias de lint deben revisarse antes de definirlas como deuda tecnica aceptada.

## 3.9.7 Ilustraciones recomendadas

Para este apartado se deben incluir:

1. Figura 3.9.1: resumen de resultados automatizados.
2. Figura 3.9.2: salida de `mvn clean test` con 142 pruebas.
3. Figura 3.9.3: salida de las pruebas Vitest con 18 archivos y 63 pruebas.
4. Figura 3.9.4: matriz de pruebas manuales.
5. Figura 3.9.5: diagrama de flujo de una validacion desde navegador hasta PostgreSQL.
