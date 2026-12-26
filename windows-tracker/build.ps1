$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path -LiteralPath $compiler)) {
    $compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe'
}
if (-not (Test-Path -LiteralPath $compiler)) { throw 'Compiler .NET Framework 4.x tidak ditemukan.' }

$downloads = Join-Path $root 'public/downloads'
$null = New-Item -ItemType Directory -Path $downloads -Force
$exe = Join-Path $downloads 'TraCkO2-Windows-1.1.0.exe'
$resources = @{
    models = 'src/science/v2/energy-models.json'
    countries = 'src/science/v2/country-cif.json'
    water = 'android-tracker/app/src/main/assets/environmental-factors.json'
}
$embedded = foreach ($entry in ($resources.GetEnumerator() | Sort-Object Name)) {
    '/resource:{0},{1}' -f (Join-Path $root $entry.Value), $entry.Key
}
$references = 'System.Windows.Forms.dll', 'System.Drawing.dll', 'System.Web.Extensions.dll'
$compilerArguments = $references | ForEach-Object { "/reference:$_" }
& $compiler /nologo /target:winexe /optimize+ /codepage:65001 "/out:$exe" @compilerArguments @embedded (Join-Path $PSScriptRoot 'Program.cs') (Join-Path $PSScriptRoot 'BrowserBridge.cs')
if ($LASTEXITCODE -ne 0) { throw 'Build Windows gagal.' }
$check = Start-Process -FilePath $exe -ArgumentList '--verify' -WindowStyle Hidden -Wait -PassThru
if ($check.ExitCode -ne 0) { throw 'Pengujian kalkulator Windows gagal.' }
Get-Item -LiteralPath $exe | Select-Object Name, Length
