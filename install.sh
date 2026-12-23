#!/bin/sh
# Install or remove Ura editor support.
# Works as ./install.sh in this repo, and as config/editors.sh on the old site layout.
#   sh install.sh
#   sh install.sh uninstall
set -e

HERE=$(CDPATH= cd -- "$(dirname "$0")" && pwd)
PREFIX="${URA_PREFIX:-$HOME/.local}"
SHARE="$HOME/.local/share/ura"
LSP="$SHARE/lsp"
MARK="# ura editors"
SITE="${URA_SITE:-https://uranest.github.io/website}"
VSIX_NAME="ura-lang-0.5.0.vsix"
ACTION=${1:-install}
NVIM_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/nvim"

find_editors() {
  if [ -d "$HERE/vim" ]; then
    echo "$HERE"
    return
  fi
  if [ -d "$HERE/editors/vim" ]; then
    echo "$HERE/editors"
    return
  fi
  if [ -d "$HERE/../editors/vim" ]; then
    CDPATH= cd -- "$HERE/../editors" && pwd
    return
  fi
  if [ -d "$HERE/../vim" ]; then
    CDPATH= cd -- "$HERE/.." && pwd
    return
  fi
  echo "editors: cannot find the editor files next to $HERE" >&2
  return 1
}

EDITORS=$(find_editors)

copy_tree() {
  src=$1
  dst=$2
  mkdir -p "$dst"
  cp -R "$src/." "$dst/"
}

have_bin() {
  name=$1
  command -v "$name" >/dev/null 2>&1 && return 0
  for dir in \
    "$PREFIX/bin" \
    "$HOME/.local/bin" \
    /usr/bin \
    /usr/local/bin \
    /snap/bin \
    /opt/homebrew/bin \
    /home/linuxbrew/.linuxbrew/bin
  do
    [ -x "$dir/$name" ] && return 0
  done
  return 1
}

find_vsix() {
  for vsix in \
    "$EDITORS/vscode/"*.vsix \
    "$EDITORS/"*.vsix \
    "$HERE/"*.vsix \
    "$SHARE/$VSIX_NAME"
  do
    [ -f "$vsix" ] && echo "$vsix" && return
  done
  dest="$SHARE/$VSIX_NAME"
  if command -v curl >/dev/null 2>&1; then
    mkdir -p "$SHARE"
    if curl -fsSL -o "$dest" "$SITE/editors/vscode/$VSIX_NAME"; then
      echo "$dest"
      return
    fi
    rm -f "$dest"
  fi
}

extract_vsix() {
  vsix=$1
  dest=$2
  mkdir -p "$dest"
  if command -v unzip >/dev/null 2>&1; then
    unzip -qo "$vsix" -d "$dest"
    return
  fi
  if command -v python3 >/dev/null 2>&1; then
    python3 -m zipfile -e "$vsix" "$dest"
    return
  fi
  if command -v ditto >/dev/null 2>&1; then
    ditto -x -k "$vsix" "$dest"
    return
  fi
  echo "editors: unzip, python3, or ditto is required for the VS Code extension"
  return 1
}

find_editor_cli() {
  name=$1
  if command -v "$name" >/dev/null 2>&1; then
    command -v "$name"
    return
  fi
  case "$name" in
    code)
      for cli in \
        /usr/bin/code \
        /usr/local/bin/code \
        /usr/share/code/bin/code \
        /snap/bin/code \
        /opt/homebrew/bin/code \
        /home/linuxbrew/.linuxbrew/bin/code \
        "$HOME/.local/bin/code" \
        "/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code" \
        "$HOME/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code"
      do
        [ -x "$cli" ] && echo "$cli" && return
      done
      ;;
    cursor)
      for cli in \
        /usr/bin/cursor \
        /usr/local/bin/cursor \
        /usr/share/cursor/bin/cursor \
        /snap/bin/cursor \
        /opt/homebrew/bin/cursor \
        "$HOME/.local/bin/cursor" \
        "/Applications/Cursor.app/Contents/Resources/app/bin/cursor" \
        "$HOME/Applications/Cursor.app/Contents/Resources/app/bin/cursor"
      do
        [ -x "$cli" ] && echo "$cli" && return
      done
      ;;
  esac
}

install_lsp() {
  vsix=$(find_vsix || true)
  if [ -z "$vsix" ]; then
    echo "editors: no VSIX found, skipping ura-lsp"
    return
  fi
  rm -rf "$LSP"
  mkdir -p "$LSP" "$PREFIX/bin"
  extract_vsix "$vsix" "$LSP"
  if [ -f "$EDITORS/lsp/ura-lsp" ]; then
    cp "$EDITORS/lsp/ura-lsp" "$PREFIX/bin/ura-lsp"
    chmod +x "$PREFIX/bin/ura-lsp"
    echo "installed $PREFIX/bin/ura-lsp"
  fi
}

