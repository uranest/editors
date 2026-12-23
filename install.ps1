# Install or remove Ura editor support on Windows.
#   powershell -File install.ps1
#   powershell -File install.ps1 uninstall
param(
  [string]$Action = "install"
)

$ErrorActionPreference = "Stop"
$Here = Split-Path -Parent $MyInvocation.MyCommand.Path
$Share = Join-Path $HOME ".local\share\ura"
$BinDir = Join-Path $HOME ".local\bin"
$Lsp = Join-Path $Share "lsp"
$Mark = "# ura editors"
$Site = if ($env:URA_SITE) { $env:URA_SITE } else { "https://uranest.github.io/website" }
$VsixName = "ura-lang-0.5.0.vsix"

function Find-Editors {
  foreach ($root in @($Here, (Join-Path $Here "editors"), (Join-Path (Split-Path $Here) "editors"))) {
    if (Test-Path (Join-Path $root "vim\syntax\ura.vim")) { return $root }
  }
  throw "editors: cannot find the editor files next to $Here"
}

$Editors = Find-Editors

function Copy-Tree($From, $To) {
  New-Item -ItemType Directory -Force -Path $To | Out-Null
  Copy-Item -Path (Join-Path $From "*") -Destination $To -Recurse -Force
}

function Find-Vsix {
  foreach ($root in @(
    (Join-Path $Editors "vscode"),
    $Editors,
    $Here
  )) {
    if (-not (Test-Path $root)) { continue }
    $hit = Get-ChildItem $root -Filter "*.vsix" -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($hit) { return $hit.FullName }
  }
  $destDir = Join-Path $Share "vscode"
  $dest = Join-Path $destDir $VsixName
  try {
    New-Item -ItemType Directory -Force -Path $destDir | Out-Null
    Invoke-WebRequest -Uri "$Site/editors/vscode/$VsixName" -OutFile $dest -UseBasicParsing
    if (Test-Path $dest) { return $dest }
  } catch {
    return $null
  }
  return $null
}

function Install-Editors {
  $vsix = Find-Vsix
  if ($vsix) {
    if (Test-Path $Lsp) { Remove-Item $Lsp -Recurse -Force }
    New-Item -ItemType Directory -Force -Path $Lsp, $BinDir | Out-Null
    $zip = Join-Path $env:TEMP "ura-lang.zip"
    Copy-Item $vsix $zip -Force
    Expand-Archive -Path $zip -DestinationPath $Lsp -Force
    Remove-Item $zip -Force
    $wrapper = Join-Path $BinDir "ura-lsp.cmd"
    @"
@echo off
set ROOT=%USERPROFILE%\.local\share\ura\lsp
set NODE_PATH=%ROOT%\extension\node_modules
node "%ROOT%\extension\out\server\src\server.js" --stdio
"@ | Set-Content -Path $wrapper -Encoding ASCII
    Write-Host "installed $wrapper"
    $shareVsix = Join-Path $Share (Split-Path $vsix -Leaf)
    Copy-Item $vsix $shareVsix -Force
    $found = $false
    $seen = @{}
    foreach ($cli in @(
      (Get-Command code -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source),
      (Get-Command cursor -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source),
      (Join-Path $env:LOCALAPPDATA "Programs\Microsoft VS Code\bin\code.cmd"),
      (Join-Path $env:LOCALAPPDATA "Programs\cursor\resources\app\bin\cursor.cmd"),
      (Join-Path ${env:ProgramFiles} "Microsoft VS Code\bin\code.cmd"),
      (Join-Path $HOME "scoop\apps\vscode\current\bin\code.cmd"),
      (Join-Path $HOME "scoop\apps\cursor\current\cursor.cmd")
    )) {
      if (-not $cli -or -not (Test-Path $cli) -or $seen.ContainsKey($cli)) { continue }
      $seen[$cli] = $true
      $found = $true
      & $cli --install-extension $shareVsix --force | Out-Null
      Write-Host "installed VS Code extension with $cli"
    }
    if (-not $found) {
      Write-Host "editors: VS Code / Cursor CLI not found; VSIX is $shareVsix"
    }
  }
  $vim = Join-Path $HOME ".vim"
  if ((Get-Command vim -ErrorAction SilentlyContinue) -or (Get-Command vim.bat -ErrorAction SilentlyContinue) -or (Test-Path $vim)) {
    Copy-Tree (Join-Path $Editors "vim") $vim
    Write-Host "installed Vim support in $vim"
  }
  $nvim = Join-Path $env:LOCALAPPDATA "nvim"
  if (-not $nvim) { $nvim = Join-Path $HOME "AppData\Local\nvim" }
  if ((Get-Command nvim -ErrorAction SilentlyContinue) -or (Test-Path $nvim)) {
    Copy-Tree (Join-Path $Editors "nvim") $nvim
    Write-Host "installed Neovim support in $nvim"
  }
  $emacsDir = Join-Path $HOME ".emacs.d\ura"
  New-Item -ItemType Directory -Force -Path $emacsDir | Out-Null
  Copy-Item (Join-Path $Editors "emacs\ura-mode.el") (Join-Path $emacsDir "ura-mode.el") -Force
  $init = Join-Path $HOME ".emacs.d\init.el"
  New-Item -ItemType Directory -Force -Path (Split-Path $init) | Out-Null
  $already = (Test-Path $init) -and (Select-String -Path $init -Pattern $Mark -Quiet)
  if (-not $already) {
    Add-Content $init "`r`n$Mark`r`n(add-to-list 'load-path `"$emacsDir`")`r`n(require 'ura-mode)`r`n"
  }
  Write-Host "installed Emacs support in $emacsDir"
  $helixDir = Join-Path $HOME ".config\helix"
  $helixSrc = Join-Path $Editors "helix\languages.toml"
  if (Test-Path $helixSrc) {
    New-Item -ItemType Directory -Force -Path $helixDir | Out-Null
    $helixDest = Join-Path $helixDir "languages.toml"
    $already = (Test-Path $helixDest) -and (Select-String -Path $helixDest -Pattern "# ura editors begin" -Quiet)
    if (-not $already) {
      $grammar = (Join-Path $Editors "tree-sitter-ura") -replace "\\", "/"
      $block = (Get-Content $helixSrc -Raw) -replace 'path = "\.\./tree-sitter-ura"', ("path = `"$grammar`"")
      Add-Content $helixDest "`r`n# ura editors begin`r`n$block`r`n# ura editors end`r`n"
    }
    $queries = Join-Path $Editors "tree-sitter-ura\queries"
    if (Test-Path $queries) {
      $queryDest = Join-Path $helixDir "runtime\queries\ura"
      New-Item -ItemType Directory -Force -Path $queryDest | Out-Null
      Copy-Item (Join-Path $queries "*.scm") $queryDest -Force
    }
    Write-Host "installed $helixDest"
  }
  foreach ($pair in @(
    @("nano\ura.nanorc", (Join-Path $HOME ".nano\ura.nanorc")),
    @("kate\ura.xml", (Join-Path $HOME ".local\share\org.kde.syntax-highlighting\syntax\ura.xml")),
    @("notepad++\ura.udl.xml", (Join-Path $Share "notepad++\ura.udl.xml"))
  )) {
    $src = Join-Path $Editors $pair[0]
    if (Test-Path $src) {
      New-Item -ItemType Directory -Force -Path (Split-Path $pair[1]) | Out-Null
      Copy-Item $src $pair[1] -Force
      Write-Host "installed $($pair[1])"
    }
  }
  if (Test-Path (Join-Path $Editors "sublime")) {
    Copy-Tree (Join-Path $Editors "sublime") (Join-Path $HOME "AppData\Roaming\Sublime Text\Packages\Ura")
  }
  if (Test-Path (Join-Path $Editors "jetbrains")) {
    Copy-Tree (Join-Path $Editors "jetbrains") (Join-Path $Share "jetbrains")
  }
  if (Test-Path (Join-Path $Editors "visual-studio")) {
    Copy-Tree (Join-Path $Editors "visual-studio") (Join-Path $Share "visual-studio")
  }
  if (Test-Path (Join-Path $Editors "zed")) {
    Copy-Tree (Join-Path $Editors "zed") (Join-Path $HOME ".config\zed\extensions\ura")
  }
  Write-Host "editors: VS Code, Cursor, Vim, Neovim, Emacs, Helix, Zed, Sublime, Kate, Nano, JetBrains, Visual Studio, Notepad++"
}

