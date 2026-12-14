param(
    [string]$BaseUrl = "http://localhost:8080"
)

$ErrorActionPreference = "Stop"
$BaseUrl = $BaseUrl.TrimEnd("/")
$Session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$BaseUri = [Uri]$BaseUrl
$SeedMarker = "GHO-DEMO-2026"

function Convert-SecureStringToPlainText([Security.SecureString]$Value) {
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Value)
    try {
        [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    }
}

function Get-CsrfToken {
    Invoke-WebRequest -Uri "$BaseUrl/api/auth/csrf" -Method Get -WebSession $Session -UseBasicParsing -TimeoutSec 10 | Out-Null
    $cookie = $Session.Cookies.GetCookies($BaseUri)["XSRF-TOKEN"]
    if (-not $cookie) {
        throw "El backend no devolvió la cookie CSRF esperada."
    }
    [Uri]::UnescapeDataString($cookie.Value)
}

function Invoke-GhoApi(
    [string]$Method,
    [string]$Path,
    [object]$Body = $null
) {
    $parameters = @{
        Uri             = "$BaseUrl$Path"
        Method          = $Method
        WebSession      = $Session
        Headers         = @{ Accept = "application/json" }
        UseBasicParsing = $true
        TimeoutSec      = 30
    }

    if ($Method -notin @("GET", "HEAD", "OPTIONS")) {
        $parameters.Headers["X-XSRF-TOKEN"] = Get-CsrfToken
        $parameters.ContentType = "application/json"
    }

    if ($null -ne $Body) {
        $parameters.Body = $Body | ConvertTo-Json -Depth 12 -Compress
    }

    try {
        Invoke-RestMethod @parameters
    } catch {
        $response = $_.Exception.Response
        if ($response) {
            $statusCode = [int]$response.StatusCode
            $reader = New-Object System.IO.StreamReader($response.GetResponseStream())
            try {
                $responseBody = $reader.ReadToEnd()
            } finally {
                $reader.Dispose()
            }
            throw "API $Method $Path respondió HTTP $statusCode. $responseBody"
        }
        throw
    }
}

function Find-ByMarker([object[]]$Items, [string]$Property, [string]$Marker) {
    foreach ($item in $Items) {
        $propertyInfo = $item.PSObject.Properties[$Property]
        if ($propertyInfo -and [string]$propertyInfo.Value -like "*$Marker*") {
            return $item
        }
    }
    return $null
}

function Add-SeedRecord(
    [string]$Label,
    [object]$Existing,
    [scriptblock]$Create
) {
    if ($null -ne $Existing) {
        Write-Host "Ya existía: $Label"
        return $Existing
    }
    $created = & $Create
    Write-Host "Agregado: $Label"
    return $created
}

Write-Host "Este proceso agregará ejemplos a la base usada por el backend en $BaseUrl."
Write-Host "Confirma que el backend esté conectado a gho_pruebas, no a una base productiva."
$confirmation = Read-Host "Escribe gho_pruebas para continuar"
if ($confirmation -cne "gho_pruebas") {
    throw "Operación cancelada. No se agregó ningún registro."
}

$username = Read-Host "Usuario administrador de GHO"
$passwordSecure = Read-Host "Contraseña de GHO (no es la contraseña de PostgreSQL)" -AsSecureString
$password = Convert-SecureStringToPlainText $passwordSecure

try {
    Invoke-GhoApi -Method "POST" -Path "/api/auth/login" -Body @{
        username = $username
        password = $password
    } | Out-Null
} finally {
    $password = $null
    $passwordSecure = $null
}

$currentUser = Invoke-GhoApi -Method "GET" -Path "/api/auth/me"
$users = Invoke-GhoApi -Method "GET" -Path "/api/usuarios"
if (-not $currentUser.username) {
    throw "No se pudo confirmar la sesión de GHO."
}

