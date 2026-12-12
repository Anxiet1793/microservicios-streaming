$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
    & docker compose -f docker-compose.yml -f docker-compose.universidad.yml down
    if ($LASTEXITCODE -ne 0) { throw "Docker termino con codigo $LASTEXITCODE." }
    Write-Host 'Sistema detenido. Las bases, videos y .env se conservan para la siguiente demostracion.'
} catch {
    Write-Error -Message $_.Exception.Message -ErrorAction Continue
    exit 1
} finally { Pop-Location }
