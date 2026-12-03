$ErrorActionPreference = 'Stop'
$store = Join-Path $env:LOCALAPPDATA 'ClimateGuard'
$keyFile = Join-Path $store 'stadia-key.xml'
if (-not $env:CLIMATEGUARD_STADIA_API_KEY) {
    if (Test-Path -LiteralPath $keyFile) {
        $secret = Import-Clixml -LiteralPath $keyFile
    } else {
        $secret = Read-Host 'Paste Stadia bike routing key (Enter to skip)' -AsSecureString
        if ($secret.Length -gt 0) {
            New-Item -ItemType Directory -Path $store -Force | Out-Null
            $secret | Export-Clixml -LiteralPath $keyFile
        }
    }
    if ($secret.Length -gt 0) {
        $env:CLIMATEGUARD_STADIA_API_KEY = [System.Net.NetworkCredential]::new('', $secret).Password
    }
}
python (Join-Path $PSScriptRoot 'serve_ui.py') --open
exit $LASTEXITCODE