$currentUsername = [string]$currentUser.username
$currentName = [string]$currentUser.nombre
if ([string]::IsNullOrWhiteSpace($currentName)) {
    $currentName = $currentUsername
}
$roleNames = @($users | ForEach-Object { $_.rol } | Where-Object { $_ } | Sort-Object -Unique)
if ($roleNames -contains "Tecnico") {
    $demoTechnician = $users | Where-Object { $_.username -eq "gho_demo_tecnico" } | Select-Object -First 1
    if (-not $demoTechnician) {
        $createTechnician = Read-Host "¿Crear también la cuenta demostrativa gho_demo_tecnico? (S/N)"
        if ($createTechnician -match "^(S|SI|Y|YES)$") {
            $demoPasswordSecure = Read-Host "Contraseña para gho_demo_tecnico (mínimo 12 caracteres)" -AsSecureString
            $demoPassword = Convert-SecureStringToPlainText $demoPasswordSecure
            if ($demoPassword.Length -lt 12 -or $demoPassword.Length -gt 128) {
                $demoPassword = $null
                $demoPasswordSecure = $null
                throw "La contraseña del usuario demostrativo debe tener entre 12 y 128 caracteres."
            }
            try {
                Invoke-GhoApi -Method "POST" -Path "/api/usuarios" -Body @{
                    nombre = "Técnico de demostración"
                    username = "gho_demo_tecnico"
                    password = $demoPassword
                    rol = "Tecnico"
                } | Out-Null
            } finally {
                $demoPassword = $null
                $demoPasswordSecure = $null
            }
            Write-Host "Agregado: usuario gho_demo_tecnico (la contraseña no se muestra ni se guarda en el script)."
        }
    } else {
        Write-Host "Ya existía: usuario gho_demo_tecnico"
    }
} else {
    Write-Host "No se creó una cuenta de prueba: la base no tiene un rol Tecnico disponible."
}

$today = (Get-Date).ToString("yyyy-MM-dd")
$nextReview = (Get-Date).AddDays(30).ToString("yyyy-MM-dd")
$purchaseDate = (Get-Date).AddYears(-2).ToString("yyyy-MM-dd")
$installationDate = (Get-Date).AddYears(-1).ToString("yyyy-MM-dd")
$terminalName = "Terminal demostrativa Norte"
$movementMarker = "$SeedMarker - Asignación demostrativa"
$movementsBeforeSeed = Invoke-GhoApi -Method "GET" -Path "/api/movimientos"
$existingMovement = Find-ByMarker -Items $movementsBeforeSeed -Property "motivo" -Marker $movementMarker
if ($null -eq $existingMovement) {
    $terminals = Invoke-GhoApi -Method "GET" -Path "/api/terminales"
    $demoTerminal = $terminals | Where-Object { $_.nombre -eq $terminalName } | Select-Object -First 1
    $demoTerminal = Add-SeedRecord -Label $terminalName -Existing $demoTerminal -Create {
        Invoke-GhoApi -Method "POST" -Path "/api/terminales" -Body @{
            nombre = $terminalName
            ubicacion = "Ubicación de demostración"
            estado = "Activa"
            activo = $true
        }
    }
} else {
    Write-Host "Ya existía el movimiento demostrativo; no se consulta ni modifica la terminal."
}

$disks = Invoke-GhoApi -Method "GET" -Path "/api/discos"
$diskOne = $disks | Where-Object { $_.clave -eq "GHO-DEMO-001" } | Select-Object -First 1
$diskOne = Add-SeedRecord -Label "Disco GHO-DEMO-001" -Existing $diskOne -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/discos" -Body @{
        clave = "GHO-DEMO-001"
        numeroSerie = "SN-GHO-DEMO-001"
        marca = "Seagate"
        modelo = "SkyHawk"
        capacidadGb = 4000
        estado = "Operativo"
        terminal = $terminalName
        unidad = "UNIDAD-DEMO-01"
        edificio = "Edificio de demostración"
        cuarto = "CCTV"
        rack = "RACK-DEMO-01"
        dvr = "DVR-DEMO-01"
        bahia = "Bahía 1"
        fechaCompra = $purchaseDate
        fechaInstalacion = $installationDate
        vidaUtilAnios = 4
        temperaturaC = 34
        horasUso = 8760
        smart = "Bueno"
        sectoresDanados = 0
        responsableRevision = $currentName
        resultadoRevision = "Registro demostrativo"
        proveedor = "Proveedor de demostración"
        factura = "DEMO-FACT-001"
        costoCompra = 2599.00
        observaciones = "$SeedMarker - Disco de demostración para validar inventario y expediente."
    }
}

