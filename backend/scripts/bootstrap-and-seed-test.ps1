$ErrorActionPreference = "Stop"

$backendPath = Split-Path -Parent $PSScriptRoot
$javaHome = "C:\Program Files\Eclipse Adoptium\jdk-25.0.4.101-hotspot"
$databaseUrl = "jdbc:postgresql://localhost:5432/gho_pruebas"
$baseUrl = "http://localhost:8080"

if (-not (Test-Path (Join-Path $javaHome "bin\java.exe"))) {
    throw "No se encontró Java 25 en $javaHome."
}

if (Get-NetTCPConnection -LocalPort 8080 -State Listen -ErrorAction SilentlyContinue) {
    throw "El puerto 8080 ya está ocupado. Detén el backend antes de ejecutar este script."
}

if (-not (Test-NetConnection -ComputerName localhost -Port 5432 -WarningAction SilentlyContinue).TcpTestSucceeded) {
    throw "PostgreSQL no responde en localhost:5432."
}

function Convert-SecureStringToPlainText([Security.SecureString]$Value) {
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Value)
    try {
        [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    }
}

function Get-CsrfToken([Microsoft.PowerShell.Commands.WebRequestSession]$Session, [Uri]$Uri) {
    Invoke-WebRequest -Uri "$baseUrl/api/auth/csrf" -Method Get -WebSession $Session -UseBasicParsing | Out-Null
    $cookies = $Session.Cookies.GetCookies($Uri)
    $cookie = $cookies["XSRF-TOKEN"]
    if (-not $cookie) {
        throw "El backend no devolvió la cookie CSRF esperada."
    }
    [Uri]::UnescapeDataString($cookie.Value)
}