function Uninstall-Editors {
  $lspCmd = Join-Path $BinDir "ura-lsp.cmd"
  if (Test-Path $lspCmd) { Remove-Item $lspCmd -Force }
  if (Test-Path $Lsp) { Remove-Item $Lsp -Recurse -Force }
  Get-ChildItem $Share -Filter "ura-lang-*.vsix" -ErrorAction SilentlyContinue | Remove-Item -Force
  $emacsDir = Join-Path $HOME ".emacs.d\ura"
  if (Test-Path $emacsDir) { Remove-Item $emacsDir -Recurse -Force }
  $seen = @{}
  foreach ($cli in @(
    (Get-Command code -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source),
    (Get-Command cursor -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source),
    (Join-Path $env:LOCALAPPDATA "Programs\Microsoft VS Code\bin\code.cmd"),
    (Join-Path $env:LOCALAPPDATA "Programs\cursor\resources\app\bin\cursor.cmd"),
    (Join-Path ${env:ProgramFiles} "Microsoft VS Code\bin\code.cmd"),
    (Join-Path $HOME "scoop\apps\vscode\current\bin\code.cmd"),
    (Join-Path $HOME "scoop\apps\cursor\current\cursor.cmd")
  )) {
    if (-not $cli -or -not (Test-Path $cli) -or $seen.ContainsKey($cli)) { continue }
    $seen[$cli] = $true
    & $cli --uninstall-extension mohamedhrima.ura-lang 2>$null | Out-Null
  }
  $helixDest = Join-Path $HOME ".config\helix\languages.toml"
  if ((Test-Path $helixDest) -and (Select-String -Path $helixDest -Pattern "# ura editors begin" -Quiet)) {
    $kept = New-Object System.Collections.Generic.List[string]
    $skip = $false
    foreach ($line in Get-Content $helixDest) {
      if ($line -eq "# ura editors begin") { $skip = $true; continue }
      if ($line -eq "# ura editors end") { $skip = $false; continue }
      if (-not $skip) { $kept.Add($line) }
    }
    if (($kept | Where-Object { $_.Trim() -ne "" }).Count -eq 0) {
      Remove-Item $helixDest -Force
    } else {
      Set-Content -Path $helixDest -Value $kept
    }
  }
  $queryDest = Join-Path $HOME ".config\helix\runtime\queries\ura"
  if (Test-Path $queryDest) { Remove-Item $queryDest -Recurse -Force }
  Write-Host "removed editor support"
}

if ($Action -eq "uninstall") {
  Uninstall-Editors
} else {
  Install-Editors
}