$disks = Invoke-GhoApi -Method "GET" -Path "/api/discos"
$diskTwo = $disks | Where-Object { $_.clave -eq "GHO-DEMO-002" } | Select-Object -First 1
$diskTwo = Add-SeedRecord -Label "Disco GHO-DEMO-002" -Existing $diskTwo -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/discos" -Body @{
        clave = "GHO-DEMO-002"
        numeroSerie = "SN-GHO-DEMO-002"
        marca = "Western Digital"
        modelo = "Purple"
        capacidadGb = 6000
        estado = "En observacion"
        terminal = $terminalName
        unidad = "UNIDAD-DEMO-02"
        edificio = "Edificio de demostración"
        cuarto = "CCTV"
        rack = "RACK-DEMO-02"
        dvr = "DVR-DEMO-02"
        bahia = "Bahía 2"
        fechaCompra = $purchaseDate
        fechaInstalacion = $installationDate
        vidaUtilAnios = 5
        temperaturaC = 43
        horasUso = 17520
        smart = "Advertencia"
        sectoresDanados = 1
        responsableRevision = $currentName
        resultadoRevision = "$SeedMarker - Requiere seguimiento de prueba."
        proveedor = "Proveedor de demostración"
        factura = "DEMO-FACT-002"
        costoCompra = 3199.00
        observaciones = "$SeedMarker - Disco de demostración con condición de seguimiento."
    }
}

$disks = Invoke-GhoApi -Method "GET" -Path "/api/discos"
$diskThree = $disks | Where-Object { $_.clave -eq "GHO-DEMO-003" } | Select-Object -First 1
$diskThree = Add-SeedRecord -Label "Disco GHO-DEMO-003" -Existing $diskThree -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/discos" -Body @{
        clave = "GHO-DEMO-003"
        numeroSerie = "SN-GHO-DEMO-003"
        marca = "Toshiba"
        modelo = "S300"
        capacidadGb = 2000
        estado = "Nuevo"
        terminal = "Almacén central"
        responsableRevision = $currentName
        resultadoRevision = "Pendiente de instalación"
        observaciones = "$SeedMarker - Disco de demostración reservado para recepción."
    }
}

$disks = Invoke-GhoApi -Method "GET" -Path "/api/discos"
$diskFour = $disks | Where-Object { $_.clave -eq "GHO-DEMO-004" } | Select-Object -First 1
$diskFour = Add-SeedRecord -Label "Disco GHO-DEMO-004" -Existing $diskFour -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/discos" -Body @{
        clave = "GHO-DEMO-004"
        numeroSerie = "SN-GHO-DEMO-004"
        marca = "Seagate"
        modelo = "SkyHawk"
        capacidadGb = 4000
        estado = "Nuevo"
        terminal = "Almacén central"
        responsableRevision = $currentName
        resultadoRevision = "Pendiente de recepción"
        observaciones = "$SeedMarker - Disco de demostración para una segunda recepción y reemplazo."
    }
}

$reviews = Invoke-GhoApi -Method "GET" -Path "/api/revisiones"
$reviewMarker = "$SeedMarker - Revisión conforme"
$existingReview = $reviews | Where-Object { $_.discoId -eq $diskOne.id -and $_.observaciones -like "*$reviewMarker*" } | Select-Object -First 1
$null = Add-SeedRecord -Label "Revisión conforme de GHO-DEMO-001" -Existing $existingReview -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/revisiones" -Body @{
        solicitudId = [guid]::NewGuid().ToString()
        discoId = [long]$diskOne.id
        fecha = $today
        proximaRevision = $nextReview
        resultado = "Conforme"
        observaciones = "$reviewMarker (fecha futura solo demostrativa; no representa una periodicidad aprobada)."
        mediciones = @{
            temperaturaC = 34
            sectoresDanados = 0
            horasUso = 8760
            smart = "Bueno"
        }
    }
}

$reviews = Invoke-GhoApi -Method "GET" -Path "/api/revisiones"
$secondReviewMarker = "$SeedMarker - Revisión de seguimiento"
$existingSecondReview = $reviews | Where-Object { $_.discoId -eq $diskTwo.id -and $_.observaciones -like "*$secondReviewMarker*" } | Select-Object -First 1
$null = Add-SeedRecord -Label "Segunda revisión de GHO-DEMO-002" -Existing $existingSecondReview -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/revisiones" -Body @{
        solicitudId = [guid]::NewGuid().ToString()
        discoId = [long]$diskTwo.id
        fecha = $today
        proximaRevision = $nextReview
        resultado = "Conforme"
        observaciones = "$secondReviewMarker (fecha futura solo demostrativa; no representa una periodicidad aprobada)."
        mediciones = @{
            temperaturaC = 39
            sectoresDanados = 0
            horasUso = 17520
            smart = "Bueno"
        }
    }
}