install_one_vsix() {
  name=$1
  vsix=$2
  cli=$(find_editor_cli "$name" || true)
  [ -n "$cli" ] || return 1
  if "$cli" --install-extension "$vsix" --force >/dev/null; then
    echo "installed $name extension"
    return 0
  fi
  echo "editors: $name could not install $VSIX_NAME"
  return 1
}

install_flatpak_vsix() {
  app=$1
  label=$2
  vsix=$3
  command -v flatpak >/dev/null 2>&1 || return 1
  flatpak info "$app" >/dev/null 2>&1 || return 1
  if flatpak run "$app" --install-extension "$vsix" --force >/dev/null; then
    echo "installed $label extension"
    return 0
  fi
  echo "editors: $label flatpak could not install $VSIX_NAME"
  return 1
}

install_vscode() {
  [ "${URA_SKIP_VSCODE:-}" = 1 ] && return
  vsix=$(find_vsix || true)
  if [ -z "$vsix" ]; then
    echo "editors: no VSIX found, skipping the VS Code extension"
    return
  fi
  mkdir -p "$SHARE"
  cp "$vsix" "$SHARE/$VSIX_NAME"
  found=0
  install_one_vsix code "$SHARE/$VSIX_NAME" && found=1
  install_one_vsix cursor "$SHARE/$VSIX_NAME" && found=1
  install_flatpak_vsix com.visualstudio.code "VS Code" "$SHARE/$VSIX_NAME" && found=1
  if [ "$found" -eq 0 ]; then
    echo "editors: VS Code / Cursor CLI not found; VSIX is $SHARE/$VSIX_NAME"
  fi
}

install_vim() {
  if have_bin vim || have_bin vi || [ -d "$HOME/.vim" ]; then
    copy_tree "$EDITORS/vim" "$HOME/.vim"
    echo "installed Vim support in $HOME/.vim"
  fi
}

install_nvim() {
  if have_bin nvim || [ -d "$NVIM_DIR" ]; then
    copy_tree "$EDITORS/nvim" "$NVIM_DIR"
    echo "installed Neovim support in $NVIM_DIR"
  fi
}

install_emacs() {
  [ -f "$EDITORS/emacs/ura-mode.el" ] || return
  dest="$HOME/.emacs.d/ura"
  mkdir -p "$dest"
  cp "$EDITORS/emacs/ura-mode.el" "$dest/ura-mode.el"
  init="$HOME/.emacs.d/init.el"
  mkdir -p "$HOME/.emacs.d"
  if [ ! -f "$init" ] || ! grep -q "$MARK" "$init" 2>/dev/null; then
    printf '\n%s\n(add-to-list '"'"'load-path "%s")\n(require '"'"'ura-mode)\n' \
      "$MARK" "$dest" >> "$init"
  fi
  echo "installed Emacs support in $dest"
}

install_file() {
  src=$1
  dst=$2
  [ -f "$src" ] || return 0
  mkdir -p "$(dirname "$dst")"
  cp "$src" "$dst"
  echo "installed $dst"
}

install_helix() {
  dir=$1
  src="$EDITORS/helix/languages.toml"
  dest="$dir/languages.toml"
  [ -f "$src" ] || return 0
  mkdir -p "$dir"
  if [ -f "$dest" ] && grep -q '# ura editors begin' "$dest"; then
    echo "installed $dest"
    return 0
  fi
  {
    [ -f "$dest" ] && printf '\n'
    printf '%s\n' '# ura editors begin'
    # Helix builds a local grammar from an absolute path.
    sed "s|path = \"../tree-sitter-ura\"|path = \"$EDITORS/tree-sitter-ura\"|" "$src"
    printf '%s\n' '# ura editors end'
  } >> "$dest"
  if [ -d "$EDITORS/tree-sitter-ura/queries" ]; then
    mkdir -p "$dir/runtime/queries/ura"
    cp "$EDITORS/tree-sitter-ura/queries/"*.scm "$dir/runtime/queries/ura/"
  fi
  echo "installed $dest"
}

