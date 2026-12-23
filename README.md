<p align="center">
  <img src="icons/ura-icon.png" width="96" alt="Ura">
</p>

<h1 align="center">editors</h1>

<p align="center">
  Editor support for the <a href="https://github.com/uranest/ura">Ura</a> language.<br>
  Highlighting, and the <code>ura-lsp</code> language server where the editor can start it.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-0.5.0-2F74E8" alt="version 0.5.0">
  <img src="https://img.shields.io/badge/license-MIT-2F74E8" alt="MIT">
</p>

The VS Code and Cursor extension stays at the repo root. The other editors live in their own folders. `install.sh` and `install.ps1` copy those files into the usual config places.

## Editors

| Editor | Files | Language server |
|---|---|---|
| VS Code / Cursor | `client/`, `server/`, `syntaxes/`, `ura-lang-0.5.0.vsix` | built in |
| Vim | `vim/` | no |
| Neovim | `nvim/` | `ura-lsp` |
| Emacs | `emacs/ura-mode.el` | `ura-lsp` through Eglot or lsp-mode |
| Helix | `helix/languages.toml` | `ura-lsp` |
| Zed | `zed/` | `ura-lsp` |
| Sublime Text | `sublime/` | LSP package, `ura-lsp` |
| Kate | `kate/` | `ura-lsp` |
| Nano | `nano/ura.nanorc` | no |
| Notepad++ | `notepad++/ura.udl.xml` | no |
| JetBrains | `jetbrains/` TextMate bundle and LSP4IJ template | `ura-lsp` through LSP4IJ |
| Visual Studio | `visual-studio/` TextMate files | no |

`ura-lsp` is `lsp/ura-lsp` on Unix and `lsp/ura-lsp.cmd` on Windows. It needs Node and the language server unpacked from the VSIX.

Marketplace publishing, Xcode, and Eclipse are out of scope.

## Install

1. Install the [Ura compiler](https://github.com/uranest/ura) from [uranest.github.io/website](https://uranest.github.io/website) and put `ura` on `PATH`.
2. From a checkout:

```
git clone https://github.com/uranest/editors
cd editors
sh install.sh
```

On Windows:

```
powershell -File install.ps1
```

Remove the files with `sh install.sh uninstall`.

The site installer downloads `editors/ura-editors.tar.gz` or `editors/ura-editors.zip`, unpacks it, and runs this installer. Old installers can still fetch `config/editors.sh`.

Manual VS Code install from the site VSIX:

```
curl -fsSL -o ura-lang-0.5.0.vsix https://uranest.github.io/website/editors/vscode/ura-lang-0.5.0.vsix
code --install-extension ura-lang-0.5.0.vsix
cursor --install-extension ura-lang-0.5.0.vsix
```

## VS Code and Cursor

Highlighting, formatting, completion, hover, navigation, rename, compiler diagnostics, Run File and Build File.

| Setting | Default | Meaning |
|---|---|---|
| `ura.compilerPath` | `""` | Compiler path. Empty: `<workspace>/bin/ura` if it exists, else `ura` on `PATH`. |
| `ura.lint.enable` | `true` | Compiler diagnostics on open and on save. |

`.ura` files use this extension as the default formatter, with format on save.

## Develop

```
npm install
npm run build
npm test
make lint
make test-e2e
node scripts/gen.mjs
```

`node scripts/gen.mjs` writes the Sublime, Kate, Notepad++, JetBrains and Visual Studio files from `syntaxes/ura.tmLanguage.json`, then packs `ura-editors.tar.gz` and `ura-editors.zip`.

The tree-sitter grammar is `tree-sitter-ura/`. Generate and test it with the tree-sitter CLI.

## Architecture

A language client starts a language server. Language logic lives in the server.

```
client/src/          editor process: start server, register commands
server/src/          LSP process
    server.ts        wire services and features
    services/        workspace, config, logger, compiler
    features/        one LSP request per file
    core/            language: parser, format, symbols, lock, project
syntaxes/  snippets/  language-configuration.json  icons/
```

`core` does not import VS Code, LSP, or the file system. Features do not import each other.

## See also

- [uranest/ura](https://github.com/uranest/ura)
- [uranest.github.io/website](https://uranest.github.io/website)
- [github.com/uranest](https://github.com/uranest)
- [ura-booking](https://github.com/mohammedhrima/ura-booking)
- [ura-snake](https://github.com/mohammedhrima/ura-snake)
- [ura-pacman](https://github.com/mohammedhrima/ura-pacman)
- [ura-tetris](https://github.com/mohammedhrima/ura-tetris)
- [ura-raytracer](https://github.com/mohammedhrima/ura-raytracer)

## License

MIT. See [LICENSE](LICENSE).