$incidents = Invoke-GhoApi -Method "GET" -Path "/api/incidencias"
$incidentMarker = "$SeedMarker - Incidencia demostrativa"
$incident = Find-ByMarker -Items $incidents -Property "descripcion" -Marker $incidentMarker
$incident = Add-SeedRecord -Label "Incidencia de GHO-DEMO-002" -Existing $incident -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/incidencias" -Body @{
        discoId = [long]$diskTwo.id
        tipo = "Verificación SMART"
        descripcion = "$incidentMarker - Revisar la advertencia y documentar el resultado."
        prioridad = "Media"
        responsable = $currentName
        fechaReporte = $today
    }
}

$incidents = Invoke-GhoApi -Method "GET" -Path "/api/incidencias"
$secondIncidentMarker = "$SeedMarker - Incidencia térmica"
$secondIncident = Find-ByMarker -Items $incidents -Property "descripcion" -Marker $secondIncidentMarker
$secondIncident = Add-SeedRecord -Label "Segunda incidencia de GHO-DEMO-001" -Existing $secondIncident -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/incidencias" -Body @{
        discoId = [long]$diskOne.id
        tipo = "Temperatura de operación"
        descripcion = "$secondIncidentMarker - Verificar ventilación y documentar las mediciones."
        prioridad = "Baja"
        responsable = $currentName
        fechaReporte = $today
    }
}

$orders = Invoke-GhoApi -Method "GET" -Path "/api/ordenes-trabajo"
$orderMarker = "$SeedMarker - Orden de trabajo"
$existingOrder = Find-ByMarker -Items $orders -Property "titulo" -Marker $orderMarker
$null = Add-SeedRecord -Label "Orden de trabajo demostrativa" -Existing $existingOrder -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/ordenes-trabajo" -Body @{
        titulo = $orderMarker
        activo = [string]$diskTwo.clave
        activoTipo = "DISCO"
        terminal = $terminalName
        responsable = $currentName
        prioridad = "Media"
        fecha = $today
        incidenciaId = [long]$incident.id
        actividades = "Inspeccionar el estado del disco y registrar el resultado."
        materiales = "Ejemplo: herramienta de diagnóstico, cantidad 1."
    }
}

$orders = Invoke-GhoApi -Method "GET" -Path "/api/ordenes-trabajo"
$secondOrderMarker = "$SeedMarker - Orden de inspección"
$existingSecondOrder = Find-ByMarker -Items $orders -Property "titulo" -Marker $secondOrderMarker
$null = Add-SeedRecord -Label "Segunda orden de trabajo" -Existing $existingSecondOrder -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/ordenes-trabajo" -Body @{
        titulo = $secondOrderMarker
        activo = [string]$diskOne.clave
        activoTipo = "DISCO"
        terminal = $terminalName
        responsable = $currentName
        prioridad = "Baja"
        fecha = $today
        incidenciaId = [long]$secondIncident.id
        actividades = "Revisar ventilación, tomar mediciones y documentar resultados."
        materiales = "Ejemplo: termómetro infrarrojo, cantidad 1."
    }
}

$null = Add-SeedRecord -Label "Movimiento de GHO-DEMO-001" -Existing $existingMovement -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/movimientos" -Body @{
        discoId = [long]$diskOne.id
        tipo = "ASIGNACION"
        terminal = $terminalName
        responsable = $currentName
        motivo = $movementMarker
        fecha = $today
    }
}

$movements = Invoke-GhoApi -Method "GET" -Path "/api/movimientos"
$secondMovementMarker = "$SeedMarker - Asignación de seguimiento"
$existingSecondMovement = Find-ByMarker -Items $movements -Property "motivo" -Marker $secondMovementMarker
$null = Add-SeedRecord -Label "Segundo movimiento de GHO-DEMO-002" -Existing $existingSecondMovement -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/movimientos" -Body @{
        discoId = [long]$diskTwo.id
        tipo = "ASIGNACION"
        terminal = $terminalName
        responsable = $currentName
        motivo = $secondMovementMarker
        fecha = $today
    }
}