install_extra() {
  helix="${XDG_CONFIG_HOME:-$HOME/.config}/helix"
  if have_bin hx || have_bin helix || [ -d "$helix" ]; then
    install_helix "$helix"
  fi
  if have_bin zed || [ -d "$HOME/.config/zed" ]; then
    copy_tree "$EDITORS/zed" "$HOME/.config/zed/extensions/ura"
  fi
  sublime="$HOME/.config/sublime-text/Packages/Ura"
  if have_bin subl || [ -d "$HOME/.config/sublime-text" ]; then
    mkdir -p "$sublime"
    [ -f "$EDITORS/sublime/Ura.tmLanguage" ] && cp "$EDITORS/sublime/Ura.tmLanguage" "$sublime/"
    [ -f "$EDITORS/sublime/LSP-ura.sublime-settings" ] && cp "$EDITORS/sublime/LSP-ura.sublime-settings" "$sublime/"
    echo "installed Sublime support in $sublime"
  fi
  if have_bin kate || [ -d "$HOME/.local/share/katepart5" ]; then
    install_file "$EDITORS/kate/ura.xml" "$HOME/.local/share/org.kde.syntax-highlighting/syntax/ura.xml"
  fi
  if have_bin nano || [ -d "$HOME/.nano" ]; then
    install_file "$EDITORS/nano/ura.nanorc" "$HOME/.nano/ura.nanorc"
  fi
  if [ -d "$EDITORS/jetbrains" ]; then
    mkdir -p "$SHARE/jetbrains"
    copy_tree "$EDITORS/jetbrains" "$SHARE/jetbrains"
    echo "installed JetBrains files in $SHARE/jetbrains"
  fi
  if [ -d "$EDITORS/visual-studio" ]; then
    mkdir -p "$SHARE/visual-studio"
    copy_tree "$EDITORS/visual-studio" "$SHARE/visual-studio"
    echo "installed Visual Studio files in $SHARE/visual-studio"
  fi
  if [ -f "$EDITORS/notepad++/ura.udl.xml" ]; then
    mkdir -p "$SHARE/notepad++"
    cp "$EDITORS/notepad++/ura.udl.xml" "$SHARE/notepad++/ura.udl.xml"
    echo "installed Notepad++ file in $SHARE/notepad++"
  fi
}

uninstall_editors() {
  rm -f "$PREFIX/bin/ura-lsp" "$SHARE/$VSIX_NAME"
  rm -rf "$LSP" "$HOME/.emacs.d/ura" "$SHARE/jetbrains" "$SHARE/visual-studio" "$SHARE/notepad++"
  rm -f "$HOME/.vim/syntax/ura.vim" "$HOME/.vim/ftdetect/ura.vim" "$HOME/.vim/ftplugin/ura.vim"
  rm -f "$NVIM_DIR/ftdetect/ura.lua" "$NVIM_DIR/ftplugin/ura.lua" "$NVIM_DIR/syntax/ura.vim"
  helix_cfg="${XDG_CONFIG_HOME:-$HOME/.config}/helix/languages.toml"
  if [ -f "$helix_cfg" ] && grep -q '# ura editors begin' "$helix_cfg"; then
    tmp="${helix_cfg}.ura-tmp"
    awk '
      $0 == "# ura editors begin" { skip=1; next }
      $0 == "# ura editors end" { skip=0; next }
      !skip { print }
    ' "$helix_cfg" > "$tmp"
    if grep -q '[^[:space:]]' "$tmp"; then
      mv "$tmp" "$helix_cfg"
    else
      rm -f "$tmp" "$helix_cfg"
    fi
  fi
  rm -f "${XDG_CONFIG_HOME:-$HOME/.config}/helix/ura-languages.toml"
  rm -rf "${XDG_CONFIG_HOME:-$HOME/.config}/helix/runtime/queries/ura"
  rm -rf "$HOME/.config/zed/extensions/ura"
  rm -rf "$HOME/.config/sublime-text/Packages/Ura"
  rm -f "$HOME/.local/share/org.kde.syntax-highlighting/syntax/ura.xml"
  rm -f "$HOME/.nano/ura.nanorc"
  init="$HOME/.emacs.d/init.el"
  if [ -f "$init" ] && grep -q "$MARK" "$init" 2>/dev/null; then
    tmp="${init}.ura-tmp"
    awk -v mark="$MARK" '
      $0 == mark { skip=3; next }
      skip > 0 { skip--; next }
      { print }
    ' "$init" > "$tmp"
    mv "$tmp" "$init"
  fi
  if [ "${URA_SKIP_VSCODE:-}" != 1 ]; then
    for name in code cursor; do
      cli=$(find_editor_cli "$name" || true)
      [ -n "$cli" ] || continue
      "$cli" --uninstall-extension mohamedhrima.ura-lang >/dev/null 2>&1 || true
    done
    if command -v flatpak >/dev/null 2>&1 && flatpak info com.visualstudio.code >/dev/null 2>&1; then
      flatpak run com.visualstudio.code --uninstall-extension mohamedhrima.ura-lang >/dev/null 2>&1 || true
    fi
  fi
  echo "removed editor support"
}

if [ "$ACTION" = uninstall ]; then
  uninstall_editors
  exit 0
fi

install_lsp
install_vscode
install_vim
install_nvim
install_emacs
install_extra
echo "editors: VS Code, Cursor, Vim, Neovim, Emacs, Helix, Zed, Sublime, Kate, Nano, JetBrains, Visual Studio, Notepad++"
