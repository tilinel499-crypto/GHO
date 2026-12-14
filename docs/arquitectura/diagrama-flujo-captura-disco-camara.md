# Diagrama UML: captura de disco con cámara del teléfono

El diagrama muestra el flujo de identificación desde el escáner móvil. La cámara lee un QR o una etiqueta; el OCR se procesa en el dispositivo y, al reconocer texto por OCR, la persona debe confirmarlo antes de buscar. No se guarda ni se envía la imagen.

```mermaid
sequenceDiagram
    actor Usuario
    participant App as Aplicación web móvil
    participant Camara as Cámara del teléfono
    participant Lector as Lector QR / OCR local
    participant API as Backend GHO
    participant BD as Base de datos

    Usuario->>App: Abrir Escáner QR
    App->>Camara: Solicitar permiso y cámara trasera<br/>getUserMedia (HTTPS o localhost)
    alt Permiso concedido
        Camara-->>App: Flujo de video
        App->>Lector: Leer QR con BarcodeDetector<br/>o etiqueta con OCR local
        alt QR detectado
            Lector-->>App: Valor QR
        else Texto leído por OCR
            Lector-->>App: Texto candidato
            App-->>Usuario: Pedir confirmar o corregir identificador
            Usuario->>App: Confirmar identificador
        end

        alt Sin conexión
            App->>App: Guardar identificador y tipo<br/>en cola local (sin imagen)
            App-->>Usuario: Mostrar captura pendiente de validar
            opt Al recuperar conexión
                Usuario->>App: Validar captura pendiente
                App->>API: GET /api/discos/identificadores/resolver?valor=...
                API->>BD: Buscar identificador
                BD-->>API: Disco encontrado o sin coincidencia
                API-->>App: Resultado de validación
            end
        else Con conexión
            App->>API: GET /api/discos/identificadores/resolver?valor=...
            API->>BD: Buscar identificador normalizado
            BD-->>API: Disco encontrado o sin coincidencia
            API-->>App: Resultado de búsqueda

            alt Disco existente
                App-->>Usuario: Mostrar disco y opciones disponibles
                Note over App,Usuario: En captura móvil, un disco existente<br/>puede abrir directamente el flujo de revisión.
            else Identificador no encontrado
                alt Usuario Administrador o Supervisor
                    App-->>Usuario: Mostrar alta rápida editable
                    Usuario->>App: Capturar marca, modelo,<br/>serie opcional y terminal
                    Usuario->>App: Confirmar registro
                    App->>API: POST /api/discos/registro-rapido
                    API->>BD: Revisar identificador y serie duplicados
                    alt Ya existe
                        BD-->>API: Coincidencia existente
                        API-->>App: EXISTENTE (no crear duplicado)
                        App-->>Usuario: Mostrar disco existente
                    else Requiere revisión
                        BD-->>API: Identificador conflictivo
                        API->>BD: Crear validación pendiente
                        API-->>App: PENDIENTE_VALIDACION
                        App-->>Usuario: Mostrar folio pendiente
                    else Nuevo disco
                        API->>BD: Crear disco con clave HDO
                        API->>BD: Guardar identificadores,<br/>auditoría e historial
                        BD-->>API: Disco creado
                        API-->>App: CREADO + datos del disco
                        App-->>Usuario: Mostrar clave HDO y QR
                        Usuario->>App: Elegir escanear siguiente disco
                    end
                else Otro perfil
                    App-->>Usuario: Indicar que Administración<br/>o Supervisión debe registrar el disco
                end
            end
        end
    else Permiso denegado o cámara no disponible
        Camara-->>App: Error de acceso a cámara
        App-->>Usuario: Mostrar error y permitir reintentar<br/>o capturar el identificador manualmente
    end
```

## Reglas operativas

- El escáner requiere permiso para usar la cámara y HTTPS, excepto en `localhost`.
- La etiqueta OCR se reconoce localmente; el identificador se confirma antes de buscar o registrar.
- El alta rápida de discos está autorizada para Administración y Supervisión; el backend vuelve a validar el permiso.
- Un identificador o número de serie duplicado no crea otro disco. Los conflictos pueden quedar pendientes de validación.
- Sin conexión se conserva localmente solo el identificador y su tipo; no se guarda la fotografía ni se crea el disco hasta validar y completar el registro con conexión.