$receptions = Invoke-GhoApi -Method "GET" -Path "/api/recepciones-discos"
$existingReception = $receptions | Where-Object {
    $_.discoId -eq $diskThree.id -and $_.condicionLlegada -like "*$SeedMarker*"
} | Select-Object -First 1
$null = Add-SeedRecord -Label "Recepción de GHO-DEMO-003" -Existing $existingReception -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/recepciones-discos" -Body @{
        discoId = [long]$diskThree.id
        terminal = "Almacén central"
        recibidoPor = $currentName
        condicionLlegada = "$SeedMarker - Empaque íntegro; recepción de demostración."
        fechaRecepcion = (Get-Date).ToString("yyyy-MM-ddTHH:mm:ss")
        checklist = @("serial", "condition", "documents", "location")
    }
}

$receptions = Invoke-GhoApi -Method "GET" -Path "/api/recepciones-discos"
$existingSecondReception = $receptions | Where-Object {
    $_.discoId -eq $diskFour.id -and $_.condicionLlegada -like "*$SeedMarker*"
} | Select-Object -First 1
$null = Add-SeedRecord -Label "Segunda recepción de discos" -Existing $existingSecondReception -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/recepciones-discos" -Body @{
        discoId = [long]$diskFour.id
        terminal = "Almacén central"
        recibidoPor = $currentName
        condicionLlegada = "$SeedMarker - Equipo recibido con etiqueta pendiente de validar."
        fechaRecepcion = (Get-Date).ToString("yyyy-MM-ddTHH:mm:ss")
        checklist = @("serial", "condition", "documents", "location")
    }
}

$supportRequests = Invoke-GhoApi -Method "GET" -Path "/api/solicitudes"
$supportMarker = "$SeedMarker - Solicitud de soporte"
$existingSupport = Find-ByMarker -Items $supportRequests -Property "titulo" -Marker $supportMarker
$null = Add-SeedRecord -Label "Solicitud de soporte de GHO-DEMO-001" -Existing $existingSupport -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/solicitudes" -Body @{
        discoId = [long]$diskOne.id
        titulo = $supportMarker
        descripcion = "Ejemplo de solicitud para validar el flujo de revisión y aprobación."
        prioridad = "Baja"
    }
}

$supportRequests = Invoke-GhoApi -Method "GET" -Path "/api/solicitudes"
$secondSupportMarker = "$SeedMarker - Solicitud de diagnóstico"
$existingSecondSupport = Find-ByMarker -Items $supportRequests -Property "titulo" -Marker $secondSupportMarker
$null = Add-SeedRecord -Label "Segunda solicitud de soporte" -Existing $existingSecondSupport -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/solicitudes" -Body @{
        discoId = [long]$diskTwo.id
        titulo = $secondSupportMarker
        descripcion = "Ejemplo adicional para revisar el flujo de atención de soporte."
        prioridad = "Media"
    }
}

$projects = Invoke-GhoApi -Method "GET" -Path "/api/proyectos"
$projectMarker = "$SeedMarker - Proyecto de mantenimiento"
$project = Find-ByMarker -Items $projects -Property "nombre" -Marker $projectMarker
$project = Add-SeedRecord -Label "Proyecto demostrativo" -Existing $project -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/proyectos" -Body @{
        nombre = $projectMarker
        objetivo = "Ejemplo para validar el tablero de proyectos y tareas."
        responsable = $currentName
        fechaInicio = $today
    }
}

$projects = Invoke-GhoApi -Method "GET" -Path "/api/proyectos"
$secondProjectMarker = "$SeedMarker - Proyecto de revisión"
$secondProject = Find-ByMarker -Items $projects -Property "nombre" -Marker $secondProjectMarker
$secondProject = Add-SeedRecord -Label "Segundo proyecto demostrativo" -Existing $secondProject -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/proyectos" -Body @{
        nombre = $secondProjectMarker
        objetivo = "Ejemplo adicional para probar la planificación de revisiones."
        responsable = $currentName
        fechaInicio = $today
    }
}

$projectTasks = Invoke-GhoApi -Method "GET" -Path "/api/proyectos/$($project.id)/tareas"
$taskMarker = "$SeedMarker - Tarea de inventario"
$existingTask = Find-ByMarker -Items $projectTasks -Property "titulo" -Marker $taskMarker
$null = Add-SeedRecord -Label "Tarea del proyecto" -Existing $existingTask -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/proyectos/$($project.id)/tareas" -Body @{
        titulo = $taskMarker
        descripcion = "Verificar físicamente la identificación y ubicación de los discos de demostración."
        responsable = $currentName
        prioridad = "Media"
        dependencias = @()
    }
}