function Invoke-ApiJson(
    [Microsoft.PowerShell.Commands.WebRequestSession]$Session,
    [Uri]$Uri,
    [string]$Method,
    [string]$Path,
    [object]$Body
) {
    $token = Get-CsrfToken -Session $Session -Uri $Uri
    $parameters = @{
        Uri         = "$baseUrl$Path"
        Method      = $Method
        WebSession  = $Session
        Headers     = @{ "X-XSRF-TOKEN" = $token; Accept = "application/json" }
        ContentType = "application/json"
        UseBasicParsing = $true
    }
    if ($null -ne $Body) {
        $parameters.Body = $Body | ConvertTo-Json -Depth 8 -Compress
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

$databasePassword = Convert-SecureStringToPlainText (Read-Host "Contraseña del usuario PostgreSQL postgres" -AsSecureString)
$adminName = Read-Host "Nombre del administrador inicial"
$adminUsername = Read-Host "Usuario del administrador inicial"
$adminPasswordSecure = Read-Host "Nueva contraseña del administrador (mínimo 12 caracteres)" -AsSecureString
$adminPassword = Convert-SecureStringToPlainText $adminPasswordSecure
if ($adminPassword.Length -lt 12 -or $adminPassword.Length -gt 128) {
    throw "La contraseña del administrador debe tener entre 12 y 128 caracteres."
}

$bootstrapKey = [Guid]::NewGuid().ToString("N")
$logId = [Guid]::NewGuid().ToString("N")
$stdoutLog = Join-Path $env:TEMP "gho-backend-$logId.log"
$stderrLog = Join-Path $env:TEMP "gho-backend-$logId.err.log"
$env:JAVA_HOME = $javaHome
$env:PATH = "$javaHome\bin;$env:PATH"
$env:DB_URL = $databaseUrl
$env:DB_USERNAME = "postgres"
$env:DB_PASSWORD = $databasePassword
$env:SPRING_APPLICATION_JSON = @{
    app = @{
        security = @{
            "bootstrap-key" = $bootstrapKey
        }
    }
} | ConvertTo-Json -Compress -Depth 4

try {
    $backendProcess = Start-Process `
        -FilePath $env:ComSpec `
        -ArgumentList @("/c", "mvn spring-boot:run") `
        -WorkingDirectory $backendPath `
        -RedirectStandardOutput $stdoutLog `
        -RedirectStandardError $stderrLog `
        -PassThru
} finally {
    Remove-Item Env:DB_PASSWORD, Env:SPRING_APPLICATION_JSON -ErrorAction SilentlyContinue
    $databasePassword = $null
}

Write-Host "Iniciando backend; espera mientras prepara las tablas de gho_pruebas..."
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$serviceUri = [Uri]$baseUrl
$ready = $false
for ($attempt = 0; $attempt -lt 90; $attempt++) {
    if ($backendProcess.HasExited) {
        break
    }
    try {
        Invoke-WebRequest -Uri "$baseUrl/api/auth/csrf" -Method Get -WebSession $session -UseBasicParsing -TimeoutSec 3 | Out-Null
        $ready = $true
        break
    } catch {
        Start-Sleep -Seconds 2
    }
}

if (-not $ready) {
    if (Test-Path $stdoutLog) {
        Get-Content $stdoutLog -Tail 30
    }
    if (Test-Path $stderrLog) {
        Get-Content $stderrLog -Tail 30
    }
    throw "El backend no inició. Registros disponibles en $stdoutLog y $stderrLog."
}

try {
    $bootstrap = @{
        nombre      = $adminName
        username    = $adminUsername
        password    = $adminPassword
        bootstrapKey = $bootstrapKey
    }
    $createdAdmin = Invoke-ApiJson -Session $session -Uri $serviceUri -Method "POST" -Path "/api/auth/bootstrap-admin" -Body $bootstrap
    Write-Host "Administrador inicial creado: $($createdAdmin.username)"

    $login = Invoke-ApiJson -Session $session -Uri $serviceUri -Method "POST" -Path "/api/auth/login" -Body @{
        username = $adminUsername
        password = $adminPassword
    }
    if (-not $login.autenticado) {
        throw "El administrador se creó, pero no se pudo autenticar para continuar."
    }

    $stamp = Get-Date -Format "yyyyMMddHHmmss"
    $today = (Get-Date).ToString("yyyy-MM-dd")
    $nextReview = (Get-Date).AddDays(30).ToString("yyyy-MM-dd")
    $installationDate = (Get-Date).AddYears(-2).ToString("yyyy-MM-dd")
    $testDisk = Invoke-ApiJson -Session $session -Uri $serviceUri -Method "POST" -Path "/api/discos" -Body @{
        clave              = "GHO-PRUEBA-$stamp"
        marca              = "Seagate"
        modelo             = "SkyHawk"
        capacidadGb        = 4000
        numeroSerie        = "SN-PRUEBA-$stamp"
        unidad             = "UNIDAD-PRUEBA"
        terminal           = "Terminal de pruebas"
        edificio           = "Principal"
        cuarto             = "CCTV"
        rack               = "RACK-PRUEBA"
        dvr                = "DVR-PRUEBA"
        bahia              = "Slot 1"
        fechaInstalacion   = $installationDate
        vidaUtilAnios      = 4
        estado             = "Operativo"
        temperaturaC       = 35
        horasUso           = 18452
        smart              = "Bueno"
        sectoresDanados    = 0
        proximaRevision    = $nextReview
        responsableRevision = $adminName
        resultadoRevision  = "Pendiente de revisión de prueba"
        observaciones      = "Activo de prueba creado para validar persistencia en gho_pruebas."
    }
    Write-Host "Disco creado: $($testDisk.clave) (ID $($testDisk.id))"

    $review = Invoke-ApiJson -Session $session -Uri $serviceUri -Method "POST" -Path "/api/revisiones" -Body @{
        solicitudId    = [guid]::NewGuid().ToString()
        discoId        = [long]$testDisk.id
        fecha          = $today
        proximaRevision = $nextReview
        resultado      = "Con hallazgos"
        observaciones  = "Prueba de persistencia: SMART en advertencia y requiere seguimiento técnico."
        mediciones     = @{
            temperaturaC    = 44
            sectoresDanados = 2
            horasUso        = 20000
            smart           = "Advertencia"
        }
    }

    Write-Host "Revisión creada: $($review.id)"
    Write-Host "Incidencia generada: $($review.incidenciaId)"
    Write-Host "Orden de trabajo generada: $($review.ordenTrabajoId)"
    Write-Host "Prueba completada. Backend disponible en $baseUrl"
    Write-Host "Logs: $stdoutLog"
} catch {
    Write-Host "No se completó la creación de la cuenta o de los registros: $($_.Exception.Message)"
    Write-Host "El endpoint de bootstrap solo funciona cuando la base no tiene usuarios. Si ya existe uno, no borraremos ni modificaremos cuentas."
    Write-Host "Logs del backend: $stdoutLog"
    throw
} finally {
    $adminPassword = $null
    $bootstrapKey = $null
}
