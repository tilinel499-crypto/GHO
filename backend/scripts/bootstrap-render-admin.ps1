[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [Uri]$BaseUrl,

    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$Name,

    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$Username
)

$ErrorActionPreference = "Stop"
$baseUrlText = $BaseUrl.AbsoluteUri.TrimEnd("/")
if ($BaseUrl.Scheme -ne "https") {
    throw "Usa la URL HTTPS de Render para crear el administrador."
}

function Convert-SecureStringToPlainText([Security.SecureString]$Value) {
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Value)
    try {
        [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
    }
}

$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$serviceUri = [Uri]$baseUrlText
$bootstrapKeySecure = Read-Host "APP_SECURITY_BOOTSTRAP_KEY de Render" -AsSecureString
$passwordSecure = Read-Host "Contraseña inicial (mínimo 12 caracteres)" -AsSecureString
$bootstrapKey = Convert-SecureStringToPlainText $bootstrapKeySecure
$password = Convert-SecureStringToPlainText $passwordSecure

try {
    if ($password.Length -lt 12 -or $password.Length -gt 128) {
        throw "La contraseña del administrador debe tener entre 12 y 128 caracteres."
    }

    Invoke-WebRequest -Uri "$baseUrlText/api/auth/csrf" -Method Get -WebSession $session -UseBasicParsing -TimeoutSec 30 | Out-Null
    $csrfCookie = $session.Cookies.GetCookies($serviceUri)["XSRF-TOKEN"]
    if (-not $csrfCookie) {
        throw "Render no devolvió la cookie CSRF esperada."
    }
    $csrfToken = [Uri]::UnescapeDataString($csrfCookie.Value)

    $requestBody = @{
        nombre = $Name
        username = $Username
        password = $password
        bootstrapKey = $bootstrapKey
    } | ConvertTo-Json -Compress

    $createdAdmin = Invoke-RestMethod `
        -Uri "$baseUrlText/api/auth/bootstrap-admin" `
        -Method Post `
        -WebSession $session `
        -Headers @{ "X-XSRF-TOKEN" = $csrfToken; Accept = "application/json" } `
        -ContentType "application/json" `
        -Body $requestBody `
        -TimeoutSec 30
    Write-Host "Administrador inicial creado: $($createdAdmin.username)"
    Write-Host "Ahora elimina APP_SECURITY_BOOTSTRAP_KEY de las variables de Render y redepliega."
} finally {
    $bootstrapKey = $null
    $password = $null
    $requestBody = $null
}
