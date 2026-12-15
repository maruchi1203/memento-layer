# Point this shell at the project-local Rust toolchain in .toolchain/ (like activating a venv).
# Usage:  . .\scripts\toolchain.ps1
# Nothing outside this repo is changed; delete .toolchain/ to remove Rust completely.
$root = Split-Path -Parent $PSScriptRoot
$env:RUSTUP_HOME = Join-Path $root ".toolchain\rustup"
$env:CARGO_HOME  = Join-Path $root ".toolchain\cargo"
$env:PATH = (Join-Path $env:CARGO_HOME "bin") + ";" + $env:PATH
Write-Host "Rust toolchain: $env:CARGO_HOME" -ForegroundColor DarkGray
