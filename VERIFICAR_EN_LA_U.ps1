$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
    & docker compose -f docker-compose.yml -f docker-compose.universidad.yml run --rm --no-deps smoke
    if ($LASTEXITCODE -ne 0) { throw "La verificacion fallo con codigo $LASTEXITCODE." }
} catch {
    Write-Error -Message $_.Exception.Message -ErrorAction Continue
    exit 1
} finally { Pop-Location }
