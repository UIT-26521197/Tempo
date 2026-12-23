# Dot-source from PowerShell: . .\scripts\use-local-tools.ps1
# Applies to this shell only; does not change system environment variables.
$projectRoot = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$nodeBin = Join-Path $projectRoot '.tools\node-v22.16.0-win-x64'
$cargoBin = Join-Path $projectRoot '.tools\cargo\bin'
if (Test-Path -LiteralPath $nodeBin) { $env:PATH = $nodeBin + ';' + $env:PATH }
if (Test-Path -LiteralPath $cargoBin) {
    $env:CARGO_HOME = Join-Path $projectRoot '.tools\cargo'
    $env:RUSTUP_HOME = Join-Path $projectRoot '.tools\rustup'
    $env:PATH = $cargoBin + ';' + $env:PATH
}
