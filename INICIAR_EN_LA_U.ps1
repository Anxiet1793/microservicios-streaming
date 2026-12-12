[CmdletBinding()]
param([switch]$SinPeliculas)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
$campusRoot = $PSScriptRoot
$composeFiles = @('compose', '-f', 'docker-compose.yml', '-f', 'docker-compose.universidad.yml')

function Invoke-CampusDocker {
    param([Parameter(Mandatory = $true)][string[]]$DockerArguments)
    & docker @DockerArguments
    if ($LASTEXITCODE -ne 0) { throw "Docker termino con codigo $LASTEXITCODE. Revisa el mensaje anterior." }
}

Push-Location -LiteralPath $campusRoot
try {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        throw 'Falta Docker Desktop. Instalarlo e iniciar el motor de contenedores Linux antes de la demo.'
    }
    $engine = & docker info --format '{{.OSType}}' 2>$null
    if ($LASTEXITCODE -ne 0 -or $engine -ne 'linux') {
        throw 'Docker Desktop debe estar iniciado y usar contenedores Linux.'
    }
    Invoke-CampusDocker -DockerArguments @('compose', 'version')
    Write-Host 'Preparando .env local con credenciales nuevas. Se conserva si ya existe.'
    Invoke-CampusDocker -DockerArguments @(
        'run', '--rm', '--network', 'none',
        '--mount', "type=bind,source=$campusRoot,target=/workspace",
        '--workdir', '/workspace',
        'node:24-bookworm-slim@sha256:0e0ff40c39bc087845bfb27465a0df4ea419520094bc35842ff83dd8cbe6f9b6',
        'node', 'scripts/setup-stack.mjs'
    )
    Invoke-CampusDocker -DockerArguments ($composeFiles + @('config', '--quiet'))
    Write-Host 'Construyendo e iniciando. La primera vez necesita Internet; no cierres esta ventana.'
    Invoke-CampusDocker -DockerArguments ($composeFiles + @('up', '--build', '--detach', '--wait', '--wait-timeout', '600'))
    if (-not $SinPeliculas) {
        Write-Host 'Preparando las 55 fichas del catalogo con el clip sintetico de prueba.'
        Invoke-CampusDocker -DockerArguments ($composeFiles + @('run', '--rm', '--no-deps', 'stack-seed', 'node', '/stack-scripts/import-demo-catalog.mjs'))
    }
    Write-Host 'Verificando APIs, autenticacion y lectura del MP4...'
    Invoke-CampusDocker -DockerArguments ($composeFiles + @('run', '--rm', '--no-deps', 'smoke'))
    Invoke-CampusDocker -DockerArguments ($composeFiles + @('ps', '--all'))
    Write-Host ''
    Write-Host 'LISTO. Abre el APP_ORIGIN del .env (por defecto http://localhost:8080).' -ForegroundColor Green
    Write-Host 'ADMIN: admin@streaming.local | USER: demo@streaming.local'
    Write-Host 'La contrasena de ambas cuentas esta en SEED_PASSWORD del .env creado en ESTA computadora.'
    Write-Host 'No regeneres .env conservando las bases. Para detener: .\DETENER_EN_LA_U.ps1'
} catch {
    Write-Error -Message $_.Exception.Message -ErrorAction Continue
    exit 1
} finally {
    Pop-Location
}
