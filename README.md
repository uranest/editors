<p align="center">
  <img src="icons/ura-icon.png" width="96" alt="Ura">
</p>

<h1 align="center">ura-extension</h1>

<p align="center">
  Editor support for the <a href="https://github.com/uranest/ura">Ura</a> language in VS Code and Cursor.<br>
  Highlighting, formatting, navigation, compiler diagnostics, run and build.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-0.5.0-2F74E8" alt="version 0.5.0">
  <img src="https://img.shields.io/badge/vscode-%5E1.95-555" alt="vscode">
  <img src="https://img.shields.io/badge/license-MIT-2F74E8" alt="MIT">
</p>

```
  .ura
    ├── grammar + snippets
    ├── completion / hover / rename
    ├── diagnostics from the real ura compiler
    └── Run / Build
```

## Features

| Area | What you get |
|---|---|
| Highlighting | keywords, types, structs, strings, numbers, comments, semantic tokens |
| Format | 4-space indent, safe around strings and comments |
| Completion | keywords, types, functions, fields after `x.` |
| Hover / signature | fn and method signatures, struct fields, variable types |
| Navigation | definition, references, rename, outline, workspace symbols |
| Imports | follow `use "…"` and `use "@/…"` |
| Diagnostics | `ura` on open and on save |
| Commands | Run File, Build File |

## Install

1. Install the [Ura compiler](https://github.com/uranest/ura) from [uranest.github.io/website](https://uranest.github.io/website) and put `ura` on `PATH`.
2. The site installer installs this extension when `code` or `cursor` is present.
3. Manual install from the site VSIX:

```
curl -fsSL -o ura-lang-0.5.0.vsix https://uranest.github.io/website/editors/vscode/ura-lang-0.5.0.vsix
code --install-extension ura-lang-0.5.0.vsix
cursor --install-extension ura-lang-0.5.0.vsix
```

Reload VS Code or Cursor after install.

## Settings

| Setting | Default | Meaning |
|---|---|---|
| `ura.compilerPath` | `""` | Compiler path. Empty: `<workspace>/bin/ura` if it exists, else `ura` on `PATH`. |
| `ura.lint.enable` | `true` | Compiler diagnostics on open/save. |

`.ura` files use this extension as the default formatter, with format on save.

## Develop

```
npm install
npm run build
npm test
make lint
make test-e2e
```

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
- [Atelier](https://github.com/mohammedhrima/booking)
- [snake](https://github.com/mohammedhrima/snake)
- [pacman](https://github.com/mohammedhrima/ura-pacman)
- [tetris](https://github.com/mohammedhrima/tetris)
- [raytracer](https://github.com/mohammedhrima/Raytracer)

## License

MIT. See [LICENSE](LICENSE).
