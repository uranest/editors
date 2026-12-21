// Follows `use` lines from one file to the files they bring in.
// Reading files is injected (`Reader`), so this stays free of I/O.

import * as path from "path";
import { analyze, attachOwner, type Analysis, type Imports, type UseInfo } from "./parser";

// Returns a file's text, or undefined when it can't be read.
export type Reader = (file: string) => string | undefined;

// The file `use "@/..."` written in `from` loads, or undefined.
export type PackageFinder = (from: string, target: string) => string | undefined;

// The `.ura` files sitting directly in `dir`.
export type Lister = (dir: string) => string[];

const NO_PACKAGES: PackageFinder = () => undefined;
const NO_LIST: Lister = () => [];

export interface SourceFile {
    file: string;
    source: string;
    analysis: Analysis;
    via?: UseInfo; // the `use` that reached this file (undefined for the first one)
}

// A relative `use` is next to the file that writes it: `name.ura`, else `name/_.ura`.
export function resolveUse(from: string, target: string, read?: Reader): string {
    const named = path.resolve(path.dirname(from), `${target}.ura`);
    if (read === undefined || read(named) !== undefined) {
        return named;
    }
    const entry = path.resolve(path.dirname(from), target, "_.ura");
    return read(entry) !== undefined ? entry : named;
}

// The file `use "target"` written in `from` loads: a relative path is next
// to `from`, a package (`@/core`, `@/json/node`) goes through `findPackage`.
export function useTarget(
    from: string,
    target: string,
    findPackage: PackageFinder,
    read?: Reader,
): string | undefined {
    return target.startsWith("@/") ? findPackage(from, target) : resolveUse(from, target, read);
}

// `file` and every file reachable from it through `use`, each once, so
// diamonds and cycles are fine. `follow` decides which `use` lines count.
// A file that can't be read is skipped: the compiler reports it.
export function walkUses(
    file: string,
    source: string,
    read: Reader,
    follow: (use: UseInfo, from: SourceFile) => boolean,
    findPackage: PackageFinder = NO_PACKAGES,
): SourceFile[] {
    const start: SourceFile = { file, source, analysis: analyze(source) };
    const found = new Map<string, SourceFile>([[file, start]]);
    const queue = [start];
    for (let from = queue.shift(); from !== undefined; from = queue.shift()) {
        for (const use of from.analysis.uses.filter((u) => follow(u, from))) {
            const target = useTarget(from.file, use.target, findPackage, read);
            const text = target === undefined || found.has(target) ? undefined : read(target);
            if (target === undefined || text === undefined) {
                continue;
            }
            const next = { file: target, source: text, analysis: analyze(text), via: use };
            found.set(target, next);
            queue.push(next);
        }
    }
    return [...found.values()];
}

// The other files whose declarations `file` sees: through its own `use`
// lines, then through each used file's top-level `use` lines and the ones in
// a struct body (a `use` inside a function stays private to it), like the
// compiler's lookup.
export function usedFiles(
    file: string,
    source: string,
    read: Reader,
    findPackage: PackageFinder = NO_PACKAGES,
): SourceFile[] {
    const follow = (use: UseInfo, from: SourceFile): boolean =>
        from.file === file || use.indent === 0 || use.owner !== undefined || use.module !== undefined;
    return walkUses(file, source, read, follow, findPackage).filter((f) => f.file !== file);
}

function emptyImports(): Imports {
    return { functions: [], structs: [], enums: [], methods: [], modules: [], aliases: [] };
}

// Add one used file's declarations. A file pasted into a struct contributes methods.
function addFile(imports: Imports, f: SourceFile, owner: string | undefined): void {
    for (const fn of f.analysis.functions) {
        if (owner !== undefined && fn.owner === undefined) {
            imports.methods.push({ file: f.file, fn: { ...fn, owner } });
        } else {
            imports.functions.push({ file: f.file, fn });
        }
    }
    imports.structs.push(...f.analysis.structs.map((struct) => ({ file: f.file, struct })));
    imports.enums.push(...f.analysis.enums.map((enumeration) => ({ file: f.file, enumeration })));
    imports.modules.push(...f.analysis.modules.map((module) => ({ file: f.file, module })));
    imports.aliases.push(...f.analysis.aliases.map((alias) => ({ file: f.file, alias })));
}

function collect(file: string, source: string, read: Reader, findPackage: PackageFinder): Imports {
    const imports = emptyImports();
    for (const f of usedFiles(file, source, read, findPackage)) {
        addFile(imports, f, f.via?.owner);
    }
    return imports;
}

interface Host {
    file: string;
    source: string;
    use: UseInfo;
}

// The file whose `use` pastes `file`, searching ancestor folders up to ura.lock.
function hostOf(
    file: string,
    read: Reader,
    findPackage: PackageFinder,
    list: Lister,
): Host | undefined {
    for (let dir = path.dirname(file); ; dir = path.dirname(dir)) {
        for (const candidate of list(dir)) {
            if (candidate === file) {
                continue;
            }
            const source = read(candidate);
            if (source === undefined) {
                continue;
            }
            for (const use of analyze(source).uses) {
                if (useTarget(candidate, use.target, findPackage, read) === file) {
                    return { file: candidate, source, use };
                }
            }
        }
        if (read(path.join(dir, "ura.lock")) !== undefined || path.dirname(dir) === dir) {
            return undefined;
        }
    }
}

export interface FileScope {
    analysis: Analysis;
    imports: Imports;
}

// Everything `file` sees: its own `use` lines, and, when another file pastes
// it, that host's scope too. A helper with no `use` of its own still sees the
// names of the module that loads it.
export function fileScope(
    file: string,
    source: string,
    read: Reader,
    findPackage: PackageFinder = NO_PACKAGES,
    list: Lister = NO_LIST,
): FileScope {
    const analysis = analyze(source);
    const imports = collect(file, source, read, findPackage);
    const seen = new Set<string>([file]);
    let owner: string | undefined;
    let current = file;
    for (let host = hostOf(current, read, findPackage, list); host !== undefined; host = hostOf(current, read, findPackage, list)) {
        if (seen.has(host.file)) {
            break;
        }
        seen.add(host.file);
        if (host.use.owner !== undefined) {
            owner = host.use.owner;
        }
        const hostAnalysis = analyze(host.source);
        addFile(imports, { file: host.file, source: host.source, analysis: hostAnalysis }, undefined);
        const hosted = collect(host.file, host.source, read, findPackage);
        imports.functions.push(...hosted.functions.filter((i) => i.file !== file));
        imports.structs.push(...hosted.structs);
        imports.enums.push(...hosted.enums);
        imports.methods.push(...hosted.methods.filter((i) => i.file !== file));
        imports.modules.push(...hosted.modules);
        imports.aliases.push(...hosted.aliases);
        current = host.file;
    }
    if (owner !== undefined) {
        attachOwner(analysis, owner);
    }
    return { analysis, imports };
}

// Everything `file` sees from other files, walking its `use` lines once.
// The functions of a file pasted into a struct body are that struct's methods.
export function importsOf(
    file: string,
    source: string,
    read: Reader,
    findPackage: PackageFinder = NO_PACKAGES,
    list: Lister = NO_LIST,
): Imports {
    return fileScope(file, source, read, findPackage, list).imports;
}