$secondProjectTasks = Invoke-GhoApi -Method "GET" -Path "/api/proyectos/$($secondProject.id)/tareas"
$secondTaskMarker = "$SeedMarker - Tarea de seguimiento"
$existingSecondTask = Find-ByMarker -Items $secondProjectTasks -Property "titulo" -Marker $secondTaskMarker
$null = Add-SeedRecord -Label "Segunda tarea de proyecto" -Existing $existingSecondTask -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/proyectos/$($secondProject.id)/tareas" -Body @{
        titulo = $secondTaskMarker
        descripcion = "Registrar el resultado del seguimiento y actualizar el expediente."
        responsable = $currentName
        prioridad = "Baja"
        dependencias = @()
    }
}

$replacements = Invoke-GhoApi -Method "GET" -Path "/api/reemplazos"
$replacementMarker = "$SeedMarker - Solicitud de reemplazo"
$existingReplacement = Find-ByMarker -Items $replacements -Property "causa" -Marker $replacementMarker
$null = Add-SeedRecord -Label "Solicitud de reemplazo de GHO-DEMO-002" -Existing $existingReplacement -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/reemplazos" -Body @{
        discoRetiradoId = [long]$diskTwo.id
        causa = "$replacementMarker - Revisar antes de decidir el reemplazo."
        responsable = $currentName
        costoEstimado = 3200.00
    }
}

$replacements = Invoke-GhoApi -Method "GET" -Path "/api/reemplazos"
$secondReplacementMarker = "$SeedMarker - Evaluación de reemplazo"
$existingSecondReplacement = Find-ByMarker -Items $replacements -Property "causa" -Marker $secondReplacementMarker
$null = Add-SeedRecord -Label "Segunda solicitud de reemplazo" -Existing $existingSecondReplacement -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/reemplazos" -Body @{
        discoRetiradoId = [long]$diskFour.id
        causa = "$secondReplacementMarker - Evaluar la condición antes de cualquier decisión."
        responsable = $currentName
        costoEstimado = 2800.00
    }
}

$comments = Invoke-GhoApi -Method "GET" -Path "/api/comentarios?tipo=DISCO&id=$($diskOne.id)"
$commentMarker = "$SeedMarker - Nota de seguimiento"
$existingComment = Find-ByMarker -Items $comments -Property "contenido" -Marker $commentMarker
$null = Add-SeedRecord -Label "Comentario en GHO-DEMO-001" -Existing $existingComment -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/comentarios" -Body @{
        tipo = "DISCO"
        id = [string]$diskOne.id
        contenido = "$commentMarker - Registro creado para probar la conversación del expediente."
    }
}

$comments = Invoke-GhoApi -Method "GET" -Path "/api/comentarios?tipo=DISCO&id=$($diskTwo.id)"
$secondCommentMarker = "$SeedMarker - Nota de incidencia"
$existingSecondComment = Find-ByMarker -Items $comments -Property "contenido" -Marker $secondCommentMarker
$null = Add-SeedRecord -Label "Segundo comentario operativo" -Existing $existingSecondComment -Create {
    Invoke-GhoApi -Method "POST" -Path "/api/comentarios" -Body @{
        tipo = "DISCO"
        id = [string]$diskTwo.id
        contenido = "$secondCommentMarker - Mantener seguimiento de la condición y el diagnóstico."
    }
}

$updatedUsers = Invoke-GhoApi -Method "GET" -Path "/api/usuarios"
$roleNames = @($updatedUsers | ForEach-Object { $_.rol } | Where-Object { $_ } | Sort-Object -Unique)
Write-Host ""
Write-Host "Ejemplos listos. No se borró ni se modificó ningún registro preexistente."
Write-Host "Cuenta utilizada: $currentUsername. Usuarios encontrados: $($updatedUsers.Count). Roles encontrados: $($roleNames -join ', ')."
Write-Host "Las cuentas nuevas son opcionales; no se muestran ni se guardan contraseñas en el script."
Write-Host "La revisión usa una fecha futura solo como dato de ejemplo; no establece una política ni periodicidad."
Write-Host "Claves demo: GHO-DEMO-001, GHO-DEMO-002, GHO-DEMO-003 y GHO-DEMO-004."
