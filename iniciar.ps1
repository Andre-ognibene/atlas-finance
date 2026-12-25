$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not (Test-Path .env)) {
    function New-AtlasSecret {
        $bytes = New-Object byte[] 48
        $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
        try { $generator.GetBytes($bytes) } finally { $generator.Dispose() }
        return [Convert]::ToBase64String($bytes)
    }
    $template = Get-Content -Raw .env.example
    $template = $template.Replace('POSTGRES_PASSWORD=sua_senha', ('POSTGRES_PASSWORD=' + (New-AtlasSecret)))
    $template = $template.Replace('JWT_SECRET_KEY=', ('JWT_SECRET_KEY=' + (New-AtlasSecret)))
    [IO.File]::WriteAllText((Join-Path $PSScriptRoot '.env'), $template, [Text.UTF8Encoding]::new($false))
}
docker compose -f docker-compose.yml -f compose.app.yml up -d --build --wait
if ($LASTEXITCODE -ne 0) { throw 'Confira o Docker Desktop e a configuracao .env.' }
Write-Host 'Atlas Finance em http://localhost:3000'
