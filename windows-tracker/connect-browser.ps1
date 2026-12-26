param([switch]$Disconnect)

$ErrorActionPreference = 'Stop'
$name = 'id.tracko2.windows'
$keys = @(
    "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$name"
    "HKCU:\Software\Microsoft\Edge\NativeMessagingHosts\$name"
)
$manifest = Join-Path $PSScriptRoot 'native-host.json'

if ($Disconnect) {
    foreach ($key in $keys) {
        if ((Test-Path -LiteralPath $key) -and (Get-Item -LiteralPath $key).GetValue('') -eq $manifest) {
            Remove-Item -LiteralPath $key
        }
    }
    Write-Output 'Hubungan browser untuk folder ini dilepas.'
    return
}

$exe = Join-Path $PSScriptRoot 'TraCkO2-Windows-1.1.0.exe'
if (-not (Test-Path -LiteralPath $exe)) { throw 'File TraCkO2-Windows-1.1.0.exe tidak ditemukan.' }
$configuration = @{
    name = $name
    description = 'Kalkulator lokal TraCkO2 untuk Windows'
    path = $exe
    type = 'stdio'
    allowed_origins = @('chrome-extension://kijifflbnpdhclbcmmdjmfliekmlgefj/')
}
[System.IO.File]::WriteAllText($manifest, ($configuration | ConvertTo-Json), [System.Text.UTF8Encoding]::new($false))
foreach ($key in $keys) {
    $null = New-Item -Path $key -Force
    Set-Item -LiteralPath $key -Value $manifest
}
Write-Output 'Hubungan Windows siap. Muat folder extension dari pengelola ekstensi browser.'
